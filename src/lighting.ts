import * as T from 'three'
import { scene } from './render'
import { tapir } from './tapir'
import { blocks, Block, pi, rand } from './blocks'

function texture(draw: (c: CanvasRenderingContext2D) => void, size = 128) {
  const can = document.createElement('canvas')
  can.width = can.height = size
  const c = can.getContext('2d')!
  c.translate(size / 2, size / 2)
  c.scale(size / 128, size / 128)
  draw(c)
  const t = new T.CanvasTexture(can)
  t.colorSpace = T.SRGBColorSpace
  return t
}
export const soft = texture((c) => {
  const a = c.createRadialGradient(0, 0, 1, 0, 0, 64)
  a.addColorStop(0, '#fff')
  a.addColorStop(0.23, '#ffffff92')
  a.addColorStop(0.5, '#ffffff35')
  a.addColorStop(0.76, '#ffffff0c')
  a.addColorStop(1, '#ffffff00')
  c.fillStyle = a
  c.fillRect(-64, -64, 128, 128)
})
const shadow = texture((c) => {
  const a = c.createRadialGradient(0, 0, 1, 0, 0, 64)
  a.addColorStop(0, '#fff')
  a.addColorStop(0.43, '#ffffffdc')
  a.addColorStop(1, '#ffffff00')
  c.fillStyle = a
  c.fillRect(-64, -64, 128, 128)
})
export const flat = new T.PlaneGeometry()
const lighting = new T.MeshBasicMaterial({
  map: soft,
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
})
const occlusion = new T.MeshBasicMaterial({ map: shadow, transparent: true, opacity: 0.79, depthWrite: false })
export function pool(
  b: Block,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  color: number,
  brightness: number,
  face = false,
) {
  b.add(flat, lighting, color, x, y, z, w, d, 1, brightness, 0, 0, face ? 0 : -pi / 2)
}
export function addLights() {
  for (const b of blocks) {
    const { x, y, z } = b.original
    if (y < 0.5 || (b.kind === 'shop' && y === 1.3) || (b.kind === 'tree' && y > 1 && y < 2)) {
      b.add(flat, occlusion, 0x08051b, 0, -y + 0.024, 0, b.size.x * 1.87, b.size.z * 1.62, 1, 1, 0, 0, -pi / 2)
    }
    if (b.kind === 'car' && y < 0.5) {
      for (const s of [-1, 1]) {
        pool(b, 0.36 * s, 0.13, 1.103, 0.78, 0.78, 0xffd283, 2, true)
        pool(b, 0.36 * s, 0.13, -1.101, 0.86, 0.86, 0xff201c, 2, true)
      }
      pool(b, 0, -0.29, 1.71, 2.48, 4.84, 0xffbd68, 0.68)
      pool(b, 0, -0.29, -1.32, 2, 3, 0xff0a2a, 0.46)
    }
    if (b.kind === 'shop' && y === 1.3) pool(b, 0, -1.262, 2.4, 6, 7, 0xff6231, 0.46)
    if (b.kind === 'sign' && Math.abs(x) > 8 && y > 6) {
      for (const s of [-1, 1]) pool(b, s * 3.68, 1.98, 0.29, 4, 4, x < 0 ? 0xff0741 : 0x198cff, 0.56, true)
    }
    if (b.kind === 'tree' && y === 1.65)
      pool(b, -Math.sign(x) * 0.83, 1.54, 0.23, 1.68, 1.68, 0xffac32, 1.25, true)
    if (b.kind === 'stall' && y === 0.84) pool(b, 0, -0.797, 1.24, 3, 5, 0xff9129, 0.68)
    if (b.kind === 'tower' && z < -20 && y > 11) pool(b, 0, 0.61, 1.49, 6, 6, 0x67a5ff, 0.4, true)
  }
  function decal(map: T.Texture, w: number, d: number, y: number, color: number, opacity: number, glow = false) {
    const m = new T.Mesh(
      flat,
      new T.MeshBasicMaterial({
        map,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: glow ? T.AdditiveBlending : T.NormalBlending,
      }),
    )
    m.scale.set(w, d, 1)
    m.position.y = y
    m.rotation.x = -pi / 2
    tapir.add(m)
    return m
  }
  decal(shadow, 8.8, 6.58, 0.035, 0x03031a, 0.86)
  for (const s of [-1, 1]) {
    const foot = decal(shadow, 3.59, 3.78, 0.04, 0x030113, 1)
    foot.position.x = s * 1.1
    foot.position.z = s * 0.46 + 0.32
  }
  const ring = texture((c) => {
    c.strokeStyle = '#41efff'
    c.lineWidth = 0.53
    c.shadowColor = '#06d9ff'
    c.shadowBlur = 18
    c.beginPath()
    c.arc(0, 0, 53, 0, pi * 2)
    c.stroke()
    for (let i = 0; i < 8; i++) {
      c.rotate(pi / 4)
      c.lineWidth = 1.86
      c.beginPath()
      c.arc(0, 0, 57, 0, 0.46)
      c.stroke()
      c.lineWidth = 1.1
      for (let j = 0; j < 3; j++) {
        c.beginPath()
        c.arc(0, 0, 57, 0.52 + j * 0.06, 0.56 + j * 0.06)
        c.stroke()
      }
    }
  }, 768)
  const r = decal(ring, 7.6, 7.6, 0.053, 0x52faff, 0.93, true)
  r.material.color.multiplyScalar(2.4)
  decal(soft, 8.4, 8.4, 0.05, 0x1c92ff, 0.26, true)
}
const dust = new T.BufferGeometry()
const coords = Float32Array.from({ length: 420 }, () => rand() * 40 - 20)
dust.setAttribute('position', new T.BufferAttribute(coords, 3))
const lights = new T.Points(
  dust,
  new T.PointsMaterial({
    color: new T.Color(3, 1.05, 0.42),
    map: soft,
    size: 0.135,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
)
scene.add(lights)
export function motes(t: number) {
  lights.position.set(tapir.position.x, Math.sin(t * 0.4) * 2, tapir.position.z)
  lights.rotation.y = t * 0.027
}
