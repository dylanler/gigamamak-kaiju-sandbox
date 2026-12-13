let ctx: AudioContext, mix: GainNode, noise: AudioBuffer
export let muted = false
export function audioStart() {
  if (!ctx) {
    ctx = new AudioContext()
    mix = ctx.createGain()
    const limit = ctx.createDynamicsCompressor()
    mix.connect(limit)
    limit.connect(ctx.destination)
    mix.gain.value = muted ? 0 : 0.57
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
}
export function mute() {
  muted = !muted
  if (ctx) mix.gain.setTargetAtTime(muted ? 0 : 0.57, ctx.currentTime, 0.02)
}
function envelope(level: number, start: number, length: number) {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  gain.connect(mix)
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
  sound: 'step' | 'stomp' | 'launch' | 'bomb' | 'laser' | 'collapse' | 'combo' | 'rebuild',
  pitch = 0,
) {
  if (!ctx || muted) return
  switch (sound) {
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
