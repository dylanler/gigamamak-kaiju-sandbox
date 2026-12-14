import test from 'node:test'
import assert from 'node:assert/strict'
import { Combo, comboTime } from '../src/combo.ts'

test('direct variety outscores repeated hits even past 267 sections', () => {
  const mixed = new Combo()
  const repeated = new Combo()
  for (let i = 0; i < 300; i++) {
    mixed.hit('bomb')
    repeated.hit('bomb')
  }
  assert.equal(repeated.multiplier, 11)
  mixed.hit('stomp')
  repeated.hit('bomb')
  assert.equal(mixed.multiplier, repeated.multiplier + 2)
})

test('secondary destruction inherits the active multiplier without extending or restarting the fuse', () => {
  const combo = new Combo()
  combo.hit('charge')
  combo.hit('beam')
  combo.advance(comboTime - 0.25)
  combo.hit()
  assert.equal(combo.remaining, 0.25)
  assert.equal(combo.multiplier, 3.1)
  combo.advance(0.25)
  for (let i = 0; i < 20; i++) combo.hit()
  assert.equal(combo.multiplier, 1)
  assert.equal(combo.remaining, 0)
  assert.equal(combo.hit('stomp'), false)
})

test('a sweep interrupted by a bomb can only earn one switch bonus per cast', () => {
  const combo = new Combo()
  combo.hit('stomp')
  combo.startSweep()
  assert.equal(combo.hit('beam'), true)
  assert.equal(combo.hit('bomb'), true)
  assert.equal(combo.hit('beam'), false)
  combo.startSweep()
  assert.equal(combo.hit('beam'), true)
})
