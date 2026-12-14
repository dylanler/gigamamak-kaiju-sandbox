let ctx: AudioContext, mix: GainNode, effects: GainNode, music: GainNode, noise: AudioBuffer
export let muted = false
let paused = false
let playing = false
let rewarded = false
let score: AudioBufferSourceNode | undefined
let voice: AudioBufferSourceNode | undefined
let generation = 0
let speech = Promise.resolve()
type Track = 'score' | 'intro' | 'payoff'
const buffers = new Map<Track, Promise<AudioBuffer | undefined>>()

function load(track: Track) {
  const cached = buffers.get(track)
  if (cached) return cached
  const pending = fetch('/' + track + '.mp3')
    .then(async response => response.ok ? ctx.decodeAudioData(await response.arrayBuffer()) : undefined)
    .catch(() => undefined)
    .then(buffer => {
      if (!buffer) buffers.delete(track)
      return buffer
    })
  buffers.set(track, pending)
  return pending
}

function source(buffer: AudioBuffer, output: GainNode) {
  const node = ctx.createBufferSource()
  node.buffer = buffer
  node.connect(output)
  return node
}

async function startLoop() {
  const round = generation
  const buffer = await load('score')
  if (!buffer || round !== generation || score || muted) return
  score = source(buffer, music)
  score.loop = true
  score.start()
}

// Serialise speech on audio time. Suspending the context also freezes any
// queued line, and a rebuild invalidates pending fetches from the last round.
function speak(track: 'intro' | 'payoff') {
  const round = generation
  const pending = load(track)
  speech = speech.then(async () => {
    const buffer = await pending
    if (!buffer || round !== generation || muted) return
    const line = source(buffer, mix)
    voice = line
    effects.gain.setTargetAtTime(0.47, ctx.currentTime, 0.025)
    music.gain.setTargetAtTime(0.15, ctx.currentTime, 0.025)
    await new Promise<void>(resolve => {
      line.onended = () => resolve()
      line.start()
    })
    if (voice === line) {
      voice = undefined
      effects.gain.setTargetAtTime(1, ctx.currentTime, 0.12)
      music.gain.setTargetAtTime(0.27, ctx.currentTime, 0.18)
    }
  })
}

function unlock() {
  if (!ctx) {
    ctx = new AudioContext()
    mix = ctx.createGain()
    music = ctx.createGain()
    music.gain.value = 0.27
    music.connect(mix)
    effects = ctx.createGain()
    effects.connect(mix)
    const limit = ctx.createDynamicsCompressor()
    mix.connect(limit)
    limit.connect(ctx.destination)
    mix.gain.value = muted ? 0 : 0.57
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
  }
  if (!paused && ctx.state !== 'running') void ctx.resume().catch(() => {})
}

export function audioStart() {
  unlock()
  if (playing || paused) return
  playing = true
  if (!muted) {
    void startLoop()
    speak('intro')
  }
}

export function payoff() {
  if (!playing || rewarded) return
  rewarded = true
  if (!muted) speak('payoff')
}

function cancelLines() {
  generation++
  voice?.stop()
  voice = undefined
  speech = Promise.resolve()
  effects.gain.cancelScheduledValues(ctx.currentTime)
  effects.gain.value = 1
  music.gain.cancelScheduledValues(ctx.currentTime)
  music.gain.value = 0.27
}

export function restartAudio() {
  unlock()
  cancelLines()
  score?.stop()
  score = undefined
  playing = rewarded = false
  lastCrash = 0
  effects.disconnect()
  effects = ctx.createGain()
  effects.connect(mix)
}

export function setPaused(value: boolean) {
  paused = value
  if (ctx) void (paused ? ctx.suspend() : ctx.resume()).catch(() => {})
}

export function mute() {
  muted = !muted
  unlock()
  if (muted) cancelLines()
  else if (playing && !score) void startLoop()
  mix.gain.setTargetAtTime(muted ? 0 : 0.57, ctx.currentTime, 0.01)
}
function envelope(level: number, start: number, length: number) {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  gain.connect(effects)
  return gain
}
function tone(hz: number, end: number, len: number, level: number, type: OscillatorType = 'sine', delay = 0) {
  const source = ctx.createOscillator(),
    start = ctx.currentTime + delay
  source.type = type
  source.frequency.setValueAtTime(hz, start)
  source.frequency.exponentialRampToValueAtTime(end, start + len)
  source.connect(envelope(level, start, len))
  source.start(start)
  source.stop(start + len)
}
function crack(hz: number, len: number, level: number, delay = 0) {
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    start = ctx.currentTime + delay
  source.buffer = noise
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(hz, start)
  filter.frequency.exponentialRampToValueAtTime(110, start + len)
  source.connect(filter)
  filter.connect(envelope(level, start, len))
  source.start(start, Math.random() * 0.5)
  source.stop(start + len)
}
let lastCrash = 0
export function sfx(
  sound: 'step' | 'stomp' | 'launch' | 'bomb' | 'laser' | 'collapse' | 'combo' | 'rebuild'
    | 'sizzle' | 'hop' | 'ready' | 'banjir',
  pitch = 0,
) {
  if (!ctx || muted) return
  switch (sound) {
    case 'sizzle':
      crack(7400, 0.44, 0.7)
      tone(630, 1330, 0.14, 0.36, 'triangle')
      tone(1190, 1980, 0.12, 0.2, 'sine', 0.082)
      break
    case 'hop': {
      // Springy wok strike, then a deeper splash on the last bounce.
      const note = pitch ? 880 : 587
      tone(note * 0.67, note, 0.1, 0.41, 'triangle')
      tone(note * 2.42, note * 2, 0.21, 0.15, 'sine', 0.02)
      crack(4300, 0.27, 0.56)
      tone(168, pitch ? 32 : 61, 0.49, 0.95, 'sine', 0.042)
      break
    }
    case 'ready':
      for (let j = 0; j < 3; j++) {
        const bell = [659, 880, 1318][j]
        tone(bell, bell, 0.54, 0.42, 'sine', 0.075 * j)
        tone(bell * 2.76, bell * 2.76, 0.18, 0.08, 'sine', 0.075 * j)
      }
      break
    case 'banjir':
      for (let j = 0; j < 9; j++) {
        const f = 260 + j * 58
        tone(f, f * 1.8, 0.13, 0.36, 'sine', 0.08 + j * 0.057)
      }
      crack(5100, 1.1, 1.25, 0.19)
      tone(115, 29, 1.48, 1.1, 'triangle', 0.25)
      break
    case 'step':
      tone(110, 30, 0.32, 0.9)
      crack(660, 0.21, 0.72)
      break
    case 'launch':
      tone(185, 760, 0.22, 0.34, 'triangle')
      crack(2150, 0.15, 0.16)
      break
    case 'bomb':
      tone(570, 126, 0.115, 0.65)
      tone(129, 26, 0.78, 1.22, 'sine', 0.056)
      crack(3800, 0.92, 1.13, 0.045)
      crack(644, 1.45, 1.12, 0.12)
      break
    case 'stomp':
      tone(172, 22, 1.1, 1.6)
      tone(82, 21, 1.29, 0.65, 'triangle', 0.084)
      crack(1900, 0.8, 1.9)
      crack(418, 1.38, 1.8, 0.11)
      break
    case 'laser':
      tone(1020, 96, 1.05, 0.19, 'sawtooth')
      tone(720, 62, 1.1, 0.31, 'triangle')
      crack(2400, 1.03, 0.5)
      break
    case 'collapse':
      if (ctx.currentTime - lastCrash < 0.124) return
      lastCrash = ctx.currentTime
      for (let j = 0; j < 6; j++) crack(460 + Math.random() * 4100, 0.1 + Math.random() * 0.35, 0.49, j * 0.037)
      tone(58, 22, 0.45, 0.56)
      break
    case 'combo':
    case 'rebuild':
      for (let j = 0; j < 3; j++) {
        const f = [440, 554, 659, 880, 1108, 1318][(j + pitch) % 6]
        tone(f, f, 0.32, 0.23, 'triangle', j * 0.069)
      }
  }
}
