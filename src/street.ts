import { pool } from './lighting'
import * as T from 'three'
import { Block, decor, pick, rand, pi, ink, steel } from './blocks'
import { scene } from './render'

export const yellow = 0xffb523,
  red = 0xff1943,
  cyan = 0x26edff,
  pink = 0xff2085,
  cream = 0xffdea5

// Road markings in world coordinates. Streaks of reflected neon collect in the asphalt.
export function streets() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 3072
  const c = canvas.getContext('2d')!
  c.translate(1536, 1536)
  c.scale(40, 40)
  c.fillStyle = '#25253f'
  c.fillRect(-40, -40, 80, 80)
  function pool(x: number, z: number, w: number, h: number, color: string, strength: number) {
    c.save()
    c.translate(x, z)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    c.globalCompositeOperation = 'lighter'
    c.fillStyle = g
    c.globalAlpha = strength
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  for (let i = 0; i < 66; i++) {
    const x = (i % 2 === 0 ? 1 : -1) * (3 + rand() * 19)
    const z = -14 + rand() * 21
    pool(
      x,
      z,
      0.6 + rand() * 3,
      2 + rand() * 13,
      pick(['#ffc255', '#f92964', '#008dec', '#c731e6']),
      0.08 + rand() * 0.12,
    )
  }
  for (let j = 0; j < 4; j++) {
    c.save()
    c.rotate(pi * 0.5 * j)
    const width = j % 2 ? 5 : 6.55
    const start = j % 2 ? 7.2 : 5.85
    for (const s of [-1, 1]) {
      c.fillStyle = '#d5ab4c'
      c.fillRect(width * s, start + 0.26, 0.066, 35)
      c.fillRect(0.09 * s, start + 2, 0.052, 36)
      c.fillStyle = '#c2c5e1'
      for (let i = 0; i < 11; i++) c.fillRect(s * width * 0.5, start + 2 + i * 3, 0.093, 1.38)
    }
    for (let x = -width + 0.25; x < width - 0.2; x += 0.66) c.fillRect(x, start, 0.39, 1.37)
    c.fillRect(-width, start + 1.71, width, 0.13)
    for (let i = 0; i < 2; i++) {
      c.save()
      c.translate(-width * (0.26 + 0.49 * i), start + 4.2)
      c.fillRect(-0.105, -0.2, 0.21, 1.2)
      c.beginPath()
      c.moveTo(-0.5, 0)
      c.lineTo(0, -0.84)
      c.lineTo(0.5, 0)
      c.closePath()
      c.fill()
      c.restore()
    }
    c.restore()
  }
  c.save()
  c.strokeStyle = '#d59030'
  c.lineWidth = 0.114
  c.beginPath()
  c.rect(-6.46, -5.18, 12.92, 10.36)
  c.stroke()
  c.clip()
  for (let s = -1; s <= 1; s += 2) {
    for (let x = -16; x <= 16; x += 3.2) {
      c.beginPath()
      c.moveTo(x - 6, -6 * s)
      c.lineTo(x + 6, 6 * s)
      c.stroke()
    }
  }
  c.restore()
  pool(0, 0, 6, 5, '#2ca3ce', 0.27)
  for (const x of [-11, -8.2, -6.9, -5.8, 5, 6.7, 7.3, 8, 10.5]) {
    const color = x < 0 ? pick(['#ff0b46', '#fe4715']) : pick(['#e81453', '#10dcfc'])
    pool(x, 0, 1.25, 10, color, 0.43)
    for (let j = 0; j < 180; j++) {
      c.fillStyle = color
      c.globalAlpha = rand() * 0.38
      c.fillRect(x + (rand() - 0.5) * 1.76, rand() * 14 - 6, rand() * 0.6, 0.025 + rand() * 0.05)
    }
    c.globalAlpha = 1
  }
  const img = c.getImageData(0, 0, 3072, 3072)
  for (let i = 0; i < img.data.length; i += 4) {
    const value = (rand() - 0.5) * 20
    img.data[i] += value
    img.data[i + 1] += value
    img.data[i + 2] += value
  }
  c.putImageData(img, 0, 0)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  const road = new T.Mesh(
    new T.PlaneGeometry(76.8, 76.8),
    new T.MeshLambertMaterial({ map: tex, color: 0xdcd9ff }),
  )
  road.rotation.x = -pi / 2
  road.receiveShadow = true
  scene.add(road)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const z = t === -1 ? -21.86 : 22.15
      decor.box(0x5a506b, s * 22.55, 0.08, z, 30.6, 0.16, 31.5)
      for (let x = 0; x < 30; x++)
        decor.box(x % 2 ? 0xffd051 : ink, s * (7.78 + x), 0.1, z - t * 15.75, 1, 0.2, 0.24)
      for (let i = 0; i < 31; i++)
        decor.box(i % 2 ? ink : 0xffe479, s * 7.25, 0.1, z + t * (i - 15), 0.24, 0.2, 1)
    }
  }
}
export function car(x: number, z: number, angle: number, col: number) {
  const base = new Block(x, 0.34, z, angle).rigid(0.98, 0.62, 2.05, 'car')
  base.box(col, 0, 0.04, 0, 1.05, 0.37, 2.09)
  base.box(ink, 0, -0.095, 0, 1.06, 0.105, 2.12)
  base.box(0x707491, 0, -0.045, 1.06, 0.42, 0.075, 0.03)
  base.box(0x181732, 0, 0.095, 1.05, 0.42, 0.125, 0.03)
  base.box(0xf4f5ff, 0, 0.018, -1.056, 0.286, 0.107, 0.018)
  for (const s of [-1, 1]) {
    base.box(0xfff1b1, 0.36 * s, 0.114, 1.058, 0.24, 0.128, 0.035, 4.7)
    base.box(red, 0.37 * s, 0.115, -1.055, 0.25, 0.157, 0.035, 4)
    for (const t of [-1, 1]) {
      base.cyl(0x0b0a19, s * 0.487, -0.109, t * 0.694, 0.433, 0.16, 0.433, 0, pi / 2)
      base.cyl(0xb5bedc, s * 0.579, -0.109, t * 0.694, 0.23, 0.03, 0.23, 0, pi / 2)
      base.cyl(ink, s * 0.598, -0.109, t * 0.694, 0.135, 0.025, 0.135, 0, pi / 2)
    }
  }
  const top = new Block(x, 0.725, z, angle).rigid(0.93, 0.34, 1.32, 'car', base)
  top.box(0x0e203e, 0, 0, -0.11, 0.96, 0.39, 1.28)
  top.box(0x305279, 0, 0, 0.547, 0.915, 0.43, 0.24, 0, 0, 0, -0.52)
  top.box(col, 0, 0.205, -0.122, 0.98, 0.085, 1.26)
  for (const s of [-1, 1]) {
    top.box(col, s * 0.48, 0, -0.703, 0.06, 0.36, 0.105)
    top.box(ink, s * 0.48, 0, -0.1, 0.052, 0.38, 0.07)
    top.box(col, s * 0.53, -0.11, 0.457, 0.153, 0.1, 0.088)
  }
}

export function palm(x: number, z: number, h: number) {
  const b = new Block(x, h / 2, z).rigid(0.55, h, 0.55, 'tree')
  b.cyl(0x282139, 0, 0.03, 0, 0.26, h)
  b.cyl(0x8b6371, 0, -h / 2 + 0.39, 0, 0.48, 0.78)
  b.cyl(0x34f7c8, 0, -h / 2 + 0.78, 0, 0.49, 0.09, 0.49, 1.6)
  const crown = new Block(x, h + 0.23, z).rigid(1.95, 0.6, 1.95, 'tree', b)
  for (let i = 0; i < 12; i++) {
    const a = (pi * i) / 6 + rand() * 0.34,
      length = 0.71 + rand() * 0.53
    const tilt = rand() * 0.84 + 0.21,
      color = pick([0x06605c, 0x168460, 0x109077, 0x177d65])
    const dx = Math.cos(a),
      dz = -Math.sin(a)
    crown.sphere(color, dx * 0.55, tilt * 0.5, dz * 0.55, 1.53, 0.235, 0.55, 0, tilt, a)
    crown.cone(
      color,
      dx * (0.86 + length * 0.42),
      tilt * 0.83 - 0.35,
      dz * (0.86 + length * 0.42),
      0.42,
      length + 0.49,
      0.68,
      0,
      a,
      -2.2,
    )
  }
}
export function lamp(x: number, z: number, s: number, traffic = false) {
  const b = new Block(x, 1.65, z).rigid(0.38, 3.3, 0.38, 'tree')
  b.cyl(ink, 0, 0, 0, 0.124, 3.3)
  b.cyl(steel, 0, -1.1, 0, 0.26, 0.91)
  b.box(ink, s * 0.44, 1.65, 0, 1, 0.11, 0.145)
  b.box(cream, s * 0.83, 1.57, 0, 0.56, 0.094, 0.249, 4)
  if (traffic) {
    b.box(ink, s * 0.255, 0.73, 0, 0.46, 1.22, 0.34)
    for (let i = 0; i < 3; i++) {
      b.sphere(
        [red, yellow, 0x16ffaf][i],
        s * 0.255,
        1.09 - 0.36 * i,
        0.172,
        0.25,
        0.25,
        0.13,
        i === 0 ? 4 : 0.24,
      )
    }
  }
  return b
}

export function lanterns(x: number, z: number, x2: number, z2: number, h: number, n: number) {
  const center = new Block((x + x2) * 0.5, h, (z + z2) * 0.5).rigid(
    Math.max(0.5, Math.abs(x2 - x)),
    0.42,
    Math.max(0.5, Math.abs(z2 - z)),
    'stall',
  )
  const a = Math.atan2(z - z2, x2 - x)
  const len = Math.hypot(x2 - x, z2 - z) / n
  let prev = 0
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      dy = -Math.sin(t * pi) * 0.86
    const dx = (x2 - x) * (t - 0.5),
      dz = (z2 - z) * (t - 0.5)
    center.box(
      0x150f26,
      dx - (x2 - x) / n / 2,
      (prev + dy) * 0.5,
      dz - (z2 - z) / n / 2,
      len + 0.08,
      0.047,
      0.047,
      0,
      a,
      Math.atan2(dy - prev, len),
    )
    prev = dy
    center.sphere(0xff2d14, dx, dy - 0.29, dz, 0.35, 0.46, 0.35, 2.6)
    pool(center, dx, dy - 0.29, dz + 0.26, 1.5, 1.5, 0xff4313, 1.25, true)
    center.cyl(yellow, dx, dy - 0.29, dz, 0.23, 0.52, 0.23, 1.5)
    center.cyl(red, dx, dy - 0.6, dz, 0.046, 0.16, 0.046, 1.45)
  }
  return center
}
