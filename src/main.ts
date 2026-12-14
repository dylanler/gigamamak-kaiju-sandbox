import * as T from 'three'
import { audioStart, mute, muted, payoff, restartAudio, setPaused, sfx } from './audio'
import { blocks, pi, v3 } from './blocks'
import { city } from './city'
import { Attack, Combo, comboTime } from './combo'
import { beamFX, boom, burst, fruit, laser, resetFX, tickFX, tsunami, warningRing, wave } from './fx'
import { motes } from './lighting'
import { bindPhysics, crush, explosion, rebuild, simulate, slice, syncBlocks, target } from './physics'
import { camera, canvas, canDraw, contextLost, draw, initRenderer, resize } from './render'
import { Sambal, banjirRadius, bombRadius, inputBuffer, routesPerCharge } from './sambal'
import { drawSambal, pickTarget, pop, resetSambal } from './stickers'
import { animateHero, muzzle, tapir } from './tapir'

const el = (id: string) => document.getElementById(id)!
const game = document.querySelector('main')!
const startup = el('startup')
const retry = el('retry')
const keys = new Set<string>()
const taps = new Set<string>()
const pauseScreen = document.querySelector('dialog')!
const stick = el('stick'),
  knob = stick.firstElementChild as HTMLElement
const analog = new T.Vector2(),
  pointer = new T.Vector2()
const ray = new T.Raycaster()
const origin = v3(),
  destination = v3(),
  dir = v3(),
  velocity = v3(),
  follow = v3()
let pointerActive = false,
  ready = false,
  paused = false
let travel = 0,
  stomp = 0,
  sweep = 0,
  rotation = 0,
  aim = 0,
  sign = 1
let time = 0,
  speed = 0,
  shake = 0,
  slow = 0,
  fire = 0
let hits = 0
let cash = 0
let combo = new Combo()
let bonusTime = 0
const cooldowns = { bomb: 0, stomp: 0, beam: 0 }
const durations = { bomb: 0.8, stomp: 3, beam: 2.4 }
const slots = ['bomb', 'stomp', 'beam'] as const
type Slot = (typeof slots)[number]
const buffered = new Map<Slot, { direction: number; at: T.Vector3 }>()
let sambal = new Sambal()
let radius = 0
let pullback = 0
let wideTime = 0
const fmt = new Intl.NumberFormat('en-MY')
const defaultAngle = -0.48
let yaw = defaultAngle

function notice(text: string) {
  const node = el('notice')
  node.textContent = text
  node.getAnimations().forEach((a) => a.cancel())
  node.animate(
    [
      { opacity: 0, transform: 'translateY(20px) scale(.7) rotate(-5deg)' },
      { opacity: 1, transform: 'translateY(0) scale(1) rotate(-3deg)', offset: 0.13 },
      { opacity: 1, offset: 0.66 },
      { opacity: 0, transform: 'translateY(-22px) rotate(-3deg)' },
    ],
    { duration: 1320 },
  )
}
function hud() {
  const percent =
    hits === blocks.length
      ? 100
      : Math.min(99, Math.max(hits > 0 ? 1 : 0, Math.round((hits / blocks.length) * 100)))
  el('fill').style.transition = hits ? '' : 'none'
  el('fill').style.width = percent + '%'
  el('percent').textContent = percent + '%'
  el('money').textContent = fmt.format(cash)
  el('combo').textContent = 'x' + combo.multiplier.toFixed(1)
  el('combo').classList.toggle('hot', combo.multiplier >= 3)
}
const touchControls = matchMedia('(pointer: coarse)')
let learnedDrag = false
function heatHud() {
  const bar = el('heat')
  bar.classList.toggle('charged', sambal.charged)
  const name = sambal.charged ? 'Teh Banjir!' : 'Teh Tarik Stomp'
  el('stomp').classList.toggle('charged', sambal.charged)
  el('stomp').setAttribute('aria-label', name)
  el('stompName').textContent = name
  let tip = 'HIT 3 CHILLIES FOR TEH BANJIR'
  if (touchControls.matches && !learnedDrag) tip = 'DRAG TO MOVE · TAP A TARGET TO BOMB'
  if (sambal.lit) tip = `SAMBAL  ${sambal.heat}/${routesPerCharge}  •  CHARGE STOMP`
  if (sambal.charged) tip = 'TEH BANJIR READY  •  STOMP!'
  if (drag?.moved && !sambal.charged) tip = 'TAP WITH A SECOND FINGER TO BOMB'
  el('heatText').textContent = tip
  bar.hidden = !sambal.charged && sambal.lit === sambal.relays.length
  bar.querySelectorAll('i').forEach((pip, i) => pip.classList.toggle('lit', i < sambal.heat))
}
function refill() {
  // A chilli can light during windup. Finish that stomp before accepting another.
  cooldowns.stomp = stomp
  updateButton('stomp')
}
function ignite(start: T.Vector3, reach: number, end?: T.Vector3) {
  const charged = sambal.charged
  if (!sambal.ignite(start, reach, end)) return
  wideTime = 1.62
  payoff()
  if (!charged && sambal.charged) {
    refill()
    sfx('ready')
  } else sfx('sizzle')
  heatHud()
}
function updateButton(k: Slot) {
  const button = el(k)
  const overlay = button.querySelector<HTMLElement>('.cool')!
  overlay.style.transform = 'scaleX(' + cooldowns[k] / durations[k] + ')'
  button.setAttribute('aria-disabled', String(!!cooldowns[k]))
}
function updateCooldown(dt: number) {
  for (const k of slots) {
    const queued = buffered.get(k)
    if (cooldowns[k] === 0 && dt > 0 && !queued) continue
    cooldowns[k] = Math.max(0, cooldowns[k] - dt)
    if (queued && !cooldowns[k]) ability(k, queued.direction, queued.at)
    updateButton(k)
  }
}
function score(value: number, attack?: Attack) {
  hits++
  if (hits === 25) payoff()
  const prev = combo.multiplier
  if (combo.hit(attack)) {
    bonusTime = 1.2
    el('mixBonus').hidden = false
  }
  if (Math.floor(prev) !== Math.floor(combo.multiplier)) {
    sfx('combo', Math.floor(combo.multiplier) % 4)
    el('combo').animate([{ scale: 1.5 }, { scale: 1 }], { duration: 275 })
  }
  if (hits === blocks.length) notice('100%  •  WELL DONE!')
  cash += Math.round((value * combo.multiplier) / 100) * 100
}
function hitstop(n: number) {
  shake = Math.max(shake, n)
  slow = n > 0.51 ? 0.128 : 0.058
  el('impact').animate([{ opacity: 0.47 * n }, { opacity: 0 }], { duration: 315 })
}
function point(event: PointerEvent) {
  pointer.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2)
  pointerActive = true
}
function getTarget(bomb: boolean) {
  if (pointerActive) {
    const snap = bomb && pickTarget(pointer)
    if (snap) return snap
    ray.setFromCamera(pointer, camera)
    return target(ray.ray)
  }
  return v3(Math.sin(yaw) * 10, 1, Math.cos(yaw) * 10).add(tapir.position)
}
function ability(k: Slot, direction = 1, queuedTarget?: T.Vector3) {
  if (!ready || paused || document.hidden || cooldowns[k] > inputBuffer) return
  audioStart()
  const at = queuedTarget ?? (k === 'stomp' ? tapir.position : getTarget(k === 'bomb'))
  if (cooldowns[k] > 0) {
    buffered.set(k, { direction, at })
    return
  }
  buffered.delete(k)
  cooldowns[k] = durations[k]
  if (k === 'stomp') {
    radius = sambal.useStomp()
    heatHud()
    stomp = 0.63
    sfx('step')
  } else if (k === 'bomb') {
    destination.copy(at)
    dir.copy(destination).sub(tapir.position)
    if (dir.x * dir.x + dir.z * dir.z > 4) yaw = Math.atan2(dir.x, dir.z)
    origin.copy(muzzle)
    fruit.position.copy(origin)
    fruit.visible = true
    travel = 0
    fire = 1
    sfx('launch')
  } else {
    combo.startSweep()
    sign = direction
    dir.copy(at).sub(tapir.position)
    aim = Math.hypot(dir.x, dir.z) > 2 ? Math.atan2(dir.x, dir.z) : yaw
    rotation = aim - sign * 0.96
    sweep = 0.96
    fire = 1
    sfx('laser')
  }
}
function abilities(dt: number) {
  if (fruit.visible) {
    travel = Math.min(1, travel + dt / 0.57)
    fruit.position.lerpVectors(origin, destination, travel)
    fruit.position.y += Math.sin(travel * pi) * 4.27
    fruit.rotation.set(travel * 6, travel * 9, 0)
    burst(fruit.position, 1.4, 2, true)
    if (travel >= 1) {
      fruit.visible = false
      ignite(destination, bombRadius)
      explosion(destination, bombRadius, 'bomb')
      boom(destination)
      hitstop(0.75)
      sfx('bomb')
    }
  }
  if (stomp > 0) {
    const last = stomp
    stomp = Math.max(0, stomp - dt)
    warningRing(tapir.position, radius, (stomp - 0.19) / 0.44)
    if (last > 0.19 && stomp <= 0.19) {
      const at = tapir.position
      const charged = radius === banjirRadius
      ignite(at, radius)
      explosion(at, radius, 'stomp')
      boom(at, charged ? 1.85 : 1.38)
      tsunami(at, radius)
      wave(at, radius, 0xff2456, 0.82)
      if (charged) {
        wideTime = 1.8
        pop(at, 'BANJIR!', true)
        wave(at, radius, 0x42ffff, 1.15)
        sfx('banjir')
        if (sambal.charged) refill()
      }
      for (let i = 0; i < 16; i++) {
        const a = (i * pi) / 8
        burst(v3(at.x + Math.sin(a) * 3, 0.25, at.z + Math.cos(a) * 3), 9, 14, true)
      }
      hitstop(1)
      sfx('stomp')
    }
  }
  if (sweep > 0) {
    sweep = Math.max(0, sweep - dt)
    const end = aim + sign * (0.96 - sweep * 2)
    const steps = Math.max(1, Math.ceil(Math.abs(end - rotation) / 0.046))
    for (let j = 1; j <= steps; j++) {
      const a = T.MathUtils.lerp(rotation, end, j / steps)
      dir.set(Math.sin(a) * 36, -2.4, Math.cos(a) * 36).add(muzzle)
      slice(muzzle, dir)
      ignite(muzzle, 1.55, dir)
    }
    beamFX(muzzle, dir, 0.96 - sweep)
    rotation = end
    shake = Math.max(0.16, shake)
    fire = 0.82
  } else laser.visible = false
  sambal.advance(dt, (at, final) => {
    const reach = final ? 7.5 : 5
    explosion(at, reach)
    boom(at, reach / 9)
    wave(at, reach, 0xff1567)
    pop(at, final ? 'SPICY!' : 'POW!', final)
    sfx('hop', final ? 1 : 0)
    hitstop(final ? 0.59 : 0.32)
  })
}
function movement(dt: number) {
  const held = (key: string) => Number(keys.has(key) || taps.has(key))
  const dx = held('d') - held('a') + analog.x
  const dz = held('s') - held('w') + analog.y
  taps.clear()
  dir.set(dx, 0, dz)
  if (dir.lengthSq() > 1) dir.normalize()
  if (dir.lengthSq() > 0.01) yaw = Math.atan2(dx, dz)
  velocity.lerp(dir.multiplyScalar(12.4), 1 - Math.exp(-dt * 7.4))
  speed = velocity.length() / 12.4
  const pos = tapir.position
  pos.addScaledVector(velocity, dt)
  pos.x = T.MathUtils.clamp(pos.x, -27, 27)
  pos.z = T.MathUtils.clamp(pos.z, -33, 24.5)
  const desired = sweep > 0 ? rotation : yaw
  const turn = desired - tapir.rotation.y
  tapir.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * (sweep > 0 ? 25 : 15)))
  if (speed > 0.012) {
    if (crush(pos, velocity.length())) hitstop(0.39)
    ignite(pos, 2.67)
  }
  const step = animateHero(time, dt, speed, stomp / 0.63, fire)
  if (step && speed > 0.23) {
    shake = Math.max(shake, 0.18 * speed)
    sfx('step')
    burst(pos, 2.1, 5)
  }
  fire = Math.max(0, fire - dt * 2)
}
function cameraUpdate(dt: number) {
  follow.lerp(tapir.position, 1 - Math.exp(-dt * 6))
  const noise = () => shake * (Math.random() - 0.5) * 0.65
  const extra = Math.max(0, 1.24 - camera.aspect) * 6.8
  wideTime = Math.max(0, wideTime - dt)
  pullback += ((wideTime ? 1 : 0) - pullback) * (1 - Math.exp(-dt * (wideTime ? 5 : 2.4)))
  camera.position.set(
    0.6 + noise(),
    11.65 + noise() + extra * 0.31 + pullback * 6,
    27.7 + extra + noise() + pullback * 6,
  ).add(follow)
  camera.lookAt(follow.x, 4.45, follow.z)
  camera.updateMatrixWorld()
}
function reset() {
  if (!ready) return
  rebuild()
  resetFX()
  resetSambal()
  sambal = new Sambal()
  wideTime = pullback = radius = 0
  heatHud()
  fruit.visible = laser.visible = false
  travel = stomp = sweep = shake = fire = slow = time = speed = 0
  hits = cash = bonusTime = 0
  el('mixBonus').hidden = true
  combo = new Combo()
  tapir.position.set(0, 0, 0)
  follow.set(0, 0, 0)
  velocity.set(0, 0, 0)
  yaw = tapir.rotation.y = defaultAngle
  animateHero(0, 0, 0, 0, 0)
  for (const id of ['combo', 'impact']) el(id).getAnimations().forEach(a => a.cancel())
  el('fuse').style.transform = 'scaleX(0)'
  for (const k of slots) cooldowns[k] = 0
  clearInputs()
  pointerActive = false
  cameraUpdate(0)
  hud()
  updateCooldown(0)
  restartAudio()
  sfx('rebuild')
  notice('CITY REBUILT!')
}
let drag: { x: number; y: number; id: number; moved: boolean } | null = null
function release() {
  keys.clear()
  taps.clear()
  document.querySelectorAll('.keys kbd').forEach((k) => k.classList.remove('down'))
  analog.set(0, 0)
  stick.style.display = 'none'
  drag = null
  heatHud()
}
function pause() {
  if (!ready) return
  paused = !paused
  clearInputs()
  setPaused(paused || document.hidden)
  if (paused) pauseScreen.showModal()
  else pauseScreen.close()
}
function sound() {
  mute()
  const b = el('audio')
  b.classList.toggle('muted', muted)
  const name = muted ? 'Enable sound' : 'Mute sound'
  b.setAttribute('aria-label', name)
  b.title = name + ' (M)'
  if (!muted) sfx('combo')
}
for (const id of slots) {
  const button = el(id)
  button.addEventListener('click', event => {
    const bounds = button.getBoundingClientRect()
    const reverse = id === 'beam' && event.clientX > bounds.left + bounds.width / 2
    ability(id, reverse ? -1 : 1)
  })
  button.addEventListener('pointerenter', () => (pointerActive = false))
}
el('rebuild').addEventListener('click', reset)
el('audio').addEventListener('click', sound)
el('pause').addEventListener('click', pause)
el('resume').addEventListener('click', pause)
pauseScreen.addEventListener('cancel', (e) => {
  e.preventDefault()
  pause()
})
function clearInputs() {
  release()
  buffered.clear()
}
window.addEventListener('blur', clearInputs)
document.addEventListener('visibilitychange', () => {
  clearInputs()
  last = performance.now()
  setPaused(!ready || paused || document.hidden)
})
window.addEventListener('resize', () => {
  resize()
  cameraUpdate(0)
  submitted = false
})
window.addEventListener('keydown', (e) => {
  if (!ready || e.metaKey || e.ctrlKey || e.altKey) return
  const k = e.key.toLowerCase()
  if (k === ' ' || k === 'escape') e.preventDefault()
  if (e.repeat) return
  if (k === 'escape' || k === 'p') {
    pause()
    return
  }
  if (paused) return
  if (['w', 'a', 's', 'd'].includes(k)) {
    audioStart()
    taps.add(k)
    keys.add(k)
    el(k).classList.add('down')
  } else if (k === ' ') ability('stomp')
  else if (k === 'q' || k === 'e') ability('beam', k === 'q' ? 1 : -1)
  else if (k === 'r') reset()
  else if (k === 'm') sound()
})
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase()
  if (keys.delete(k)) el(k).classList.remove('down')
})
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('pointerdown', (e) => {
  if (paused || !ready) return
  audioStart()
  if (e.pointerType === 'touch') {
    if (!drag) {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }
      canvas.setPointerCapture(e.pointerId)
    } else if (drag.moved) {
      point(e)
      ability('bomb')
      pointerActive = false
    }
    return
  }
  point(e)
  if (e.button === 0) ability('bomb')
  if (e.button === 2) ability('stomp')
})
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch') {
    point(e)
    return
  }
  if (!drag || drag.id !== e.pointerId) return
  const d = new T.Vector2(e.clientX - drag.x, e.clientY - drag.y)
  if (!drag.moved && d.length() < 9) return
  if (!drag.moved) {
    drag.moved = learnedDrag = true
    heatHud()
  }
  stick.style.cssText = 'display:block;left:' + drag.x + 'px;top:' + drag.y + 'px'
  analog.copy(d).multiplyScalar(0.024).clampLength(0, 1)
  knob.style.transform = 'translate(' + analog.x * 36 + 'px,' + analog.y * 36 + 'px)'
})
canvas.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) return
  if (!drag.moved) {
    point(e)
    ability('bomb')
    pointerActive = false
  }
  release()
})
canvas.addEventListener('pointercancel', (e) => {
  if (e.pointerId === drag?.id) release()
})

let last = 0
let submitted = false
let retryTimer = window.setTimeout(() => (retry.hidden = false), 12000)
retry.addEventListener('click', () => location.reload())

function cover(message: string) {
  ready = submitted = false
  clearInputs()
  setPaused(true)
  pauseScreen.close()
  game.inert = true
  startup.hidden = false
  el('status').textContent = message
  clearTimeout(retryTimer)
  retryTimer = window.setTimeout(() => (retry.hidden = false), 12000)
}

function failed(error: unknown) {
  console.error(error)
  cover('Couldn’t load Bukit Bintang. Check WebGL 2 and try again.')
  retry.hidden = false
}

// Leave the city behind the cover until the GPU has finished all passes.
// A restore follows this same path without advancing simulation or speech.
function presentCity() {
  if (!canDraw()) return
  if (!submitted) {
    syncBlocks()
    draw(false, true)
    if (contextLost()) return
    submitted = true
    return
  }
  drawSambal(sambal, time, camera, tapir.position, hits / blocks.length)
  ready = true
  clearTimeout(retryTimer)
  retry.hidden = startup.hidden = true
  game.inert = false
  if (paused) pauseScreen.showModal()
  setPaused(paused || document.hidden)
}

function frame(now: number) {
  const elapsed = Math.min(0.09, Math.max(0, (now - last) / 1000))
  last = now
  try {
    if (!document.hidden && !contextLost()) {
      if (!ready) presentCity()
      else if (!paused) play(elapsed)
    }
  } catch (error) {
    if (!contextLost()) {
      failed(error)
      return
    }
  }
  requestAnimationFrame(frame)
}
function play(elapsed: number) {
  const dt = elapsed * (slow > 0 ? 0.27 : 1)
  slow = Math.max(0, slow - elapsed)
  time += dt
  shake *= Math.exp(-dt * 8.4)
  const previousHits = hits
  const previousCombo = combo.multiplier
  combo.advance(dt)
  if (bonusTime > 0) {
    bonusTime = Math.max(0, bonusTime - dt)
    if (!bonusTime) el('mixBonus').hidden = true
  }
  movement(dt)
  abilities(dt)
  simulate(dt)
  tickFX(dt)
  motes(time)
  cameraUpdate(dt)
  updateCooldown(dt)
  if (previousHits !== hits || previousCombo !== combo.multiplier) hud()
  el('fuse').style.transform = 'scaleX(' + combo.remaining / comboTime + ')'
  if (canDraw()) {
    syncBlocks()
    draw(speed > 0.01 || fruit.visible || sweep > 0 || stomp > 0 || combo.remaining > 0)
    if (!contextLost()) drawSambal(sambal, time, camera, tapir.position, hits / blocks.length)
  }
}
async function init() {
  initRenderer()
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    cover('Restoring Bukit Bintang…')
  })
  canvas.addEventListener('webglcontextrestored', () => cameraUpdate(0))
  await city()
  bindPhysics(score)
  cameraUpdate(0)
  tapir.rotation.y = yaw
  animateHero(0, 0, 0, 0, 0)
  heatHud()
  last = performance.now()
  requestAnimationFrame(frame)
}
void init().catch(failed)
