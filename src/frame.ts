// One fence per GL context. Poll on animation frames so a slow driver never
// blocks input or the loading screen while the first city frame is in flight.
export function frameFence(gl: WebGL2RenderingContext) {
  let pending: WebGLSync | null = null
  return {
    submit(firstFrame: boolean) {
      pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!pending && !gl.isContextLost()) throw new Error('Could not track frame completion')
      if (firstFrame) gl.flush()
    },
    ready() {
      if (gl.isContextLost()) return false
      if (!pending) return true
      const state = gl.clientWaitSync(pending, 0, 0)
      if (state === gl.TIMEOUT_EXPIRED || gl.isContextLost()) return false
      gl.deleteSync(pending)
      pending = null
      if (state === gl.WAIT_FAILED) throw new Error('Could not confirm frame completion')
      return true
    },
  }
}
