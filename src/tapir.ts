import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { scene } from './render'

const pi = Math.PI
const black = 0x1b1e31,
  rubber = 0x0e1021,
  slate = 0x373d55,
  ivory = 0xfff9ec,
  gold = 0xffb016,
  honey = 0xa84b10
const enamel = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.23, roughness: 0.32 })
const lights = new T.MeshBasicMaterial({ vertexColors: true })
const aqua = new T.Color(0.005, 1.94, 4.1),
  ice = new T.Color(0.18, 3.4, 5.8),
  coral = new T.Color(4, 0.06, 0.26)
// Cool and warm reflections from the two sides of the arcade.
enamel.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    vec3 V=normalize(vViewPosition);
    float f=pow(1.-abs(dot(normal,V)),2.6);
    vec3 direction=reflect(-V,normal);
    float strip=smoothstep(.48,.68,direction.y)*(1.-smoothstep(.68,.8,direction.y));
    outgoingLight+=.106*strip*vec3(.75,.82,1.);
    outgoingLight+=mix(vec3(1.,.09,.32),vec3(.01,.72,1.),smoothstep(-.6,.6,normal.x))*f*1.28;
    #include <opaque_fragment>`,
  )
}

function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
type Paint = number | T.Color
function part(
  parent: T.Group,
  geo: T.BufferGeometry,
  c: Paint,
  x: number,
  y: number,
  z: number,
  rz = 0,
  ry = 0,
  rx = 0,
) {
  const mesh = new T.Mesh(geo, typeof c === 'number' ? enamel : lights)
  mesh.userData.color = c
  mesh.position.set(x, y, z)
  mesh.rotation.set(rx, ry, rz, 'YXZ')
  parent.add(mesh)
  return mesh
}
function box(
  p: T.Group,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.12,
  rz = 0,
  ry = 0,
  rx = 0,
) {
  return part(p, new RoundedBoxGeometry(w, h, d, r > 1 ? 5 : r > 0.25 ? 3 : 1, r), c, x, y, z, rz, ry, rx)
}
function oval(
  p: T.Group,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rz = 0,
  ry = 0,
  rx = 0,
) {
  const geo = new T.SphereGeometry(1, 24, 16).scale(w, h, d)
  return part(p, geo, c, x, y, z, rz, ry, rx)
}
function cyl(
  p: T.Group,
  c: Paint,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  axis: 'x' | 'y' | 'z' = 'y',
  top = r,
  segments = 24,
) {
  return part(
    p,
    new T.CylinderGeometry(top, r, h, segments),
    c,
    x,
    y,
    z,
    axis === 'x' ? pi / 2 : 0,
    0,
    axis === 'z' ? pi / 2 : 0,
  )
}
function diamond(p: T.Group, x: number, y: number, z: number, size: number, c: Paint) {
  box(p, c, x, y, z, size, size, 0.07, 0.025, pi / 4)
}
// Bake all the small details into a pair of meshes per moving joint.
function batch(g: T.Group) {
  for (const child of g.children) if (child instanceof T.Group) batch(child)
  for (const mat of [enamel, lights]) {
    const shapes: T.BufferGeometry[] = []
    for (const m of [...g.children]) {
      if (!(m instanceof T.Mesh) || m.material !== mat) continue
      m.updateMatrix()
      const geometry: T.BufferGeometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
      geometry.applyMatrix4(m.matrix)
      const color = new T.Color(m.userData.color)
      const colors = new Float32Array(geometry.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
      geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
      shapes.push(geometry)
      g.remove(m)
    }
    if (!shapes.length) continue
    const m = new T.Mesh(mergeGeometries(shapes), mat)
    m.castShadow = mat === enamel
    m.receiveShadow = mat === enamel
    g.add(m)
  }
}
export const tapir = group(scene)
const torso = group(tapir, 0, 3.6)
const head = group(torso, 0, 2.68, 0.26)
const eyes = group(head)
const arms: T.Group[] = [],
  legs: T.Group[] = []
const ears: T.Group[] = []

function createHero() {
  // Porcelain carapace, engine and woven breastplate.
  oval(torso, black, 0, -0.51, 0, 1.58, 1.67, 1.28)
  box(torso, ivory, 0, 0.1, 0, 3.78, 2.78, 2.93, 1.13)
  box(torso, slate, 0, -1.33, 0, 2.93, 0.55, 2.32, 0.28)
  box(torso, rubber, 0, -1.28, 0, 3, 0.39, 2.47, 0.17)
  box(torso, gold, 0, -1.23, 1.2, 1.06, 0.52, 0.24, 0.11)
  diamond(torso, 0, -1.23, 1.34, 0.28, black)
  diamond(torso, 0, -1.23, 1.4, 0.18, aqua)
  cyl(torso, black, 0, 1.35, 0, 1.42, 1.1)
  cyl(torso, gold, 0, 1.38, 0, 1.48, 0.18)
  cyl(torso, rubber, 0, 0.37, 1.43, 0.71, 0.25, 'z')
  cyl(torso, gold, 0, 0.37, 1.58, 0.62, 0.17, 'z', 0.57, 8)
  cyl(torso, black, 0, 0.37, 1.7, 0.47, 0.14, 'z', 0.44, 8)
  cyl(torso, aqua, 0, 0.37, 1.78, 0.35, 0.06, 'z', 0.34, 8)
  diamond(torso, 0, 0.37, 1.84, 0.34, ice)

  // Rear cooling pack. Recessed vents and a gold lattice remain visible
  // when the player turns to charge into the skyline.
  box(torso, rubber, 0, 0, -1.45, 2.17, 1.94, 0.68, 0.3)
  box(torso, gold, 0, 0.06, -1.81, 1.88, 1.49, 0.18, 0.09)
  box(torso, slate, 0, 0.06, -1.91, 1.63, 1.28, 0.14, 0.061)
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++) box(torso, aqua, 0.57 * s, i * 0.22, -2.01, 0.26, 0.09, 0.061, 0.03)
    cyl(torso, black, s * 0.79, -0.86, -1.62, 0.32, 0.54)
    cyl(torso, aqua, s * 0.79, -1.09, -1.62, 0.33, 0.08)
  }
  box(torso, gold, 0, 0.061, -2.05, 0.73, 0.73, 0.091, 0.038, pi / 4)
  box(torso, rubber, 0, 0.061, -2.121, 0.54, 0.54, 0.054, 0.02, pi / 4)
  box(torso, aqua, 0, 0.061, -2.18, 0.33, 0.33, 0.06, 0.02, pi / 4)

  // Sculpted head and lower jaw.
  box(head, rubber, 0, -0.55, 0.34, 3.94, 2.33, 3.34, 1.09)
  box(head, black, 0, 0.02, 0, 4.68, 3.63, 3.94, 1.5)
  box(head, slate, 0, 1.53, -0.18, 2.85, 0.76, 2.75, 0.38)
  box(head, gold, 0, 1.8, 0.04, 0.28, 0.22, 2.52, 0.1)
  box(head, rubber, 0, 0, -1.951, 2.4, 0.51, 0.161, 0.08)
  for (let i = -2; i <= 2; i++)
    box(head, i % 2 ? gold : aqua, i * 0.36, 0, -2.04, 0.23, 0.24, 0.055, 0.024, -0.32)
  const crest = group(head, 0, 1.38, 1.69)
  crest.rotation.x = -0.62
  diamond(crest, 0, 0.06, 0, 0.74, gold)
  diamond(crest, 0, 0.06, 0.07, 0.48, black)
  diamond(crest, 0, 0.06, 0.16, 0.31, aqua)
  for (const s of [-1, 1]) {
    const ear = group(head, 1.65 * s, 1.38, -0.16)
    ear.rotation.z = -s * 0.45
    ears.push(ear)
    oval(ear, ivory, 0, 0.39, 0, 0.69, 1.02, 0.47)
    oval(ear, rubber, 0, 0.29, 0.15, 0.59, 0.87, 0.44)
    oval(ear, gold, 0, 0.35, 0.49, 0.37, 0.56, 0.115)
    oval(ear, slate, 0, 0.35, 0.54, 0.3, 0.45, 0.11)
    oval(ear, coral, 0, 0.34, 0.635, 0.15, 0.28, 0.035)
    cyl(head, rubber, 2.25 * s, -0.09, -0.05, 0.88, 0.32, 'x')
    cyl(head, gold, 2.42 * s, -0.09, -0.05, 0.75, 0.22, 'x', 0.75, 12)
    cyl(head, black, 2.56 * s, -0.09, -0.05, 0.58, 0.14, 'x')
    cyl(head, aqua, 2.64 * s, -0.09, -0.05, 0.43, 0.055, 'x')
    cyl(head, slate, 2.68 * s, -0.09, -0.05, 0.29, 0.07, 'x', 0.29, 8)
    const eye = group(eyes, s * 1.21, 0, 1.93)
    eye.rotation.y = s * 0.31
    oval(eye, rubber, 0, 0, 0, 0.58, 0.68, 0.125)
    oval(eye, aqua, 0, 0.025, 0.096, 0.34, 0.46, 0.107, -s * 0.17)
    oval(eye, ice, 0, 0.04, 0.15, 0.246, 0.356, 0.081, -s * 0.17)
    oval(eye, new T.Color(4, 7, 7), -0.08, 0.16, 0.204, 0.115, 0.14, 0.04)
    for (let j = 0; j < 3; j++) {
      box(
        head,
        j === 0 ? gold : coral,
        s * (1.18 + j * 0.18),
        -0.63,
        1.976 - j * 0.085,
        0.091,
        0.235,
        0.084,
        0.04,
        -0.36,
        s * 0.47,
      )
    }
    box(head, gold, s * 0.82, 1.2, 1.72, 1.14, 0.15, 0.18, 0.06, s * 0.29, s * 0.18, -0.6)
    // Gold lamellar armor around a white pauldron.
    const arm = group(torso, s * 1.99, 0.38, 0)
    arms.push(arm)
    arm.rotation.z = s * 0.31
    arm.rotation.x = -0.35
    oval(arm, black, 0, -0.47, 0, 0.78, 1.17, 0.79)
    box(arm, ivory, 0, 0.13, 0, 1.88, 1.7, 2.16, 0.67)
    box(arm, gold, 0, -0.19, 0, 1.98, 0.73, 2.26, 0.31)
    box(arm, honey, 0, -0.24, 0, 2, 0.42, 2.285, 0.2)
    for (let i = -2; i <= 2; i++) {
      diamond(arm, i * 0.304, -0.23, 1.15, 0.19, gold)
      diamond(arm, i * 0.304, -0.23, 1.19, 0.081, i % 2 === 0 ? aqua : rubber)
      box(arm, gold, 1.01 * s, -0.23, i * 0.34, 0.065, 0.24, 0.24, 0.02, 0, 0, pi / 4)
    }
    box(arm, gold, 0, -0.52, 0, 1.88, 0.19, 2.16, 0.09)
    cyl(arm, black, 0, -1.09, 0, 0.67, 0.72)
    cyl(arm, aqua, 0, -1.15, 0, 0.69, 0.124)
    const fist = group(arm, 0, -1.34, 0.08)
    fist.rotation.x = -0.62
    box(fist, slate, 0, -0.29, 0, 1.67, 1.33, 1.71, 0.42)
    box(fist, gold, 0, 0.12, 0, 1.7, 0.42, 1.78, 0.2)
    box(fist, rubber, 0, -1, 0, 1.55, 1.14, 1.44, 0.45)
    for (let j = -1; j <= 1; j++) {
      box(fist, black, j * 0.45, -0.98, 0.51, 0.46, 0.77, 0.7, 0.19)
      box(fist, gold, j * 0.45, -0.86, 0.85, 0.28, 0.24, 0.07, 0.04)
    }
    box(fist, black, -s * 0.66, -0.76, 0.38, 0.54, 0.69, 0.81, 0.23, -s * 0.39)
    box(fist, aqua, 0, -0.34, 0.845, 0.85, 0.098, 0.052, 0.03)
    const leg = group(tapir, 1.09 * s, 1.6, s * 0.38)
    legs.push(leg)
    leg.rotation.y = s * 0.18
    cyl(leg, black, 0, 0.12, 0, 0.77, 1.27, 'y', 0.69)
    box(leg, slate, 0, -0.4, 0.02, 1.72, 1.44, 1.65, 0.42)
    box(leg, gold, 0, -0.29, 0.02, 1.78, 0.34, 1.78, 0.15)
    box(leg, aqua, 0, -0.54, 0, 1.72, 0.095, 1.7, 0.03)
    box(leg, black, 0, -0.98, 0.31, 1.93, 1.12, 2.27, 0.44)
    box(leg, rubber, 0, -1.33, 0.33, 1.96, 0.36, 2.31, 0.16)
    for (let j = -1; j <= 1; j++) {
      box(leg, ivory, j * 0.55, -1.05, 1.32 - Math.abs(j) * 0.1, 0.494, 0.55, 0.65, 0.18, 0, j * 0.17, 0.22)
    }
  }
  // Tapering, downturned tapir nose with two inset nostrils.
  const trunk = group(head, 0, -0.34, 1.68)
  oval(trunk, black, 0, -0.17, 0.26, 1, 1, 0.84)
  for (let k = 0; k < 4; k++) {
    const a = -0.11 + k * 0.31
    const seg = group(trunk, 0, -0.17 - 0.11 * k * k, 0.47 + 0.48 * k - 0.027 * k * k)
    seg.rotation.x = a
    const r = 0.87 - k * 0.093
    cyl(seg, rubber, 0, 0, 0, r, 0.66, 'z', r - 0.05)
    cyl(seg, k === 3 ? gold : 0x2a2f45, 0, 0, 0, r + 0.032, k === 3 ? 0.26 : 0.5, 'z', r - 0.02)
  }
  const tip = group(trunk, 0, -1.45, 1.92)
  tip.rotation.x = 0.56
  box(tip, slate, 0, 0, 0, 1.28, 1.01, 0.78, 0.36)
  for (const s of [-1, 1]) oval(tip, rubber, s * 0.252, 0, 0.379, 0.155, 0.214, 0.051, -s * 0.29)
  batch(tapir)
}
createHero()
export const muzzle = new T.Vector3()
let phase = 0
export function animateHero(time: number, dt: number, speed: number, stomping: number, fire: number) {
  if (time === 0) phase = 0
  const old = phase
  phase += dt * speed * 9
  const step = Math.sin(phase) * speed
  const rise = Math.max(0, Math.sin(stomping * Math.PI * 1.4))
  const bob = Math.sin(time * 2.73)
  const bounce = Math.abs(step) * 0.17 + rise * 1.4
  torso.position.y = 3.6 + bob * 0.074 + bounce
  torso.rotation.x = speed * 0.18 + stomping * 0.12
  torso.rotation.z = step * 0.061
  head.rotation.x = 0.026 * bob - fire * 0.15 + 0.08 - speed * 0.13
  head.rotation.y = 0.095 * Math.sin(time * 1.58)
  eyes.scale.y = 1 - 0.93 * Math.pow(Math.max(0, Math.cos(time * 1.53 + 1.18)), 420)
  for (let i = 0; i < 2; i++) {
    const s = i * 2 - 1
    arms[i].rotation.x = -0.26 - s * step * 0.55 - bob * 0.056 - fire * 0.22
    arms[i].rotation.z = s * (0.26 + rise * 1.21 + 0.04 * bob)
    legs[i].position.z = s * (0.37 + step * 0.8)
    legs[i].position.y = 1.57 + Math.max(0, Math.cos(phase) * s) * speed * 0.57 + rise * 1.45
    ears[i].rotation.z = -s * (0.48 + 0.1 * Math.sin(time * 3 + 1) + step * 0.14)
  }
  head.localToWorld(muzzle.set(0, -1.91, 4))
  return Math.floor((old + pi * 0.5) / pi) !== Math.floor((phase + pi * 0.5) / pi)
}
