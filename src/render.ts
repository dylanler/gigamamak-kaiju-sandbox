import * as T from 'three'
import { frameFence } from './frame'

export const scene = new T.Scene()
export const camera = new T.PerspectiveCamera(39, 1, 0.3, 250)
export const canvas = document.querySelector<HTMLCanvasElement>('#playfield')!
let renderer: T.WebGLRenderer
let gl: WebGL2RenderingContext
let software = false
let bloom = true
scene.fog = new T.FogExp2(0x53478b, 0.0125)
const sun = new T.DirectionalLight(0xffebd3, 1.82)
sun.position.set(-22, 32, 16)
sun.castShadow = true
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 0.1, far: 105 })
sun.shadow.normalBias = 0.033
sun.shadow.bias = -0.00018
const blue = new T.DirectionalLight(0x47cdff, 1.87)
blue.position.set(8, 4, -9)
const pink = new T.DirectionalLight(0xff3577, 1.72)
pink.position.set(-8, 1, -7)
scene.add(new T.HemisphereLight(0xffeeff, 0x9970ff, 1.05), sun, blue, pink)

const sky = new T.Mesh(
  new T.SphereGeometry(175, 40, 24),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 pos;
  void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 pos;
  void main(){
    vec3 ray=normalize(pos);
    float h=ray.y;
    vec3 horizon=mix(vec3(1.1,.18,.4),vec3(.27,.065,.52), smoothstep(-.054,.038,h));
    vec3 sky=mix(horizon,vec3(.039,.027,.245),smoothstep(.003,.132,h));
    gl_FragColor=vec4(mix(sky,vec3(.09,.066,.253),1.-smoothstep(-.26,-.08,h)),1.);
  }`,
  }),
)
sky.renderOrder = -1
scene.add(sky)

// Extract bright pixels in linear HDR. The mip chain gives the neon both
// a sharp halo and a softer, wider glow before the final filmic transform.
const hdr = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType })
const light = new T.WebGLRenderTarget(1, 1, {
  type: T.HalfFloatType,
  depthBuffer: false,
  generateMipmaps: true,
  minFilter: T.LinearMipmapLinearFilter,
})
const screenCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const uniforms = {
  src: { value: hdr.texture },
  bright: { value: light.texture },
  pixel: { value: new T.Vector2() },
}
function pass(fragmentShader: string) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:
      `varying vec2 v;
    uniform vec2 pixel;
    uniform sampler2D src,bright;
    ` + fragmentShader,
    depthTest: false,
    depthWrite: false,
  })
}
const extract = pass(`
  void main(){
    vec3 a=texture2D(src,v).rgb;
    float l=max(a.r,max(a.g,a.b));
    gl_FragColor=vec4(min(a,vec3(10.))*smoothstep(1.02,2.1,l),1.);
  }`)
const composite = pass(`
  vec3 glow(float level) {
    vec2 d=pixel*exp2(level);
    return .25*(textureLod(bright,v+d,level).rgb+textureLod(bright,v-d,level).rgb+
    textureLod(bright,v+vec2(d.x,-d.y),level).rgb+textureLod(bright,v+vec2(-d.x,d.y),level).rgb);
  }
  void main(){
    vec2 q=(v-.5)*2.;
    float dist=dot(q,q);
    float edge=smoothstep(.65,1.,abs(q.y))*1.25;
    vec3 base=texture2D(src,v).rgb;
    if(edge>.01){
      vec2 d=pixel*edge;
      base=base*.2+.2*(texture2D(src,v+d).rgb+texture2D(src,v-d).rgb+texture2D(src,v+vec2(-d.x,d.y)).rgb+texture2D(src,v+vec2(d.x,-d.y)).rgb);
    }
    vec3 b=glow(.7)*.13+glow(2.3)*.17+glow(4.1)*.167+glow(5.7)*.135;
    gl_FragColor=vec4((base+b)*(1.02-.23*dist),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb=mix(vec3(dot(gl_FragColor.rgb,vec3(.27,.65,.08))),gl_FragColor.rgb,1.12);
  }`)
const quad = new T.Mesh(new T.PlaneGeometry(2, 2), extract)
let reduced = false
export function initRenderer() {
  renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance', alpha: false })
  gl = renderer.getContext() as WebGL2RenderingContext
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  configureContext()
  canvas.addEventListener('webglcontextrestored', configureContext)
}

// Three restores its own caches first. The previous GPU fence and extension
// handles don't survive a reset, and the new device may have different limits.
function configureContext() {
  fence = frameFence(gl)
  reduced = false
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  software = !!info && /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  bloom = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float')
  hdr.samples = software ? 0 : 2
  sun.shadow.mapSize.setScalar(software ? 1024 : 2048)
  resize()
}

export function contextLost() {
  return gl.isContextLost()
}

export function resize() {
  if (!renderer || contextLost()) return
  camera.aspect = innerWidth / innerHeight
  camera.fov = Math.min(63, 39 * Math.max(1, Math.pow(1.25 / camera.aspect, 0.52)))
  camera.updateProjectionMatrix()
  const ratio = Math.min(
    2,
    devicePixelRatio,
    Math.sqrt((reduced ? 470000 : 3400000) / (innerWidth * innerHeight)),
  )
  const w = Math.round(innerWidth * ratio),
    h = Math.round(innerHeight * ratio)
  renderer.setSize(w, h, false)
  hdr.setSize(w, h)
  light.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
  uniforms.pixel.value.set(1 / w, 1 / h)
}
// On CPU WebGL, favor a responsive simulation during combat, then restore
// full device resolution as soon as the last effects settle.
export function draw(inMotion: boolean, firstFrame = false) {
  if (software && inMotion !== reduced) {
    reduced = inMotion
    resize()
  }
  sky.position.copy(camera.position)
  if (bloom) {
    drawBloom()
    // Some drivers advertise float targets but reject multisampling them.
    // Give those devices a direct scene render before showing the retry UI.
    if (firstFrame && !contextLost() && gl.getError() !== gl.NO_ERROR) {
      bloom = false
      hdr.dispose()
      light.dispose()
    }
  }
  if (!bloom) renderer.render(scene, camera)
  if (contextLost()) return
  if (firstFrame && gl.getError() !== gl.NO_ERROR) throw new Error('Could not render the city')
  if (software || firstFrame) fence.submit(firstFrame)
}

function drawBloom() {
  renderer.setRenderTarget(hdr)
  renderer.render(scene, camera)
  renderer.setRenderTarget(light)
  quad.material = extract
  renderer.render(quad, screenCamera)
  renderer.setRenderTarget(null)
  quad.material = composite
  renderer.render(quad, screenCamera)
}

// Keep slower software WebGL drivers from queuing many frames of input latency.
let fence: ReturnType<typeof frameFence>
export function canDraw() {
  return fence.ready()
}
