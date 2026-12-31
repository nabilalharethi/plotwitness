import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { atlasData } from '../scripts/atlas.js'
import { readPairs, estimate, bounds } from '../research/atlas/intervals.js'

test('Atlas resamples 64 source questions and keeps related translations together', () => {
  const { models } = atlasData((path) =>
    readFileSync(new URL('../' + path, import.meta.url), 'utf8'),
  )
  const pairs = models['mT0-small'].map(([, id, key, a, , , b]) => ({
    id,
    a: +(a === key),
    b: +(b === key),
  }))
  const r = estimate(pairs)
  assert.deepEqual(
    [r.n, r.k, r.gain, r.loss, r.change, r.rate],
    [1024, 64, 258, 258, 0, 50.390625],
  )
  assert.deepEqual(bounds(r.delta, 95), [-11.1328125, 11.03515625])
  assert.deepEqual(bounds(r.flips, 95), [45.01953125, 55.76171875])
  assert.deepEqual(estimate(pairs.reverse()), r)
  const copy = estimate([...pairs, ...pairs])
  assert.deepEqual(r.delta, copy.delta)
  assert.deepEqual(r.flips, copy.flips)
  assert.ok(bounds(r.delta, 99)[0] <= bounds(r.delta, 90)[0])
})
test('Matched case weights and degeneracy are explicit', () => {
  const pairs = Array.from({ length: 10 }, (_, i) => ({
    id: String(i),
    a: 0,
    b: 1,
  }))
  assert.equal(bounds(estimate(pairs).delta, 95), null)
  const r = estimate([...pairs, { id: '1', a: 1, b: 0 }])
  assert.equal(r.change, 900 / 11)
  assert.equal(bounds(r.flips, 90), null)
  assert.equal(estimate(pairs.slice(0, 9)).delta.length, 0)
  assert.throws(() => bounds([0, 1], 85))
})
test('Reject duplicate case keys, empty fields and nonbinary scores before inference', () => {
  const header = 'case,question,before,after\n'
  for (const body of [
    '',
    'id,a,0,',
    'id,a,2,1',
    'a,q,0,1\\na,q,1,1'.replace('\\n', '\n'),
    'b,,0,1',
    'a,b,0,1,2',
  ])
    assert.throws(() => readPairs(header + body))
  assert.deepEqual(readPairs(header + '"question, 1",a,1,0'), [
    { id: 'a', a: 1, b: 0 },
  ])
})
