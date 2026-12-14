import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { scene } from './render'
import { Block, pick, pi, v3 } from './blocks'
import { soft } from './lighting'
import { banjirRadius } from './sambal'

const rand = Math.random
const dummy = new T.Object3D(),
  up = v3(0, 1, 0)
const max = 700
const chunks = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), max)
const sparks = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), max)
const clouds = new T.InstancedMesh(
  new T.IcosahedronGeometry(0.5, 1),
  new T.MeshLambertMaterial({ transparent: true, opacity: 0.51, depthWrite: false }),
  max,
)
for (const m of [chunks, sparks, clouds]) {
  m.frustumCulled = false
  m.count = 0
  scene.add(m)
}
type Particle = {
  p: T.Vector3
  vel: T.Vector3
  spin: number
  len: number
  life: number
  w: number
  type: number
  c: T.Color
}
const particles: Particle[] = []
export function burst(at: T.Vector3, strength: number, n: number, hot = false) {
  for (let i = 0; i < n; i++) {
    if (particles.length >= max) particles.shift()
    const angle = rand() * pi * 2
    const type = n < 3 ? 1 : i % 7 === 0 ? 2 : i % 3 || (hot && i % 2) ? 1 : 0
    const speed = (rand() * 0.87 + 0.22) * strength * (type === 2 ? 0.46 : 1)
    const len = 0.38 + rand() * 0.7 + (type === 2 ? 0.35 : 0)
    const color =
      type === 0
        ? pick([0xffd5a4, 0x3b314b, 0x241e39, 0xbb7572, 0x7e7baf])
        : type === 1
          ? pick([0xffa005, 0xff5411, 0xffec56, 0xfffaad])
          : hot
            ? 0xffae64
            : 0x63517a
    particles.push({
      p: at.clone(),
      vel: v3(Math.sin(angle) * speed, (rand() + 0.34) * speed, Math.cos(angle) * speed),
      len,
      life: len,
      w: type === 2 ? 1 + rand() * 1.7 : type === 1 ? 0.037 + rand() * 0.097 : 0.12 + rand() * 0.32,
      type,
      spin: rand() * 14 - 7,
      c: new T.Color(color).multiplyScalar(type === 1 ? 5 : 1),
    })
  }
}
const rings: { m: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>; life: number; len: number; radius: number }[] = []
export function wave(at: T.Vector3, radius: number, color: number, len = 0.56) {
  for (let j = 0; j < 2; j++) {
    const mat = new T.MeshBasicMaterial({
      color: new T.Color(color).multiplyScalar(4),
      side: T.DoubleSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
    const m = new T.Mesh(new T.RingGeometry(j === 0 ? 0.95 : 0.975, 1, 96), mat)
    m.position.copy(at)
    m.rotation.x = -pi / 2
    m.position.y += 0.24 + j * 0.15
    scene.add(m)
    rings.push({ m, life: len, len, radius: radius * (j === 0 ? 1 : 0.78) })
  }
}
const flash = new T.PointLight(0xff9913, 0, 19, 1.5)
const fire = new T.Sprite(
  new T.SpriteMaterial({
    map: soft,
    color: new T.Color(7, 2.43, 0.14),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  }),
)
scene.add(flash, fire)
fire.visible = false
export function boom(at: T.Vector3, power = 1) {
  flash.position.copy(at)
  flash.position.y += 1.6
  flash.intensity = 540 * power
  fire.position.copy(flash.position)
  burst(at, 13 * power, 135, true)
  wave(at, 9 * power, 0xffa60e)
}
export function tickFX(dt: number) {
  updateSplash(dt)
  flash.intensity *= Math.exp(-dt * 10)
  fire.visible = flash.intensity > 4
  fire.scale.setScalar(0.76 * Math.sqrt(flash.intensity))
  for (let i = rings.length - 1; i >= 0; i--) {
    const b = rings[i]
    b.life -= dt
    if (b.life <= 0) {
      scene.remove(b.m)
      b.m.material.dispose()
      b.m.geometry.dispose()
      rings.splice(i, 1)
    } else {
      b.m.scale.setScalar((1 - (b.life / b.len) ** 3) * b.radius)
      b.m.material.opacity = b.life / b.len
    }
  }
  clouds.count = sparks.count = chunks.count = 0
  for (let i = particles.length - 1; i >= 0; i--) {
    const a = particles[i]
    a.life -= dt
    if (a.life <= 0) {
      particles.splice(i, 1)
      continue
    }
    const cloud = a.type === 2
    const m = cloud ? clouds : a.type === 1 ? sparks : chunks
    a.p.addScaledVector(a.vel, dt)
    a.vel.y -= cloud ? dt : 23 * dt
    a.vel.multiplyScalar(Math.exp(-dt * (cloud ? 3 : 1.15)))
    if (a.p.y < 0.1) {
      a.p.y = 0.1
      a.vel.y = Math.abs(a.vel.y) * 0.48
    }
    dummy.position.copy(a.p)
    const s = a.w * Math.min(1, a.life * 3) * (cloud ? 0.3 + 1 - a.life / a.len : 1)
    dummy.rotation.set(a.spin * a.life, a.spin * 9, a.spin * a.life * 1.56)
    dummy.scale.set(s, s * (a.type === 1 ? 3.66 : 1), s)
    dummy.updateMatrix()
    m.setMatrixAt(m.count, dummy.matrix)
    m.setColorAt(m.count++, a.c)
  }
  for (const m of [chunks, sparks, clouds])
    if (m.count) {
      m.instanceMatrix.needsUpdate = true
      m.instanceColor!.needsUpdate = true
    }
}
export function resetFX() {
  particles.length = 0
  rubble.count = 0
  splash.visible = false
  warning.visible = false
  flash.intensity = 0
  for (const ring of rings) ring.life = 0
  tickFX(0)
}
function durian() {
  const fruit = new T.Group()
  const shapes: T.BufferGeometry[] = []
  for (let i = 0; i < 95; i++) {
    const u = (i + 0.5) / 95,
      h = 2 * u - 1,
      r = Math.sqrt(1 - h * h)
    const d = v3(r * Math.sin(i * 2.4), h, r * Math.cos(i * 2.4))
    const spike = new T.ConeGeometry(0.203, 0.42, 5)
    spike.translate(0, 0.76, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(up, d))
    shapes.push(spike)
  }
  fruit.add(
    new T.Mesh(
      mergeGeometries(shapes),
      new T.MeshLambertMaterial({ color: 0xffca02, emissive: 0xff7600, emissiveIntensity: 1.35 }),
    ),
  )
  fruit.add(
    new T.Mesh(new T.SphereGeometry(0.67, 16, 12), new T.MeshBasicMaterial({ color: new T.Color(5, 2.7, 0.07) })),
  )
  const stem = new T.Mesh(
    new T.CylinderGeometry(0.093, 0.113, 0.56),
    new T.MeshLambertMaterial({ color: 0x72c52c }),
  )
  stem.position.y = 1.07
  fruit.add(stem)
  return fruit
}
export const fruit = durian()
export const laser = new T.Group()
for (let i = 0; i < 3; i++) {
  const mat = new T.MeshBasicMaterial({
    color: i === 0 ? new T.Color(9, 7, 1.44) : new T.Color(4, 1.27, 0.03),
    transparent: i > 0,
    opacity: i === 1 ? 0.58 : 0.12,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const ray = new T.Mesh(new T.CylinderGeometry([0.145, 0.306, 0.75][i], [0.145, 0.26, 0.56][i], 1, 12), mat)
  laser.add(ray)
}
const spiralMat = new T.MeshBasicMaterial({ color: new T.Color(3, 1.1, 0.045) })
for (let i = 0; i < 12; i++) {
  const loop = new T.Mesh(new T.TorusGeometry(0.57, 0.037, 6, 35), spiralMat)
  loop.rotation.x = pi / 2
  laser.add(loop)
}
laser.visible = fruit.visible = false
scene.add(laser, fruit)
export function beamFX(from: T.Vector3, to: T.Vector3, t: number) {
  laser.visible = true
  const d = to.clone().sub(from)
  const len = d.length()
  laser.position.copy(from).lerp(to, 0.5)
  laser.quaternion.setFromUnitVectors(up, d.normalize())
  for (let i = 0; i < laser.children.length; i++) {
    const part = laser.children[i]
    if (i < 3) part.scale.set(1, len, 1)
    else {
      part.position.y = ((((i - 3) / 12 + t * 1.5) % 1) - 0.5) * len
      part.scale.setScalar(0.8 + Math.sin(i + t * 8) * 0.36)
    }
  }
}

// Cheap persistent fragments preserve the path of destruction after the
// expensive rigid bodies have settled and been retired.
const rubble = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 3600)
rubble.count = 0
rubble.frustumCulled = false
rubble.receiveShadow = true
scene.add(rubble)
export function scatter(b: Block) {
  const big = b.kind === 'tower' || b.kind === 'shop'
  for (let i = 0; i < (big ? 9 : 3) && rubble.count < 3600; i++) {
    const n = rubble.count++
    const w = big ? 0.18 + rand() * 0.63 : 0.12 + rand() * 0.24
    const dx = (rand() - 0.5) * (b.size.x + 1),
      dz = (rand() - 0.5) * (b.size.z + 1)
    dummy.position.set(b.original.x + dx, 0.1 + w * 0.19, b.original.z + dz)
    dummy.rotation.set(rand() * pi, rand() * pi, rand() * pi)
    dummy.scale.set(w, w * 0.41, w * 0.64)
    dummy.updateMatrix()
    rubble.setMatrixAt(n, dummy.matrix)
    rubble.setColorAt(n, new T.Color(pick([0x77677a, 0x5d5160, 0x383450, 0xafabc4, 0x564158, 0xd59353])))
  }
  rubble.instanceMatrix.needsUpdate = true
  rubble.instanceColor!.needsUpdate = true
}

// Show the eventual footprint during the jump, while it can still be steered.
const warning = new T.Mesh(
  new T.RingGeometry(0.977, 1, 96),
  new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
)
warning.rotation.x = -pi / 2
warning.visible = false
scene.add(warning)
export function warningRing(at: T.Vector3, radius: number, remaining: number) {
  warning.visible = remaining > 0
  warning.position.set(at.x, 0.3, at.z)
  warning.scale.setScalar(radius)
  warning.material.color.setHex(radius === banjirRadius ? 0xffd023 : 0xff2360).multiplyScalar(4)
  warning.material.opacity = 1 - 0.8 * remaining
}

// A rising wave with a frothy rim for the teh tarik stomp.
const splash = new T.Group()
splash.visible = false
scene.add(splash)
const crest: T.Vector3[] = []
for (let j = 0; j <= 144; j++) {
  const a = (j * pi) / 72
  const h = 1 + 0.31 * Math.cos(7 * a) + 0.21 * Math.sin(13 * a) + 0.08 * Math.cos(a * 29)
  crest.push(v3(Math.sin(a), h, Math.cos(a)))
}
const sheet = new T.BufferGeometry()
const coords: number[] = [],
  indices: number[] = []
for (let j = 0; j < crest.length; j++) {
  const o = 2 * j,
    tip = crest[j]
  coords.push(tip.x * 0.88, 0.04, tip.z * 0.88, tip.x, tip.y, tip.z)
  if (j) indices.push(o - 2, o - 1, o, o, o - 1, o + 1)
}
sheet.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
sheet.setIndex(indices)
const tea = new T.MeshBasicMaterial({
  color: new T.Color(2.4, 0.54, 0.064),
  side: T.DoubleSide,
  transparent: true,
  depthWrite: false,
})
const foam = new T.MeshBasicMaterial({ color: new T.Color(3.2, 2, 0.9), transparent: true, depthWrite: false })
splash.add(new T.Mesh(sheet, tea))
const froth = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), foam, 288)
for (let i = 0; i < 288; i++) {
  dummy.position.copy(crest[i % 144])
  if (i >= 144) {
    dummy.position.y += rand() * 0.45
    dummy.position.x *= 1 + rand() * 0.1
  }
  dummy.scale.set(0.03, 0.084 + rand() * 0.07, 0.03).multiplyScalar(i < 144 ? 1 : 0.43)
  dummy.rotation.set(0, 0, 0)
  dummy.updateMatrix()
  froth.setMatrixAt(i, dummy.matrix)
}
splash.add(froth)
let elapsed = 0
let reach = 0
export function tsunami(at: T.Vector3, radius: number) {
  splash.visible = true
  splash.position.copy(at)
  elapsed = 0
  reach = radius
}
function updateSplash(dt: number) {
  if (!splash.visible) return
  elapsed += dt
  const u = Math.min(1, elapsed / 0.83)
  const r = 3 + (reach - 3) * (1 - (1 - u) ** 2)
  splash.scale.set(r, reach * 0.2 * Math.sin(pi * u) ** 0.84 + 0.03, r)
  tea.opacity = 0.63 * (1 - u * u)
  foam.opacity = 1 - u * u
  if (u >= 1) splash.visible = false
}
