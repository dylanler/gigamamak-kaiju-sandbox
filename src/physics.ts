import * as T from 'three'
import * as C from 'cannon-es'
import { Block, blocks, world, v3 } from './blocks'
import { tapir } from './tapir'
import { burst, scatter } from './fx'
import { sfx } from './audio'
import type { Attack } from './combo'

const rand = Math.random
const active = new Set<Block>(),
  loose = new Set<Block>()
const byBody = new Map<number, Block>()
const impacts = new Map<Block, T.Vector3>()
const transform = new T.Matrix4(),
  p = v3(),
  q = new T.Quaternion(),
  scale = v3()
const hidden = new T.Matrix4().makeScale(0, 0, 0).setPosition(0, -20, 0)
const occluded = new Set<Block>()
let score: (value: number, attack?: Attack) => void
export function bindPhysics(onBreak: typeof score) {
  score = onBreak
  for (const b of blocks) byBody.set(b.body.id, b)
  world.addEventListener('beginContact', ({ bodyA: a, bodyB: b }: { bodyA: C.Body; bodyB: C.Body }) => {
    if (a.type === C.Body.STATIC) {
      const temp = b
      b = a
      a = temp
    }
    if (b.type !== C.Body.STATIC || a.type !== C.Body.DYNAMIC || a.velocity.lengthSquared() < 95) return
    const target = byBody.get(b.id)
    const source = byBody.get(a.id)
    if (!target || !source || source.age < 0.105 || a.mass < target.size.x * target.size.z * 0.46) return
    const delta = b.position.vsub(a.position)
    delta.normalize()
    if (delta.dot(a.velocity) > 8.1) {
      impacts.set(target, v3(a.velocity.x * 0.58, 3.5 + rand() * 3.5, a.velocity.z * 0.58))
    }
  })
}
function launch(b: Block, vel: T.Vector3, attack?: Attack) {
  if (b.broken) return
  b.broken = true
  scatter(b)
  loose.delete(b)
  active.add(b)
  const body = b.body
  body.type = C.Body.DYNAMIC
  body.mass = Math.max(0.54, b.size.x * b.size.y * b.size.z * 0.46)
  body.updateMassProperties()
  body.wakeUp()
  body.velocity.set(vel.x, vel.y, vel.z)
  const spin = b.kind === 'car' ? 13 : 6
  body.angularVelocity.set((rand() - 0.5) * spin, (rand() - 0.5) * spin, (rand() - 0.5) * spin)
  for (const above of b.children) {
    if (above.broken || loose.has(above)) continue
    loose.add(above)
    above.delay = 0.044 + rand() * 0.093
    above.tilt = Math.atan2(vel.x, vel.z) + (rand() - 0.5) * 0.63
  }
  burst(b.original, 4, 6 + Math.min(20, Math.ceil(b.size.x * b.size.y)))
  score(b.value, attack)
  sfx('collapse')
}
function horizontal(b: Block, at: T.Vector3) {
  const dx = Math.max(0, Math.abs(b.original.x - at.x) - b.size.x * 0.5)
  const dz = Math.max(0, Math.abs(b.original.z - at.z) - b.size.z * 0.5)
  return Math.hypot(dx, dz)
}
export function crush(at: T.Vector3, speed: number) {
  let hits = 0
  for (const b of blocks) {
    if (b.broken || b.original.y > 8.5 || horizontal(b, at) > 2.67) continue
    const angle = Math.atan2(b.original.x - at.x, b.original.z - at.z)
    const power = 6 + speed * 0.4 + rand() * 4
    launch(b, v3(Math.sin(angle) * power, 3 + rand() * 6, Math.cos(angle) * power), 'charge')
    hits++
  }
  return hits
}
export function explosion(at: T.Vector3, r: number, attack?: 'bomb' | 'stomp') {
  const stomp = attack === 'stomp'
  for (const b of blocks) {
    if (b.broken) continue
    const dy = Math.max(0, Math.abs(at.y - b.original.y) - b.size.y * 0.5)
    const d = Math.hypot(horizontal(b, at), dy * (stomp ? 1.64 : 1))
    if (d > r) continue
    const power = 1 - (d / r) * 0.74
    const force = power * (13 + rand() * 8)
    const a = Math.atan2(b.original.x - at.x, b.original.z - at.z) + (rand() - 0.5) * 0.74
    launch(b, v3(Math.sin(a) * force, (stomp ? 16 : 7) * power + rand() * 7, Math.cos(a) * force), attack)
  }
  for (const b of active) {
    const body = b.body
    const d = body.position
    const dist = at.distanceTo(p.set(d.x, d.y, d.z))
    if (dist < r && b.age > 0.01) {
      body.wakeUp()
      body.velocity.y += 9
      body.velocity.x += d.x - at.x
      body.velocity.z += d.z - at.z
    }
  }
}
const box = new T.Box3(),
  hit = v3()
function bounds(b: Block) {
  const half = scale.copy(b.size).multiplyScalar(0.5)
  box.min.copy(b.original).sub(half)
  box.max.copy(b.original).add(half)
  return box
}
export function target(ray: T.Ray) {
  let best = Infinity
  const result = v3()
  for (const b of blocks) {
    if (b.broken || occluded.has(b) || !ray.intersectBox(bounds(b), hit)) continue
    const d = hit.distanceToSquared(ray.origin)
    if (d < best) {
      best = d
      result.copy(hit)
    }
  }
  if (best === Infinity) {
    ray.at(ray.direction.y < -0.004 ? -ray.origin.y / ray.direction.y : 88, result)
    result.clamp(v3(-29, 0.35, -34), v3(29, 0.35, 26))
  }
  return result
}
export function slice(from: T.Vector3, to: T.Vector3) {
  const ray = new T.Ray(from, to.clone().sub(from).normalize())
  const reach = from.distanceToSquared(to)
  for (const b of blocks) {
    if (b.broken || !ray.intersectBox(bounds(b).expandByScalar(0.69), hit) || hit.distanceToSquared(from) > reach)
      continue
    launch(
      b,
      v3(ray.direction.x * 12 + (rand() - 0.5) * 5, 3 + rand() * 5, ray.direction.z * 12 + (rand() - 0.5) * 5),
      'beam',
    )
    burst(hit, 9, 18, true)
  }
}
function step(dt: number) {
  for (const b of loose) {
    b.delay -= dt
    if (b.delay > 0) continue
    const fall = 1.8 + rand() * 4
    launch(b, v3(Math.sin(b.tilt) * fall, 0.35, Math.cos(b.tilt) * fall))
  }
  if (!active.size) return
  world.step(dt)
  for (const [b, v] of impacts) launch(b, v)
  impacts.clear()
  for (const b of active) {
    b.age += dt
    const body = b.body
    if (b.age > 6.25 || Math.abs(body.position.x) > 41 || Math.abs(body.position.z) > 41) {
      b.update(hidden)
      world.removeBody(body)
      active.delete(b)
    }
  }
}
let accumulator = 0
export function simulate(dt: number) {
  accumulator += dt
  const fixed = 1 / 60
  while (accumulator >= fixed) {
    step(fixed)
    accumulator -= fixed
  }
}
export function syncBlocks() {
  const at = tapir.position
  for (const b of blocks) {
    if (b.broken) continue
    const d = b.original.z - at.z + b.size.z * 0.5
    const cover =
      d > 3.6 &&
      Math.abs(b.original.x - at.x) < b.size.x * 0.5 + 2.92 &&
      b.original.y + b.size.y / 2 > d * 0.4 - 0.8
    if (cover && !occluded.has(b)) {
      b.update(hidden)
      occluded.add(b)
    }
    if (!cover && occluded.delete(b)) b.update()
  }
  for (const b of active) {
    const body = b.body
    const { x, y, z } = body.position
    // Burn out the neon on spent debris before it can read as another target.
    const foreground = T.MathUtils.smoothstep(z - at.z, 1, 5)
    const spent = T.MathUtils.smoothstep(b.age, 0.42, 1.55)
    const fade = spent * foreground
    const cover = Math.abs(x - at.x) < b.size.x * 0.5 + 2.4 && y + b.size.y * 0.5 > (z - at.z) * 0.38
    const dim = Math.round((0.55 * spent + 0.4 * fade) * 16) / 16
    const rot = body.quaternion
    const s = Math.min(1, (6.25 - b.age) * 1.42) * (1 - fade * (cover ? 1 : 0.65))
    transform.compose(p.set(x, y, z), q.set(rot.x, rot.y, rot.z, rot.w), scale.setScalar(s))
    b.update(transform, 1 - dim)
  }
}
export function rebuild() {
  accumulator = 0
  impacts.clear()
  active.clear()
  loose.clear()
  occluded.clear()
  for (const b of blocks) {
    const body = b.body
    b.broken = false
    b.age = 0
    b.delay = -1
    body.type = C.Body.STATIC
    body.mass = 0
    body.updateMassProperties()
    body.position.set(...b.original.toArray())
    body.quaternion.set(...b.yaw.toArray())
    body.angularVelocity.setZero()
    body.velocity.setZero()
    body.force.setZero()
    body.torque.setZero()
    body.aabbNeedsUpdate = true
    if (body.world === null) world.addBody(body)
    b.update()
  }
  world.broadphase.dirty = true
}
