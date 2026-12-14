import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate as settle } from 'node:timers/promises'

const started = []
let context
class Context {
  state = 'running'
  currentTime = 0
  sampleRate = 100
  constructor() { context = this }
  async suspend() { this.state = 'suspended' }
  async resume() { this.state = 'running' }
  createGain() {
    return {
      gain: { setTargetAtTime(level) { this.value = level }, cancelScheduledValues() {} },
      connect(node) { this.output = node }, disconnect() {},
    }
  }
  createDynamicsCompressor() { return { connect() {} } }
  createBuffer() { return { getChannelData: () => new Float32Array(20) } }
  async decodeAudioData(track) { return track }
  createBufferSource() {
    return {
      connect(node) { this.output = node },
      start() { started.push(this) },
      stop() {
        this.stopped = true
        this.onended?.()
      },
    }
  }
}

function setup(t) {
  started.length = 0
  context = undefined
  const original = globalThis.fetch
  t.after(() => {
    globalThis.fetch = original
    delete globalThis.AudioContext
  })
  globalThis.AudioContext = Context
  globalThis.fetch = async track => ({ ok: true, arrayBuffer: async () => track })
}

test('round audio starts on input, queues each line once and cancels stale playback', async t => {
  setup(t)
  const { audioStart, mute, payoff, restartAudio, setPaused } = await import('../src/audio.ts')
  const tracks = () => started.map(node => node.buffer)

  assert.equal(context, undefined)
  audioStart()
  audioStart()
  payoff()
  payoff()
  await settle()
  assert.deepEqual(tracks().sort(), ['/intro.mp3', '/score.mp3'])
  assert.ok(started.find(node => node.buffer === '/score.mp3').loop)
  setPaused(true)
  assert.equal(context.state, 'suspended')
  setPaused(false)
  assert.equal(context.state, 'running')
  started.find(node => node.buffer === '/intro.mp3').stop()
  await settle()
  assert.equal(started.at(-1).buffer, '/payoff.mp3')
  assert.equal(started.length, 3)
  restartAudio()
  assert.ok(started.every(node => node.stopped))
  audioStart()
  payoff()
  restartAudio()
  await settle()
  assert.equal(started.length, 3)
  mute()
  audioStart()
  payoff()
  await settle()
  assert.equal(started.length, 3)
  mute()
  await settle()
  assert.deepEqual(tracks().slice(3), ['/score.mp3'])
  restartAudio()
  audioStart()
  await settle()
  assert.deepEqual(tracks().slice(4).sort(), ['/intro.mp3', '/score.mp3'])
})

test('speech goes straight to the mix and ducks even a late-loading score', async t => {
  setup(t)
  const { audioStart, mute, payoff } = await import('../src/audio.ts?duck')
  const { promise, resolve } = Promise.withResolvers()
  const load = globalThis.fetch
  globalThis.fetch = async track => {
    if (track === '/score.mp3') await promise
    return load(track)
  }
  audioStart()
  await settle()
  const [intro] = started
  resolve()
  await settle()
  const music = started[1].output
  assert.equal(intro.output, music.output)
  assert.equal(music.gain.value, 0.15)
  intro.stop()
  await settle()
  assert.equal(music.gain.value, 0.27)
  payoff()
  await settle()
  assert.equal(started[2].output, intro.output)
  assert.equal(music.gain.value, 0.15)
  mute()
  assert.equal(music.gain.value, 0.27)
})

test('unavailable audio can be retried next round', async t => {
  setup(t)
  const { audioStart, payoff, restartAudio } = await import('../src/audio.ts?offline')
  const online = globalThis.fetch
  globalThis.fetch = async track => {
    if (track === '/score.mp3') throw new Error('offline')
    return { ok: false }
  }
  audioStart()
  payoff()
  await settle()
  assert.equal(started.length, 0)
  restartAudio()
  globalThis.fetch = online
  audioStart()
  await settle()
  assert.deepEqual(started.map(node => node.buffer).sort(), ['/intro.mp3', '/score.mp3'])
})
