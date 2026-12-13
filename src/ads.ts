import * as T from 'three'
import { Block, ink, pi } from './blocks'
const ads = new Map<string, T.PlaneGeometry>()
const bitmaps: Record<string, HTMLImageElement> = {}
const atlas = document.createElement('canvas')
atlas.width = atlas.height = 4096
const ctx = atlas.getContext('2d')!
const texture = new T.CanvasTexture(atlas)
texture.colorSpace = T.SRGBColorSpace
texture.anisotropy = 4
const material = new T.MeshBasicMaterial({ map: texture })
let cx = 0,
  cy = 0,
  row = 0
export async function loadAds() {
  await Promise.all(
    ['durian', 'teh', 'roti'].map(async (name) => {
      const img = new Image()
      img.src = '/' + name + '.svg'
      await img.decode()
      bitmaps[name] = img
    }),
  )
  await Promise.all([
    document.fonts.load('400 90px Anton'),
    document.fonts.load('800 italic 80px "Barlow Condensed"'),
    document.fonts.load('400 90px "Russo One"'),
  ])
}
function lettering(
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  stroke: string,
  size: number,
  family = 'Anton',
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = c
  ctx.strokeStyle = stroke
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.font = family === 'italic' ? 'italic 800 100px "Barlow Condensed"' : '100px ' + family
  ctx.lineWidth = size
  ctx.lineJoin = 'round'
  ctx.scale(w / ctx.measureText(text).width, h / 84)
  if (size) ctx.strokeText(text, 0, 0)
  ctx.fillText(text, 0, 0)
  ctx.restore()
}
function feature(name: string, w: number, h: number) {
  const king = name === 'durian',
    tea = name === 'teh'
  ctx.fillStyle = king ? '#d00546' : tea ? '#036698' : '#682688'
  ctx.fillRect(0, 0, w, h)
  ctx.save()
  const mid = king ? 729 : 232
  ctx.translate(mid, 300)
  ctx.fillStyle = king ? '#fa2850' : tea ? '#00a8b1' : '#d950a2'
  for (let i = 0; i < 18; i++) {
    ctx.rotate(pi / 9)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(1250, -93)
    ctx.lineTo(1250, 86)
    ctx.fill()
  }
  ctx.restore()
  const left = king ? 262 : 747
  ctx.save()
  ctx.translate(left, 295)
  ctx.rotate(-0.09)
  ctx.shadowColor = '#390e24'
  ctx.shadowOffsetY = 14
  lettering(king ? 'MUSANG' : tea ? 'TEH' : 'ROTI', 0, -86, 436, 138, '#fff6e4', '#300c28', 12, 'italic')
  lettering(king ? 'KING' : tea ? 'TARIK' : 'CANAI', 0, 89, 474, 191, '#ffdb05', '#300c28', 11, 'italic')
  ctx.restore()
  ctx.drawImage(bitmaps[name], mid - 260, 31, 536, 536)
  if (king) {
    ctx.fillStyle = '#ffed17'
    ctx.strokeStyle = '#671b22'
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.moveTo(547, 173)
    ctx.lineTo(457, 73)
    ctx.lineTo(556, 88)
    ctx.lineTo(558, 9)
    ctx.lineTo(618, 66)
    ctx.lineTo(673, 28)
    ctx.lineTo(654, 129)
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
  }
  for (let i = 0; i < 9; i++) {
    const x = ((i * 451) % 990) + 18,
      y = ((i * 31) % 80) + (i % 2 ? 470 : 0)
    ctx.fillStyle = '#ffffc3'
    ctx.fillRect(x - 13, y, 29, 5)
    ctx.fillRect(x, y - 14, 5, 32)
  }
  ctx.lineWidth = 11
  ctx.strokeStyle = king ? '#ffb55c' : '#77ffff'
  ctx.strokeRect(6, 6, w - 12, h - 12)
}
export const signs = [
  ['#fa1860', '#fff8bf'],
  ['#162051', '#17efff'],
  ['#ffa611', '#330c37'],
  ['#170d38', '#ff2879'],
  ['#f12910', '#fff3a2'],
  ['#303270', '#ffe830'],
  ['#10c5cb', '#fffbda'],
  ['#63168a', '#ffe6fd'],
]
function artwork(text: string, id: number, vertical: boolean) {
  const key = text + id + vertical
  if (ads.has(key)) return ads.get(key)!
  const special = !!bitmaps[text]
  const w = special ? 1024 : vertical ? 160 : 512,
    h = special ? 576 : vertical ? 768 : 128
  if (cx + w > 4096) {
    cx = 0
    cy += row
    row = 0
  }
  if (cy + h > 4096) throw Error('Billboard atlas is full')
  row = Math.max(h, row)
  const geo = new T.PlaneGeometry(1, 1)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (cx + 2 + (w - 4) * uv.getX(i)) / 4096, 1 - (cy + 2 + (h - 4) * (1 - uv.getY(i))) / 4096)
  }
  ctx.save()
  ctx.translate(cx, cy)
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()
  const [bg, fg] = signs[id]
  if (special) feature(text, w, h)
  else {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = fg
    ctx.lineWidth = 5
    ctx.strokeRect(9, 9, w - 18, h - 18)
    if (vertical) {
      const step = (h - 56) / text.length
      for (let i = 0; i < text.length; i++)
        lettering(text[i], w / 2, 31 + (i + 0.51) * step, 92, step * 0.75, fg, bg, 0, 'Russo One')
    } else {
      lettering(
        text,
        w / 2,
        h * 0.55,
        Math.min(w - 64, text.length * 66),
        85,
        fg,
        bg,
        0,
        id % 2 ? 'Anton' : 'italic',
      )
    }
  }
  ctx.restore()
  cx += w
  texture.needsUpdate = true
  ads.set(key, geo)
  return geo
}
export function sign(
  b: Block,
  text: string,
  id: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  angle = 0,
  brightness = 2,
) {
  const a = artwork(text, id, w < h)
  b.box(ink, x, y, z, w + 0.12, h + 0.12, 0.16, 0, angle)
  b.add(
    a,
    material,
    0xffffff,
    x + 0.088 * Math.sin(angle),
    y,
    z + 0.088 * Math.cos(angle),
    w,
    h,
    1,
    brightness,
    angle,
  )
}
