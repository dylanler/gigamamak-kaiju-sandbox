import { addLights } from './lighting'
import { Block, decor, bakeCity, pi, pick, rand, ink, steel } from './blocks'
import { loadAds, sign } from './ads'
import { streets, red, pink, cyan, yellow, cream, palm, lamp, car, lanterns } from './street'

const facades = [0x202241, 0x212440, 0x1b284b, 0x30294c, 0x42375a, 0x343353]
const neon = [0xff1661, 0xff32b6, 0xffaf30, 0x38dcff, 0x5bfdda, 0xa55aff]
const lit = [0xffb763, 0xffefa3, 0xff84ae, 0x60c8ff, 0x70fffd, 0xe292ff]
const names = [
  'KOPI O',
  'NASI LEMAK',
  'SATE KL',
  'KEDAI KOPI',
  'MAMAK 24',
  'KARAOKE',
  'ABC AIS',
  'RESTORAN',
  'PASAR MALAM',
  'ROTI CANAI',
  'SATAY',
  'MINI MART',
]
const darkglass = 0x14203a
function tower(
  x: number,
  z: number,
  w: number,
  d: number,
  n: number,
  accent: number = pick(neon),
  poster?: string,
) {
  const color = pick(facades),
    lamps = pick(lit)
  const wide = w > 5
  const style = Math.floor(rand() * 3)
  const units = wide ? 2 : 1
  const layers: Block[][] = []
  const width = w / units
  for (let j = 0; j < n; j++) {
    const level: Block[] = []
    for (let i = 0; i < units; i++) {
      const b = new Block(x + (i - (units - 1) / 2) * width, 1.2 + j * 2.4, z).rigid(
        width,
        2.4,
        d,
        'tower',
        layers[j - 1]?.[i],
      )
      level.push(b)
      b.box(color, 0, 0, 0, width - 0.008, 2.39, d)
      b.box(ink, 0, -1.08, 0, width, 0.172, d + 0.08)
      const f = d / 2 + 0.03
      const nc = 3
      for (let r = 0; r <= 1; r++) {
        const my = 0.57 - r * 1.065
        for (let m = 0; m < nc; m++) {
          const mx = ((m - 1) * width) / nc
          const on = rand() < 0.47
          b.box(
            on ? (rand() < 0.68 ? lamps : pick(lit)) : darkglass,
            mx,
            my,
            f,
            (width / nc) * (style === 2 ? 0.67 : 0.84),
            style === 1 ? 0.48 : 0.7,
            0.048,
            on ? rand() * 0.89 + 0.2 : 0.72,
          )
          if (z > 0) b.box(on ? lamps : darkglass, mx, my, -f, (width / nc) * 0.8, 0.7, 0.052, on ? 1.2 : 0.5)
        }
        for (let s = -1; s <= 1; s += 2) {
          if ((s < 0 && i === 1) || (s > 0 && i === 0 && wide)) continue
          for (let m = -1; m <= 1; m++) {
            const on = rand() < 0.49
            b.box(
              on ? lamps : darkglass,
              s * (width / 2 + 0.02),
              my,
              (m * d) / 3,
              0.06,
              0.67,
              d * 0.24,
              on ? 0.55 + rand() * 0.96 : 0.61,
            )
          }
        }
      }
      if (j === n - 1 || (style === 1 && j % 3 === 0) || j === 0) {
        b.box(accent, 0, 0.99, f, width, 0.091, 0.12, 2.62)
        b.box(accent, (i || (!wide && x < 0) ? 1 : -1) * (width / 2 + 0.071), 0.99, 0, 0.112, 0.091, d, 2.4)
      }
      if (style === 0) {
        for (const s of [-1, 1]) b.box(steel, s * (width / 2 - 0.088), 0, f, 0.17, 2.4, 0.2)
        if (i === 0) b.box(accent, -width / 2 + 0.12, 0, f + 0.14, 0.071, 2.4, 0.105, 2.27)
      }
      if (j === n - 1) {
        b.box(steel, 0, 1.22, 0, width + 0.09, 0.19, d + 0.11)
        b.box(ink, 0.2, 1.6, -0.15, width * 0.54, 0.66, d * 0.53)
        for (let k = 0; k < 3; k++) b.box(steel, 0.2, 1.45 + k * 0.15, d * 0.24, width * 0.48, 0.07, 0.13)
        if (rand() > 0.4) {
          b.cyl(steel, -0.6, 2.17, 0.49, 0.09, 2.12)
          b.sphere(red, -0.6, 3.24, 0.49, 0.14, 0.19, 0.14, 4)
        }
      }
    }
    layers.push(level)
  }
  if (poster) {
    const y = 7.22
    const a = x < 0 ? 0.34 : -0.34
    const front = z + d * 0.5 + 1.63
    const b = new Block(x, y, front, a).rigid(w * 0.96, w * 0.54, 0.31, 'sign', layers[3][0])
    layers[3][1].children.push(b)
    b.box(ink, 0, 0, 0, w, w * 0.56, 0.28)
    sign(b, poster, 0, 0, 0, 0.16, w * 0.968, w * 0.53, 0, 1.46)
    for (const s of [-1, 1]) {
      b.box(accent, 0, s * w * 0.28, 0.12, w + 0.1, 0.101, 0.16, 3)
      b.box(accent, s * w * 0.5, 0, 0.12, 0.103, w * 0.56, 0.16, 3)
      b.box(steel, s * w * 0.37, 0, -0.52, 0.12, w * 0.7, 0.31)
    }
  }
  return layers
}
function shop(x: number, z: number, w: number, id: number, name: string, up: number = 1, angle = 0) {
  const shade = [0xf33c57, 0x22a3a9, 0xffae21, 0xff3266, 0xf23e1e, 0x3536a4, 0x11debb, 0x8131ae][id]
  const wall = pick([0xb14a5d, 0xc98c5f, 0xb2aec3, 0x4b928e, 0x9284af, 0xc15845])
  const base = new Block(x, 1.3, z, angle).rigid(w, 2.6, 3.6, 'shop')
  base.box(ink, 0, 0, 0, w, 2.6, 3.56)
  base.box(0xffa254, 0, -0.24, 1.805, w * 0.91, 1.6, 0.041, 1.46)
  for (let i = -2; i <= 2; i++) {
    base.box(steel, i * w * 0.21, -0.24, 1.85, 0.071, 1.63, 0.092)
    base.box(0xd9ab78, i * w * 0.183, -0.7, 1.88, w * 0.148, 0.64, 0.11)
  }
  for (const s of [-1, 1]) {
    base.box(wall, s * (w * 0.5 - 0.11), -0.21, 1.9, 0.21, 2.1, 0.31)
    base.box(cream, s * (w * 0.5 - 0.12), -0.11, 2.067, 0.061, 1.57, 0.041, 2.1)
    base.box(0x352338, s * w * 0.5, 0.42, 0, 0.08, 0.12, 3.6)
    base.box(0xff9471, s * w * 0.5, -0.17, 0.15, 0.09, 0.58, 2.6, 1.1)
  }
  for (let i = 0; i < 11; i++) {
    const dx = ((i - 5) * w) / 11
    const c = i % 2 ? 0xffe0cd : shade
    base.box(c, dx, 0.43, 2.168, w / 11, 0.128, 0.97, 0, 0, 0, 0.36)
    base.box(c, dx, 0.165, 2.57, w / 11, 0.244, 0.087)
  }
  const board = new Block(x + Math.sin(angle) * 1.98, 2.45, z + Math.cos(angle) * 1.98, angle).rigid(
    w - 0.06,
    0.88,
    0.175,
    'sign',
    base,
  )
  sign(board, name, id, 0, 0, 0, w - 0.12, 0.834, 0, 1.91)
  let last = base
  for (let j = 0; j < up; j++) {
    const b = new Block(x, 3.54 + j * 1.88, z, angle).rigid(w, 1.88, 3.6, 'shop', last)
    b.box(wall, 0, 0, 0, w - 0.01, 1.87, 3.6)
    for (let k = -1; k <= 1; k++) {
      b.box(ink, k * w * 0.296, 0.02, 1.826, w * 0.246, 1.14, 0.147)
      b.box(
        pick([0x322858, 0xffb15d, 0xff7482, 0xffb969]),
        k * w * 0.296,
        0.02,
        1.905,
        w * 0.2,
        1,
        0.06,
        0.8 + rand(),
      )
      b.box(ink, k * w * 0.296, 0.02, 1.947, 0.05, 1.1, 0.07)
      b.box(ink, k * w * 0.296, 0.13, 1.947, w * 0.23, 0.05, 0.07)
      b.box(ink, w / 2, 0, k, 0.06, 1, 0.81)
      b.box(ink, -w / 2, 0, k, 0.06, 1, 0.81)
    }
    b.box(cream, 0, 0.86, 0, w + 0.08, 0.18, 3.93)
    b.box(shade, 0, 0.81, 2.02, w, 0.087, 0.09, 2.3)
    b.box(ink, 0, 0.69, 1.89, w, 0.145, 0.18)
    if (j === up - 1) {
      b.box(steel, 0, 0.99, 0, w, 0.1, 3.71)
      b.box(0x776681, -0.35, 1.23, 0, w * 0.44, 0.54, 1.2)
      b.cyl(ink, -0.35, 1.54, 0, 0.7, 0.09)
      for (const k of [-1, 1]) b.box(wall, 0, 1.2, k * 1.78, w, 0.45, 0.12)
    }
    last = b
  }
}
function stall(x: number, z: number, id: number, angle: number) {
  const shade = [red, yellow, cyan, 0xff4e12, 0x7a2cee][id]
  const b = new Block(x, 0.84, z, angle).rigid(2.14, 1.68, 1.42, 'stall')
  b.box(shade, 0, -0.41, 0, 2, 0.8, 1.31)
  b.box(0xffca74, 0, 0.01, 0, 2.18, 0.13, 1.52)
  for (const s of [-1, 1]) {
    b.box(steel, s * 0.918, 0.33, 0.56, 0.093, 1.4, 0.09)
    b.box(steel, s * 0.918, 0.33, -0.56, 0.093, 1.4, 0.09)
    b.box(cream, 0, 0.76, s * 0.64, 1.8, 0.073, 0.074, 2.8)
  }
  for (let i = 0; i < 4; i++) b.cyl(i % 2 ? 0xefb02b : steel, i * 0.437 - 0.675, 0.163, 0.27, 0.343, 0.26)
  const roof = new Block(x, 2, z, angle).rigid(2.4, 0.6, 1.84, 'stall', b)
  for (let i = 0; i < 6; i++) {
    for (const s of [-1, 1])
      roof.box(
        i % 2 === 0 ? shade : 0xffeddb,
        i * 0.412 - 1.03,
        0.06,
        s * 0.49,
        0.412,
        0.12,
        1.31,
        0,
        0,
        0,
        s * 0.5,
      )
  }
  sign(roof, ['SATE', 'MEE', 'ABC', 'KOPI', 'ROTI'][id], id, 0, -0.204, 1.056, 1.74, 0.46)
}

function transit() {
  for (let j = -6; j <= 6; j++) {
    const x = j * 4,
      z = -10.82
    const support = new Block(x, 1.55, z).rigid(0.66, 3.1, 0.69, 'rail')
    support.box(0x797695, 0, 0, 0, 0.51, 3.1, 0.64)
    support.box(steel, 0, -1.1, 0, 0.82, 0.9, 0.91)
    support.box(0x666985, 0, 1.37, 0, 1.23, 0.37, 1.3)
    const track = new Block(x, 3.43, z).rigid(4, 0.66, 1.9, 'rail', support)
    track.box(0x6f7092, 0, -0.071, 0, 4, 0.53, 1.57)
    track.box(ink, 0, 0.174, 0, 4, 0.31, 1.91)
    track.box(cyan, 0, 0.186, 0.97, 4, 0.095, 0.105, 2.43)
    for (const s of [-1, 1]) track.box(0xf6d492, 0, 0.38, s * 0.61, 4, 0.1, 0.11)
    if (j === 0 || Math.abs(j) > 4) continue
    const train = new Block(x, 4.59, z).rigid(3.95, 1.47, 1.51, 'rail', track)
    train.box(0xe1e3ec, 0, 0, 0, 3.91, 1.48, 1.52)
    train.box(0x344460, 0, 0.74, 0, 3, 0.15, 1)
    train.box(red, 0, -0.42, 0.78, 3.91, 0.26, 0.08, 1.5)
    train.box(ink, 0, 0.2, 0.78, 3.91, 0.704, 0.097)
    for (let i = -2; i <= 2; i++) {
      train.box(i === -2 ? cyan : cream, i * 0.776, 0.21, 0.836, 0.647, 0.51, 0.029, 1.13)
      train.box(steel, i * 0.776, 0.19, 0.85, 0.065, 0.55, 0.036)
    }
    if (Math.abs(j) === 1) {
      const s = -Math.sign(j)
      train.box(ink, s * 1.957, 0.24, 0, 0.1, 0.73, 1.45)
      for (const t of [-1, 1]) train.sphere(cream, s * 2.01, -0.34, t * 0.46, 0.14, 0.24, 0.26, 4)
    }
  }
}
function highrises() {
  // Beyond the playable slab, the lit skyline is a single distant backdrop.
  for (let i = 0; i < 74; i++) {
    const x = rand() * 144 - 72,
      z = -48 - rand() * 38
    const h = 2 + rand() * 8,
      w = 1.8 + rand() * 5
    const c = pick(facades)
    decor.box(c, x, h / 2 - 1.5, z, w, h + 3, 3, 0.46)
    const tint = pick(lit)
    for (let j = 1; j < h; j += 0.9) {
      const light = rand()
      if (i % 3 === 1) decor.box(tint, x, j, z + 1.52, w * 0.84, 0.17, 0.06, light * 1.7)
      else
        for (let k = -2; k <= 2; k++) {
          if (Math.sin(j * 18 + i * 15 + k * 71) > -0.34)
            decor.box(tint, x + k * w * 0.18, j, z + 1.52, w * 0.093, 0.34, 0.06, 1.25 * light + 0.48)
        }
    }
    if (rand() < 0.35) {
      decor.box(c, x, h + 0.53, z, w * 0.64, 1.06, 2, 0.73)
      decor.sphere(red, x, h + 1.23, z, 0.18, 0.21, 0.18, 4)
    }
  }
  for (const s of [-1, 1]) {
    const x = -16.83 + s * 2.31,
      z = -34
    let prev: Block | undefined
    for (let i = 0; i < 7; i++) {
      const w = [3.6, 3.6, 3.4, 3.15, 2.76, 2.3, 1.48][i]
      const b: Block = new Block(x, i * 1.8 + 0.9, z).rigid(w, 1.8, w, 'tower', prev)
      b.cyl(0x263a6c, 0, 0, 0, w, 2)
      for (let j = 0; j < 5; j++) b.cyl(0xabdbff, 0, -0.82 + j * 0.4, 0, w + 0.11, 0.112, w + 0.11, 1.73)
      for (let k = 0; k < 8; k++) {
        const a = (k * pi) / 4
        b.box(0xeaf9ff, w * 0.47 * Math.sin(a), 0, w * 0.47 * Math.cos(a), 0.128, 2, 0.123, 1.74)
      }
      if (i === 6) {
        b.cyl(0xdaf8ff, 0, 1.35, 0, 0.96, 0.74, 0.96, 1.45)
        b.cone(0x9ffaff, 0, 2, 0, 0.82, 1.1, 0.82, 2.25)
        b.cyl(0xdffeff, 0, 2.62, 0, 0.104, 1.24, 0.104, 2.83)
        b.sphere(red, 0, 3.24, 0, 0.17, 0.18, 0.17, 4)
      }
      if (i === 3 && s === 1) b.box(0xc5ebff, -2.33, 0.5, 0, 2.48, 0.35, 0.52, 1.51)
      prev = b
    }
  }
  const kl = new Block(14.6, 5.25, -32).rigid(1.3, 10.5, 1.3, 'tower')
  kl.cyl(0xe4d6fa, 0, 0, 0, 0.63, 10.5)
  const top = new Block(14.6, 11.73, -32).rigid(2.84, 2.46, 2.84, 'tower', kl)
  top.cyl(0xa880ff, 0, -0.32, 0, 2.46, 1.68, 2.46, 1.2)
  for (let i = 0; i < 4; i++) top.cyl(i === 3 ? cream : pink, 0, i * 0.4 - 0.7, 0, 3.19, 0.195, 3.19, 2.7)
  top.cyl(0xffe7c3, 0, 0.83, 0, 1.49, 0.71, 1.49, 2)
  top.cyl(pink, 0, 2.72, 0, 0.13, 3.5, 0.13, 2)
  top.sphere(red, 0, 4.48, 0, 0.2, 0.22, 0.2, 4)
}

export async function city() {
  await loadAds()
  streets()
  // Tabletop plinth and an illuminated play boundary.
  decor.box(0x171228, 0, -1.42, 0, 76.82, 2.82, 76.82)
  decor.box(0x131531, 0, -3.24, 0, 282, 0.48, 276, 0.78)
  for (let j = -20; j <= 20; j++) {
    decor.box(0x34245e, j * 6, -2.99, 0, 0.05, 0.02, 242, 0.75)
    decor.box(0x34245e, 0, -2.99, j * 6, 242, 0.02, 0.05, 0.75)
  }
  for (const s of [-1, 1]) {
    decor.box(cyan, s * 30, 0.24, -4, 0.112, 0.08, 62, 1.64)
    decor.box(cyan, 0, 0.24, -4 + s * 31, 60, 0.08, 0.11, 1.64)
  }
  highrises()
  transit()
  for (const s of [-1, 1]) {
    const supports: Block[] = []
    for (let i = 0; i < 5; i++) {
      const x = s * (3.15 + i * 5.96)
      const rear = tower(x, -26, 5.76, 5, i === 0 ? 2 : i <= 2 ? 3 : 4 + Math.floor(rand() * 4))
      const front = tower(x, -18, 5.72, 5.7, i === 0 ? 2 : i <= 2 ? 3 : 4 + Math.floor(rand() * 2))
      if (i === 1) {
        const side = s === 1 ? 0 : 1
        supports.push(front[2][side], front[2][side], rear[2][side])
      }
      shop(x, -13.55, 5.72, i % 7, pick(names), i === 0 ? 0 : 1)
    }
    tower(s * 11.23, -7.96, 7.76, 4.51, 4, s === 1 ? cyan : pink, s === 1 ? 'teh' : 'durian')
    const sideTower = tower(s * 19, -7.96, 6.25, 4.43, 7)
    tower(s * 25, -7.96, 5.58, 4.43, 5)
    for (let i = 0; i < 5; i++) {
      const x = s * (9.38 + i * 4.27)
      shop(
        x,
        -3.89,
        4.18,
        i === 0 ? (s === 1 ? 1 : 4) : (i + 1) % 7,
        i === 0 ? (s === 1 ? 'MAMAK 24' : 'JALAN ALOR') : pick(names),
      )
      shop(x, 9.21, 4.2, i === 0 ? 4 : i + 1, pick(names), 0, pi)
    }
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 4; i++) {
        const x = s * (9.7 + i * 5.51),
          z = 13.3 + j * 5.35
        tower(x, z, 5.31, 5, 1 + (i > 1 ? 1 : 0) + Math.floor(rand() * 2))
      }
    }
    for (let j = 0; j < 4; j++) {
      stall(s * (8.81 + j * 3.06), 6.18, j + (s === 1 ? 0 : 1), s * 0.24 + pi)
      stall(s * (15 + j * 3.16), -0.68, j, -s * 0.24)
    }
    for (let i = 0; i < 4; i++) palm(s * (7.68 + i * 5.62), i === 0 ? -2.02 : -1.02, 2.88 + rand() * 2.32)
    palm(s * 10.12, 5.55, 4.72)
    const traffic = lamp(s * 6.88, -1.71, -s, true)
    const streetlight = lamp(s * 7.06, 5.63, -s, false)
    streetlight.children.push(lanterns(s * 7.07, 5.6, s * 16.4, 5.58, 3.33, 12))
    traffic.children.push(lanterns(s * 7.34, -1.13, s * 16.1, -1.15, 2.86, 12))
    for (let k = 0; k < 3; k++) {
      const x = s * (6.37 + rand() * 0.41),
        z = -14 - k * 5.65
      const b = new Block(x, 6 + k * 0.84, z, -0.56 * s).rigid(1.15, 5.3, 0.33, 'sign', supports[k])
      for (const h of [-1.87, 1.87]) b.box(ink, 0, h, -0.77, 0.1, 0.12, 1.53)
      sign(
        b,
        k === 0 ? (s > 0 ? 'KOPI' : 'HOTEL') : k === 1 ? (s === 1 ? 'MART' : 'SATE') : s === 1 ? 'BUKIT' : 'KLCC',
        k === 0 ? (s > 0 ? 3 : 1) : s < 0 ? 3 + k : 8 - k,
        0,
        0,
        0,
        1.15,
        5.3,
        0,
        2.66,
      )
    }
    const b = new Block(s * 15.74, 6, -4.85, -s * 0.75).rigid(1.43, 6.8, 0.4, 'sign', sideTower[2][s > 0 ? 0 : 1])
    sign(b, s === 1 ? 'HOTEL' : 'MAMAK', s === 1 ? 3 : 1, 0, 0, 0, 1.49, 6.62, 0, 3)
  }
  const colors = [0xfdc02b, 0xe83042, 0xd4e4fd, 0x3fe6db, 0x394be6, 0xff8222]
  for (let i = 0; i < 9; i++) {
    car(-12.5 - i * 1.65, 1.59 * (i % 3) + 0.32, pi / 2, pick(colors))
    car(12.5 + i * 1.65, 1.59 * (i % 3) + 0.32, -pi / 2, pick(colors))
  }
  car(-7.25, 3.4, pi / 2, 0xffbc17)
  car(-10.39, 1, -pi / 2, 0x17b6ff)
  car(8.68, 1, -pi / 2, 0xff254a)
  car(6.66, 4.12, -pi / 2, 0x47e4e5)
  car(-4.95, -5.83, 0, 0xf34542)
  car(4.39, -4.22, pi, 0xfed020)
  car(4.91, 8.22, pi, 0xffffff)
  car(-3.93, 9.41, 0, 0xdd1546)
  car(-5, 14.61, 0, 0xfeca35)
  addLights()
  bakeCity()
}
