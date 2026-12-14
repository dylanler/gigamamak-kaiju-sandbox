import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { banjirRadius, bombRadius, hopTime, Sambal, stompRadius } from '../src/sambal.ts'

test('a direct bomb launches two ordered hops, even across a long frame', () => {
  const game = new Sambal()
  const [first, second, last] = game.relays[0].path
  assert.equal(game.ignite(first, bombRadius), 1)
  assert.equal(game.ignite(first, bombRadius), 0)
  const events = []
  const blast = (at, final) => events.push({ at, final })
  game.advance(hopTime - 0.01, blast)
  game.advance(0, blast)
  assert.deepEqual(events, [])
  game.advance(hopTime + 0.02, blast)
  game.advance(10, blast)
  assert.deepEqual(events, [{ at: second, final: false }, { at: last, final: true }])
  assert.equal(game.heat, 1)
})

test('a stomp at spawn splits into two staggered rail routes', () => {
  const game = new Sambal()
  assert.equal(game.ignite(new Vector3(), game.useStomp()), 2)
  const blasts = []
  game.advance(hopTime, at => blasts.push(at))
  assert.equal(blasts.length, 1)
  game.advance(0.19, at => blasts.push(at))
  assert.equal(blasts.length, 2)
  assert.equal(blasts[0].x, -blasts[1].x)
  assert.equal(game.charged, false)
})

test('beam uses its swept segment, excluding targets beyond either end', () => {
  const game = new Sambal()
  const from = new Vector3(-1, 5, -7)
  assert.equal(game.ignite(from, 1.55, new Vector3(-3, 4, -7)), 0)
  assert.equal(game.ignite(from, 1.55, new Vector3(-16, 4, -7)), 1)
  assert.equal(game.ignite(from, 1.55, new Vector3(-16, 4, -7)), 0)
})

test('Banjir rewards stepping towards the market and cannot clear all six from spawn', () => {
  const game = new Sambal()
  assert.equal(game.ignite(new Vector3(), banjirRadius), 4)
  assert.equal(game.ignite(new Vector3(0, 0, 5), banjirRadius), 2)
  assert.equal(game.useStomp(), banjirRadius)
  assert.equal(game.heat, 3)
  assert.equal(game.useStomp(), banjirRadius)
  assert.equal(game.useStomp(), stompRadius)
  assert.equal(game.heat, 0)
  const fresh = new Sambal()
  fresh.advance(3, () => assert.fail('old relay survived rebuild'))
  assert.equal(fresh.ignite(new Vector3(), stompRadius), 2)
})
