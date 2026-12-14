import { Camera, Vector2, Vector3 } from 'three'
import { Block, blocks } from './blocks'
import { hopTime, Relay, Sambal } from './sambal'

// Ink sits above the HDR pass so even distant targets keep a crisp silhouette.
const layer = document.querySelector<HTMLCanvasElement>('#stickers')!
const c = layer.getContext('2d')!
const ink = '#180b2b'
const lemon = '#ffed50'
const pepper = new Path2D('M-18 8 Q-5 11 1 -6 C6 -18 20 -9 15 2 Q9 20 -18 8 Z')
const stem = new Path2D('M2 -8 Q4 -13 10 -11 Q11 -17 16 -18 L18 -14 Q13 -14 13 -10 Q18 -9 17 -3 L11 -6 L8 -3 L7 -8 Z')
const pin = new Path2D('M-7 19 L7 19 L0 26 Z')
const corner = new Path2D('M-14 -6 L-14 -14 L-6 -14')
const screen = new Vector3()
const arc = new Vector3()
type Target = { x: number; y: number; radius: number; relay?: Relay; block?: Block }
const targets: Target[] = []
const pops: { at: Vector3; text: string; big: boolean; start: number }[] = []
let lastTime = 0

function paint(path: Path2D, fill: string, width: number, edge = ink) {
  c.lineWidth = width
  c.strokeStyle = edge
  c.stroke(path)
  c.fillStyle = fill
  c.fill(path)
}

function drawPepper() {
  paint(pepper, '#fd1644', 7, '#fff6bf')
  paint(stem, '#9afd29', 6, '#fff6bf')
  paint(pepper, '#fd1644', 3.5)
  paint(stem, '#9afd29', 2.7)
  c.beginPath()
  c.moveTo(-3, 6)
  c.quadraticCurveTo(2, 3, 4, -3)
  c.strokeStyle = '#fff4ae'
  c.lineWidth = 2.6
  c.stroke()
}

function project(at: Vector3, camera: Camera, lift: number) {
  screen.copy(at)
  screen.y += lift
  screen.project(camera)
  screen.x = (1 + screen.x) * innerWidth / 2
  screen.y = (1 - screen.y) * innerHeight / 2
  return screen
}

function marker(relay: Relay, camera: Camera, time: number, size: number) {
  const at = relay.path[0]
  const { x, y, z } = project(at, camera, 2.4)
  const bob = Math.sin(time * 4 + at.x)
  const cy = y - size * (20 + 2 * bob)
  if (z > 1 || z < -1 || x < 18 || x > innerWidth - 18 || cy < innerHeight * 0.15 || cy > innerHeight * 0.78) return
  targets.push({ x, y: cy, radius: Math.max(27, size * 25), relay })
  c.save()
  c.translate(x, cy)
  c.scale(size, size)
  paint(pin, lemon, 3)
  c.rotate(bob * 0.09)
  drawPepper()
  c.restore()
}

// Trace the silhouette of the section's oriented box rather than drawing
// through the middle of a roof or billboard with a wireframe.
function outline(block: Block, camera: Camera, size: number) {
  const points: Vector2[] = []
  for (const x of [-0.5, 0.5]) {
    for (const y of [-0.5, 0.5]) {
      for (const z of [-0.5, 0.5]) {
        arc.set(x, y, z).multiply(block.size).applyMatrix4(block.base)
        const p = project(arc, camera, 0)
        if (p.z < -1 || p.z > 1) return
        points.push(new Vector2(p.x, p.y))
      }
    }
  }
  points.sort((a, b) => a.x - b.x || a.y - b.y)
  const edge = new Vector2()
  const side = new Vector2()
  const path = new Path2D()
  for (let i = 0; i < 2; i++) {
    const hull: Vector2[] = []
    for (const point of points) {
      while (hull.length > 1) {
        const a = hull[hull.length - 2]
        const b = hull[hull.length - 1]
        if (edge.subVectors(b, a).cross(side.subVectors(point, a)) > 0) break
        hull.pop()
      }
      hull.push(point)
    }
    for (const point of hull) path.lineTo(point.x, point.y)
    points.reverse()
  }
  path.closePath()
  c.save()
  c.strokeStyle = ink
  c.lineWidth = 5 * size
  c.stroke(path)
  c.shadowBlur = 9
  c.shadowColor = '#12eaff'
  paint(path, '#26faff25', 2.6 * size, '#87ffff')
  c.restore()
}

// Prefer a visible survivor over an off-screen one, then show a directional
// target when the last sections are outside the camera.
function guide(sambal: Sambal, camera: Camera, hero: Vector3, size: number, destruction: number) {
  let relay: Relay | undefined
  let block: Block | undefined
  let distance = Infinity
  if (destruction >= 0.75) {
    for (const candidate of blocks) {
      if (candidate.broken || candidate.delay >= 0) continue
      const { x, y, z } = project(candidate.original, camera, 0)
      const visible = Math.abs(z) <= 1 && x > 24 && x < innerWidth - 24 && y > innerHeight * 0.19 && y < innerHeight * 0.75
      const d = hero.distanceToSquared(candidate.original) + (visible ? 0 : 10000)
      if (d < distance) {
        distance = d
        block = candidate
      }
    }
    if (block) outline(block, camera, size)
  } else if (!targets.length) {
    for (const candidate of sambal.relays) {
      if (candidate.next) continue
      const d = hero.distanceToSquared(candidate.path[0])
      if (d < distance) {
        distance = d
        relay = candidate
      }
    }
  }
  const at = relay?.path[0] ?? block?.original
  if (!at) return
  const p = project(at, camera, 0)
  const margin = size * 35
  const behind = p.z > 1 || p.z < -1
  const x = behind ? innerWidth / 2 : Math.max(margin, Math.min(innerWidth - margin, p.x))
  const y = behind ? innerHeight * 0.7 : Math.max(innerHeight * 0.21, Math.min(innerHeight * 0.7, p.y))
  targets.push({ x, y, radius: Math.max(27, size * 25), relay, block })
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  if (relay) drawPepper()
  else {
    for (let i = 0; i < 4; i++) {
      c.strokeStyle = ink
      c.lineWidth = 5
      c.stroke(corner)
      c.strokeStyle = '#56fffc'
      c.lineWidth = 2.5
      c.stroke(corner)
      c.rotate(Math.PI / 2)
    }
  }
  if (behind || x !== p.x || y !== p.y) {
    if (!behind) c.rotate(Math.atan2(x - p.x, p.y - y))
    paint(pin, relay ? lemon : '#56fffc', 3)
  }
  c.restore()
}

// The curved ribbon and its head share the same simulation clock as the blast.
function lob(relay: Relay, camera: Camera, size: number) {
  const { path, next, elapsed } = relay
  const u = Math.max(0, elapsed / hopTime)
  const direction = Math.sign(path[next].x - path[next - 1].x)
  for (let j = 13; j >= 0; j--) {
    const t = u - j * 0.025
    if (t < 0) continue
    arc.lerpVectors(path[next - 1], path[next], t)
    const { x, y, z } = project(arc, camera, Math.sin(Math.PI * t) * 6.2)
    if (z > 1 || z < -1) continue
    if (j) {
      c.fillStyle = j < 6 ? lemon : '#ff315f'
      c.beginPath()
      c.arc(x, y, (14 - j) * size * 0.75, 0, Math.PI * 2)
      c.fill()
    } else {
      c.save()
      c.translate(x, y)
      c.scale(-direction * size * 1.3, size * 1.3)
      c.rotate(t * Math.PI * 2)
      drawPepper()
      c.restore()
    }
  }
}

export function pickTarget(pointer: Vector2) {
  const x = (pointer.x + 1) * innerWidth / 2
  const y = (1 - pointer.y) * innerHeight / 2
  let closest: Vector3 | undefined
  let best = Infinity
  for (const target of targets) {
    if (target.relay?.next || target.block?.broken) continue
    const distance = Math.hypot(x - target.x, y - target.y)
    if (distance < target.radius && distance < best) {
      closest = target.relay?.path[0] ?? target.block?.original
      best = distance
    }
  }
  return closest
}

export function pop(at: Vector3, text: string, big: boolean) {
  // A wide stomp can start several simultaneous relays. Keep just one
  // exclamation per beat so the hero and next target stay visible.
  if (pops.some(p => p.text === text && lastTime - p.start < 0.32)) return
  pops.push({ at: at.clone(), text, big, start: lastTime })
}

function lettering(camera: Camera, time: number, size: number) {
  for (let i = pops.length - 1; i >= 0; i--) {
    const { at, text, big, start } = pops[i]
    const u = (time - start) / (big ? 0.78 : 0.44)
    if (u >= 1) {
      pops.splice(i, 1)
      continue
    }
    const { x, y, z } = project(at, camera, (text === 'BANJIR!' ? 9 : 3) + 2 * u)
    if (z > 1 || z < -1) continue
    const scale = size * (big ? 1 : 0.74) * (1 + 0.24 * Math.sin(Math.min(1, u * 4) * Math.PI))
    c.save()
    c.translate(Math.max(65 * size, Math.min(innerWidth - 65 * size, x)), y)
    c.rotate(at.x > 0 ? 0.1 : -0.12)
    c.scale(scale, scale)
    c.globalAlpha = Math.min(1, (1 - u) * 5)
    c.font = 'italic 800 35px "Barlow Condensed", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const w = c.measureText(text).width * 0.54
    const star = new Path2D()
    for (let j = 0; j < 26; j++) {
      const a = Math.PI * j / 13
      const r = j % 2 ? 0.77 : 1.24 + Math.sin(j * 4) * 0.2
      star.lineTo(Math.cos(a) * w * r, Math.sin(a) * 29 * r)
    }
    star.closePath()
    paint(star, big ? '#fa214c' : '#16c6cc', 4)
    c.strokeStyle = ink
    c.lineWidth = 7
    c.strokeText(text, 0, 1)
    c.fillStyle = big ? lemon : '#fff'
    c.fillText(text, 0, 0)
    c.restore()
  }
}

export function resetSambal() {
  lastTime = 0
  pops.length = targets.length = 0
  c.clearRect(0, 0, innerWidth, innerHeight)
}

export function drawSambal(sambal: Sambal, time: number, camera: Camera, hero: Vector3, destruction: number) {
  lastTime = time
  const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2600000 / (innerWidth * innerHeight)))
  const w = Math.round(innerWidth * ratio)
  const h = Math.round(innerHeight * ratio)
  if (layer.width !== w || layer.height !== h) {
    layer.width = w
    layer.height = h
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.lineJoin = c.lineCap = 'round'
  }
  targets.length = 0
  c.clearRect(0, 0, innerWidth, innerHeight)
  const size = Math.max(0.74, Math.min(1.45, innerHeight / 740))
  for (const relay of sambal.relays) {
    if (!relay.next) marker(relay, camera, time, size)
    else if (relay.next < relay.path.length) lob(relay, camera, size)
  }
  guide(sambal, camera, hero, size, destruction)
  lettering(camera, time, size)
}
