export type Attack = 'bomb' | 'stomp' | 'beam' | 'charge'
export const comboTime = 3

export class Combo {
  remaining = 0
  private sections = 0
  private switches = 0
  private previous?: Attack
  private beamScored = false

  get multiplier() {
    return 1 + Math.floor(this.sections / 3) / 10 + this.switches * 2
  }

  startSweep() {
    this.beamScored = false
  }

  // Only direct damage renews the fuse. Secondary blasts, falling floors and
  // collisions still earn the current multiplier until that window closes.
  hit(attack?: Attack) {
    let mixed = false
    if (attack) {
      this.remaining = comboTime
      // A beam can hit on both sides of a bomb landing during the same cast.
      if (attack !== 'beam' || !this.beamScored) {
        mixed = !!this.previous && this.previous !== attack
        if (mixed) this.switches++
        this.previous = attack
        if (attack === 'beam') this.beamScored = true
      }
    }
    if (this.remaining > 0) this.sections++
    return mixed
  }

  advance(dt: number) {
    if (!this.remaining) return
    this.remaining = Math.max(0, this.remaining - dt)
    if (!this.remaining) {
      this.sections = this.switches = 0
      this.previous = undefined
    }
  }
}
