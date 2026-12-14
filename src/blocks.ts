import * as T from 'three'
import * as C from 'cannon-es'
import { scene } from './render'

export const pi = Math.PI
export const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export let seed = 13779
export const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
export const pick = <V>(list: V[]) => list[Math.floor(rand() * list.length)]
export const ink = 0x171834
export const steel = 0x414367
const cube = new T.BoxGeometry()
const round = new T.CylinderGeometry(0.5, 0.5, 1, 10)
const globe = new T.SphereGeometry(0.5, 8, 6)
const cone = new T.ConeGeometry(0.5, 1, 7)
const solid = new T.MeshLambertMaterial()
const lit = new T.MeshBasicMaterial()
const V = new T.Vector3(),
  rot = new T.Quaternion(),
  euler = new T.Euler()
type Part = { matrix: T.Matrix4; index: number; batch: Batch; color: T.Color }
type Batch = { pieces: Part[]; mesh?: T.InstancedMesh<T.BufferGeometry, T.Material> }
const batches = new Map<T.BufferGeometry, Map<T.Material, Batch>>()
export const blocks: Block[] = []
export type Kind = 'tower' | 'shop' | 'car' | 'stall' | 'sign' | 'rail' | 'tree'
export const world = new C.World({ gravity: new C.Vec3(0, -23, 0), allowSleep: true })
world.broadphase = new C.SAPBroadphase(world)
world.defaultContactMaterial.friction = 0.54
world.defaultContactMaterial.restitution = 0.18
;(world.solver as C.GSSolver).iterations = 6
world.addBody(new C.Body({ shape: new C.Box(new C.Vec3(65, 1, 65)), position: new C.Vec3(0, -1, 0) }))

// A rigid section owns every bit of trim, glass, and signage attached to it.
// Static sections cost no integration time until a fracture releases them.
export class Block {
  parts: Part[] = []
  base: T.Matrix4
  original: T.Vector3
  yaw: T.Quaternion
  body!: C.Body
  children: Block[] = []
  kind: Kind = 'tower'
  broken = false
  age = 0
  value = 0
  delay = -1
  tilt = 0
  private brightness = 1
  size = new T.Vector3()
  constructor(x = 0, y = 0, z = 0, angle = 0) {
    this.original = v3(x, y, z)
    this.yaw = new T.Quaternion().setFromAxisAngle(v3(0, 1, 0), angle)
    this.base = new T.Matrix4().compose(this.original, this.yaw, v3(1, 1, 1))
  }
  rigid(w: number, h: number, d: number, kind: Kind, below?: Block) {
    this.size.set(w, h, d)
    this.kind = kind
    this.value = kind === 'car' ? 45000 : Math.round(Math.max(15, w * h * d * 3.8)) * 1000
    this.body = new C.Body({
      shape: new C.Box(new C.Vec3(w * 0.488, h * 0.49, d * 0.488)),
      position: new C.Vec3(...this.original.toArray()),
      quaternion: new C.Quaternion(...this.yaw.toArray()),
      linearDamping: 0.17,
      angularDamping: 0.45,
      sleepSpeedLimit: 0.75,
      sleepTimeLimit: 0.65,
    })
    world.addBody(this.body)
    below?.children.push(this)
    blocks.push(this)
    return this
  }
  add(
    geo: T.BufferGeometry,
    mat: T.Material,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    brightness = 1,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    if (!batches.has(geo)) batches.set(geo, new Map())
    const map = batches.get(geo)!
    if (!map.has(mat)) map.set(mat, { pieces: [] })
    const batch = map.get(mat)!
    const matrix = new T.Matrix4().makeRotationFromQuaternion(rot.setFromEuler(euler.set(rx, ry, rz, 'YXZ')))
    matrix.scale(V.set(w, h, d)).setPosition(x, y, z)
    const p = { matrix, batch, index: batch.pieces.length, color: new T.Color(color).multiplyScalar(brightness) }
    this.parts.push(p)
    batch.pieces.push(p)
    return this
  }
  box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    light = 0,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    return this.add(cube, light ? lit : solid, color, x, y, z, w, h, d, light || 1, ry, rz, rx)
  }
  cyl(color: number, x: number, y: number, z: number, w: number, h: number, d = w, light = 0, rz = 0, ry = 0) {
    return this.add(round, light ? lit : solid, color, x, y, z, w, h, d, light || 1, ry, rz)
  }
  sphere(color: number, x: number, y: number, z: number, w: number, h: number, d = w, light = 0, rz = 0, ry = 0) {
    return this.add(globe, light ? lit : solid, color, x, y, z, w, h, d, light || 1, ry, rz)
  }
  cone(color: number, x: number, y: number, z: number, w: number, h: number, d = w, light = 0, ry = 0, rz = 0) {
    return this.add(cone, light ? lit : solid, color, x, y, z, w, h, d, light || 1, ry, rz)
  }
  update(transform = this.base, brightness = 1) {
    for (const p of this.parts) {
      const mesh = p.batch.mesh!
      if (this.brightness !== brightness) {
        mesh.setColorAt(p.index, faded.copy(p.color).multiplyScalar(brightness))
        mesh.instanceColor!.needsUpdate = true
      }
      if (this.broken && mesh.material.transparent) mesh.setMatrixAt(p.index, hideLight)
      else mesh.setMatrixAt(p.index, temp.multiplyMatrices(transform, p.matrix))
      mesh.instanceMatrix.needsUpdate = true
    }
    this.brightness = brightness
  }
}
const faded = new T.Color()
const temp = new T.Matrix4(),
  hideLight = new T.Matrix4().makeScale(0, 0, 0)
export const decor = new Block()
export function bakeCity() {
  for (const [geo, map] of batches)
    for (const [mat, batch] of map) {
      const mesh = new T.InstancedMesh(geo, mat, batch.pieces.length)
      mesh.castShadow = mesh.receiveShadow = mat === solid
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      for (const p of batch.pieces) mesh.setColorAt(p.index, p.color)
      scene.add(mesh)
      batch.mesh = mesh
    }
  decor.update()
  for (const block of blocks) block.update()
}
