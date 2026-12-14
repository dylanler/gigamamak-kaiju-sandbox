import test from 'node:test'
import assert from 'node:assert/strict'
import { frameFence } from '../src/frame.ts'

function context() {
  return {
    lost: false,
    TIMEOUT_EXPIRED: 1,
    WAIT_FAILED: 2,
    state: 1,
    flush() { this.flushed = true },
    isContextLost() { return this.lost },
    fenceSync() { return {} },
    clientWaitSync() { return this.state },
    deleteSync() { this.deleted = true },
  }
}

test('the first frame waits for a GPU signal and releases the fence', () => {
  const gl = context()
  const fence = frameFence(gl)
  fence.submit(true)
  assert.ok(gl.flushed)
  assert.equal(fence.ready(), false)
  gl.state = 3
  assert.equal(fence.ready(), true)
  assert.ok(gl.deleted)
})

test('a lost context or failed fence cannot signal a complete frame', () => {
  const gl = context()
  const fence = frameFence(gl)
  fence.submit(true)
  gl.lost = true
  gl.state = 3
  assert.equal(fence.ready(), false)
  gl.lost = false
  const restored = frameFence(gl)
  restored.submit(true)
  gl.state = gl.WAIT_FAILED
  assert.throws(() => restored.ready(), /frame completion/)
  gl.fenceSync = () => null
  assert.throws(() => restored.submit(true), /frame completion/)
})
