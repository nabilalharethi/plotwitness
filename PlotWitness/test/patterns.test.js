import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { project, example } from '../research/studio/data.js'
import {
  isolationScores,
  median,
  analyzeTable,
  describe,
} from '../research/studio/patterns.js'

const data = JSON.parse(
  readFileSync(new URL('../site/studio.html', import.meta.url), 'utf8').match(
    /<script id="data" type="application\/json">([\s\S]*?)<\/script>/,
  )[1],
)
const table = (values) =>
  project({
    columns: values[0].map((_, i) => 'Column ' + (i + 1)),
    rows: values.map((v, i) => ({ name: 'Row ' + (i + 1), v })),
    info: 'Test',
  })
const by = (a, id) => a.findings.find((f) => f.id === id)

test('Scores match closed-form examples including duplicates and unsplittable leaves', () => {
  assert.deepEqual(isolationScores([[1], [2]]), [0.5, 0.5])
  assert.deepEqual(isolationScores([[1], [1], [1], [1]]), [0.5, 0.5, 0.5, 0.5])
  // For two identical rows and one distinct row every tree gives a singleton
  // at depth 1. The tied pair have 1+c(2)=2 and c(3)=5/3.
  const s = isolationScores([
    [2, 1],
    [2, 1],
    [2, 3],
  ])
  assert.equal(s[0], s[1])
  assert.ok(Math.abs(s[2] - 2 ** (-3 / 5)) < 1e-12)
  assert.ok(Math.abs(s[1] - 2 ** (-6 / 5)) < 1e-12)
  assert.ok(isolationScores([[1], [1 + Number.EPSILON], [1]])[1] > 0.5)
})
test('Reproducible scores ignore row order, names and constant columns', () => {
  const rows = [
    [1, 4],
    [3, 4],
    [4, 1],
    [1, 1],
    [1, 1],
    [3, 3],
    [2, 3],
    [4, 1],
    [90, 200],
  ]
  const original = structuredClone(rows)
  const result = isolationScores(rows)
  assert.deepEqual(rows, original)
  assert.equal(result.at(-1), Math.max(...result))
  assert.deepEqual(result, isolationScores(rows))
  assert.deepEqual(result, isolationScores(rows.toReversed()).reverse())
  assert.deepEqual(result, isolationScores(rows.map((v) => [7, ...v])))
  const p = table(rows),
    a = analyzeTable(p)
  p.rows[8].name = 'Different name'
  assert.deepEqual(by(a, 'profile'), by(analyzeTable(p), 'profile'))
})
test('Profiles require sufficient rows and variety. Flat data never creates spurious movement.', () => {
  const small = analyzeTable(
    table([
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
    ]),
  )
  assert.match(by(small, 'profile').disabled, /8 rows/)
  assert.match(by(small, 'inside').disabled, /3 measures/)
  const flat = analyzeTable(
    table(Array.from({ length: 9 }, () => [-2, -2, -2])),
  )
  assert.ok(flat.findings.every((f) => f.disabled && f.order.length === 0))
  assert.equal(flat.without.length, 0)
})
test('Peaks and dips beyond the endpoints include negative and non-monotone values', () => {
  const p = table([
    [4, 8, 12, 4],
    [-1, -12, 1, 3],
    [4, 3, 2, 1],
    [1, 2, -1, 0],
  ])
  const a = analyzeTable(p),
    f = by(a, 'inside')
  assert.deepEqual(f.metricValues, [8, 11, 0, 1])
  assert.deepEqual(by(a, 'change').metricValues, [0, 4, 3, 1])
  assert.equal(f.order[0], 1)
  assert.match(describe(p, a, f, 1).caption, /-12 in Column 2/)
  assert.match(describe(p, a, f, 0).headline, /Peak/)
  assert.match(describe(p, a, f, 2).headline, /Within/)
  assert.equal(median([-1, -25, 0, 10]), -0.5)
  assert.equal(median([0, 31, 9]), 9)
})
test('Shared ranks preserve gaps in both orientations. Displayed placement discloses ties.', () => {
  const p = table([
    [3, 1],
    [3, 2],
    [1, 2],
  ])
  const a = analyzeTable(p)
  assert.deepEqual(a.places, [
    [1, 1, 3],
    [3, 1, 1],
  ])
  const first = describe(p, a, by(a, 'rank'), 0)
  assert.equal(first.ties, 2)
  assert.match(first.caption, /joint rank 1/)
  assert.match(first.headline, /Down 2/)
  p.low = true
  const low = analyzeTable(p)
  assert.deepEqual(low.places, [
    [2, 2, 1],
    [1, 2, 2],
  ])
  assert.match(describe(p, low, by(low, 'rank'), 0).headline, /Up 1 place$/)
})
test('Every sensitivity result is recomputed from its reduced table in the recorded example', () => {
  const p = example(data.models['mT0-small'], 'mT0-small')
  const a = analyzeTable(p),
    f = by(a, 'profile')
  const i = f.order[0]
  assert.equal(p.rows[i].name, 'Swedish')
  assert.equal(f.metricValues[i].toFixed(4), '0.5524')
  assert.deepEqual(
    a.without.map((omit) => omit[i].place),
    [9, 3, 2, 1],
  )
  for (let j = 0; j < p.columns.length; j++) {
    const scores = isolationScores(
      p.rows.map((r) => r.v.filter((v, k) => j !== k)),
    )
    assert.equal(
      a.without[j][i].place,
      1 + scores.filter((x) => x > scores[i]).length,
    )
  }
  assert.match(
    describe(p, a, f, i).detail,
    /Without Layout 1, it fell to rank 9/,
  )
  assert.equal(p.rows[by(a, 'rank').order[0]].name, 'Italian')
  assert.equal(by(a, 'inside').metricValues[by(a, 'inside').order[0]], 5)
})
test('A refit with a single constant column reports an all-row tie', () => {
  const p = table(Array.from({ length: 8 }, (_, j) => [j, 4]))
  const a = analyzeTable(p)
  assert.ok(a.without[0].every((r) => r.place === 1 && r.ties === 8))
})
test('Maximum-size inputs are preserved. Scores stay finite and captions fit the editor.', () => {
  const p = table(
    Array.from({ length: 40 }, (_, i) =>
      Array.from(
        { length: 8 },
        (_, j) => ((((i + 1) * 107) % (j + 13)) - 7) * 1e10,
      ),
    ),
  )
  p.columns = p.columns.map((_, j) => 'X'.repeat(35) + j)
  p.rows[0].name = 'Å'.repeat(48)
  const copy = structuredClone(p)
  const a = analyzeTable(p)
  for (const f of a.findings) {
    assert.equal(f.order.length, 40)
    assert.ok(f.metricValues.every(Number.isFinite))
    for (const i of f.order)
      assert.ok(describe(p, a, f, i).caption.length <= 150)
  }
  assert.deepEqual(p, copy)
})
