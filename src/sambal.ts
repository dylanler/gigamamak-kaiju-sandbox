import { Vector3 } from 'three'

// Each route starts on a street. Its two hops run through supports, so
// there is still a path for the chilli after a building has fallen.
function routes(side: number) {
  const at = (x: number, y: number, z: number) => new Vector3(side * x, y, z)
  return [
    [at(5.6, 2, -7), at(11, 3, -11), at(7, 2, -20)],
    [at(13, 1, 2), at(19, 1, 0), at(24, 2, -7)],
    [at(8.5, 2, 17.5), at(15, 2, 13), at(22, 2, 21)],
  ]
}

export const hopTime = 0.54
export const bombRadius = 7.18
export const stompRadius = 11.5
export const banjirRadius = 18
export const inputBuffer = 0.18
export const comboTime = 3
export const routesPerCharge = 3
export type Relay = { path: Vector3[]; elapsed: number; next: number }

export class Sambal {
  relays: Relay[] = [...routes(-1), ...routes(1)].map(path => ({ path, elapsed: 0, next: 0 }))
  lit = 0
  spent = 0

  get heat() {
    return this.lit - this.spent
  }

  get charged() {
    return this.heat >= routesPerCharge
  }

  useStomp() {
    if (!this.charged) return stompRadius
    this.spent += routesPerCharge
    return banjirRadius
  }

  // Both blasts and the beam hit a vertical column under the marker.
  ignite(start: Vector3, radius: number, end = start) {
    const dx = end.x - start.x
    const dz = end.z - start.z
    const lengthSq = dx * dx + dz * dz
    let count = 0
    for (const relay of this.relays) {
      if (relay.next) continue
      const x = relay.path[0].x - start.x
      const z = relay.path[0].z - start.z
      const fraction = lengthSq ? Math.max(0, Math.min(1, (x * dx + z * dz) / lengthSq)) : 0
      if (Math.hypot(x - dx * fraction, z - dz * fraction) > radius) continue
      relay.next = 1
      relay.elapsed = -0.17 * count
      count++
    }
    this.lit += count
    return count
  }

  advance(dt: number, detonate: (at: Vector3, final: boolean) => void) {
    for (const relay of this.relays) {
      if (!relay.next || relay.next === relay.path.length) continue
      relay.elapsed += dt
      while (relay.elapsed >= hopTime && relay.next < relay.path.length) {
        relay.elapsed -= hopTime
        const at = relay.path[relay.next++]
        detonate(at, relay.next === relay.path.length)
      }
    }
  }
}
