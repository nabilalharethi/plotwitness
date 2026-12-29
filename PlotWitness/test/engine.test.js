import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compare, fixture } from '../src/index.js'
import { normalize, grid } from '../src/controls.js'
import { counts } from '../src/render.js'
import { reduce } from '../src/reduce.js'

function pair(d) {
  return ['reference', 'candidate'].map((t) =>
    JSON.parse(
      readFileSync(
        new URL('../examples/' + d + '/' + t + '.vl.json', import.meta.url),
      ),
    ),
  )
}
const simple = {
  data: {
    values: [
      { x: 'a', v: 2.101 },
      { x: 'b', v: 4.101 },
    ],
  },
  transform: [{ calculate: 'datum.v', as: 'n' }],
  mark: 'point',
  encoding: {
    x: { field: 'x', type: 'nominal' },
    y: { field: 'n', type: 'quantitative', axis: { format: '.0f' } },
  },
}
const variant = (expr) => ({
  ...simple,
  transform: [{ calculate: expr, as: 'n' }],
})
test('real Vega outputs, independently checked model rates, reduction and isolated edit', async () => {
  const [a, b] = pair('evals')
  const before = structuredClone(a)
  const r = await compare(a, b)
  assert.deepEqual(a, before)
  assert.equal(r.status, 'different')
  assert.equal(r.checked, 99)
  assert.equal(r.different, 48)
  assert.equal(r.first, 35)
  assert.ok(r.complete)
  const langs = JSON.parse(
    readFileSync(new URL('../src/evaluation-languages.json', import.meta.url)),
  )
  assert.equal(Object.keys(langs).length, 32)
  assert.deepEqual(r.controls[0].domain, ['All', ...Object.keys(langs)])
  assert.equal(
    new Set(r.records.map((row) => JSON.stringify(row.values))).size,
    99,
  )
  let reversals = 0
  for (const {
    values: { language, task },
    left,
    right,
    diff,
  } of r.records) {
    const data = before.datasets.sample.filter(
      (row) =>
        (language === 'All' || row.language === language) &&
        (task === 'All' || row.task === task),
    )
    const expected = (field) =>
      ['Cedar', 'Reed'].map((model) => {
        const rows = data.filter((row) => row.model === model)
        assert.equal(
          rows.length,
          10 * (language === 'All' ? 32 : 1) * (task === 'All' ? 2 : 1),
        )
        return (
          (rows.reduce((acc, row) => acc + row[field], 0) * 100) / rows.length
        )
      })
    const rates = (out) =>
      out.map((t) => Number(t.match(/Pass rate: (\d+)%/)[1]))
    assert.deepEqual(rates(left), expected('final'))
    assert.deepEqual(rates(right), expected('draft'))
    if (language === 'All' || task === 'All') assert.equal(diff.length, 0)
    if (diff.length) {
      assert.ok((rates(left)[1] - 80) * (rates(right)[1] - 80) < 0)
      reversals++
    }
  }
  assert.equal(reversals, 48)
  assert.deepEqual(r.records[r.first].changes, {
    language: 'Swedish',
    task: 'Support',
  })
  assert.ok(r.records.slice(0, r.first).every((o) => !o.diff.length))
  assert.deepEqual(
    r.records[r.first].left.map((t) => t.match(/\d+%/)[0]),
    ['80%', '90%'],
  )
  assert.deepEqual(
    r.records[r.first].right.map((t) => t.match(/\d+%/)[0]),
    ['80%', '60%'],
  )
  assert.equal(r.diagnosis.trials[0].remaining, 0)
  assert.deepEqual(r.diagnosis.trials[0].path, ['transform', '2', 'calculate'])
  const { rows, rowIndices, verified } = r.reduction
  assert.ok(verified)
  assert.equal(rows.length, 29)
  assert.deepEqual(
    rows,
    rowIndices.map((i) => before.datasets.sample[i]),
  )
  const again = await compare(fixture(a, rows), fixture(b, rows), {
    shrink: false,
  })
  assert.equal(again.first, r.first)
  assert.deepEqual(again.records[r.first], r.records[r.first])
  // Independently verify the reducer's single-deletion claim.
  for (let i = 0; i < rows.length; i++) {
    const fewer = rows.filter((_, k) => i !== k)
    const attempt = await compare(fixture(a, fewer), fixture(b, fewer), {
      maxStates: 36,
      shrink: false,
      explain: false,
    })
    assert.ok(
      attempt.first !== r.first ||
        JSON.stringify(attempt.records[r.first]) !==
          JSON.stringify(r.records[r.first]),
    )
  }
})
test('public penguin rows with an intentionally changed predicate', async () => {
  const r = await compare(...pair('penguins'), { shrink: false })
  assert.equal(r.originalRows, 344)
  assert.equal(r.different, 6)
  assert.equal(r.checked, 12)
  assert.equal(r.first, 6)
  assert.equal(r.diagnosis.trials[0].remaining, 0)
  assert.deepEqual(r.records[6].left, [
    'Species: Adelie; Penguins: 22',
    'Species: Gentoo; Penguins: 58',
  ])
})
test('matched color change and a missed geometry change', async () => {
  const a = structuredClone(simple)
  a.mark = { type: 'point', color: '#afaf42' }
  assert.equal((await compare(simple, a)).status, 'match')
  a.encoding.y.scale = { reverse: true }
  assert.equal((await compare(simple, a)).status, 'match')
})
test('field mode detects a difference hidden by rounding', async () => {
  const b = variant('datum.v + 0.001')
  assert.equal((await compare(simple, b)).status, 'match')
  assert.equal(
    (await compare(simple, b, { fields: ['x', 'n'] })).status,
    'different',
  )
  await assert.rejects(
    compare(simple, b, { fields: ['missing'] }),
    /Missing rendered datum/,
  )
})
test('default, one, two, then three changed controls, including mixed widget types', async () => {
  const params = [
    { name: 't', value: 1, bind: { input: 'range', min: 0, max: 2, step: 1 } },
    { name: 'ok', value: false, bind: { input: 'checkbox' } },
    { name: 'v1', value: 'a', bind: { input: 'radio', options: ['a', 'b'] } },
  ]
  const a = { ...simple, params },
    b = { ...variant("datum.v + (ok && t === 2 && v1==='b' ? 1 : 0)"), params }
  const r = await compare(a, b, { shrink: false })
  assert.equal(r.different, 1)
  assert.equal(r.total, '12')
  assert.equal(r.first, 11)
  assert.deepEqual(r.records[11].values, { ok: true, t: 2, v1: 'b' })
  assert.equal((await compare(a, b, { maxStates: 11 })).status, 'inconclusive')
})
test('a budgeted grid never produces a false pass', async () => {
  const [a, b] = pair('evals')
  const r = await compare(a, b, { maxStates: 35 })
  assert.equal(r.status, 'inconclusive')
  assert.equal(r.complete, false)
  const partial = await compare(a, b, { maxStates: 36, maxProbes: 1 })
  assert.equal(partial.status, 'different')
  assert.equal(partial.complete, false)
  assert.equal(partial.reduction.verified, false)
})
test('the state counter can exceed Number.MAX_SAFE_INTEGER without allocation', () => {
  const big = Array.from({ length: 16 }, (_, i) => ({
    name: 'c' + i,
    initial: 0,
    domain: Array.from({ length: 1000 }, (_, j) => j),
  }))
  assert.equal(grid(big, 2).total, '1' + '0'.repeat(48))
})
test('duplicated marks retain multiplicity', async () => {
  assert.deepEqual(counts(['a', 'a', 'b'], ['a', 'b', 'b']), [
    { label: 'a', removed: 1, added: 0 },
    { label: 'b', removed: 0, added: 1 },
  ])
  const a = fixture(simple, [
    { x: 'x', v: 1 },
    { x: 'x', v: 1 },
  ])
  const b = {
    ...a,
    transform: [
      ...a.transform,
      { aggregate: [{ op: 'max', field: 'n', as: 'n' }], groupby: ['x'] },
    ],
  }
  const r = await compare(a, b, { fields: ['x', 'n'], shrink: false })
  assert.equal(r.records[0].diff[0].removed, 1)
})
test('empty mark sets are inconclusive even with an automatic scale', async () => {
  const a = fixture(simple, [])
  assert.equal((await compare(a, a, { visuals: true })).status, 'inconclusive')
})
test('different rows, malformed inputs and unsupported controls are rejected', async () => {
  const invalid = [
    { ...simple, data: { url: 'https://example.invalid/no.csv' } },
    { ...simple, layer: [] },
    { ...simple, mark: 'line' },
    { ...simple, params: [{ name: 'p', select: 'point' }] },
    {
      ...simple,
      params: [
        {
          name: 'p',
          value: 3,
          bind: { input: 'range', min: 1, max: 4, step: 0 },
        },
      ],
    },
    {
      ...simple,
      params: [{ name: 'bad name', value: true, bind: { input: 'checkbox' } }],
    },
    {
      ...simple,
      params: [
        { name: 'p', value: 5, bind: { input: 'select', options: [2] } },
      ],
    },
    { ...simple, transform: [{ sample: 10 }] },
    variant('random()'),
    { ...simple, transform: [{ lookup: 'a' }] },
  ]
  for (const spec of invalid) assert.throws(() => normalize(spec, spec))
  await assert.rejects(
    compare(simple, fixture(simple, [...simple.data.values].reverse())),
    /same rows/,
  )
  await assert.rejects(
    compare(simple, {
      ...simple,
      params: [{ name: 'z', value: false, bind: { input: 'checkbox' } }],
    }),
    /same controls/,
  )
  await assert.rejects(compare(simple, simple, { maxStates: 0 }), /integer/)
})
test('the reduction algorithm retains exact input positions', async () => {
  const d = await reduce(
    [5, 4, 3, 2, 1],
    (xs) => xs.includes(3) && xs.includes(1),
    100,
  )
  assert.deepEqual(d.rowIndices, [2, 4])
  assert.equal(d.verified, true)
})
test('a changed field and a palette edit are distinguished', async () => {
  const a = { ...simple, mark: { type: 'point', color: '#123456' } }
  const b = {
    ...variant('datum.v+4'),
    mark: { type: 'point', color: '#228899' },
  }
  const r = await compare(a, b, { shrink: false })
  assert.deepEqual(
    r.diagnosis.trials.map((t) => t.remaining),
    [0, 1],
  )
})
test('a revert that merely moves the failure is rejected', async () => {
  const params = [{ name: 'flag', value: false, bind: { input: 'checkbox' } }]
  const spec = (op1, op2) => ({
    ...simple,
    params,
    transform: [
      { calculate: op1, as: 'prev' },
      { calculate: op2, as: 'n' },
    ],
  })
  const r = await compare(
    spec('datum.v', 'datum.prev'),
    spec('datum.v + 1', 'datum.prev - (flag ? 1 : 0)'),
    { shrink: false },
  )
  assert.equal(r.first, 0)
  assert.ok(r.diagnosis.trials.every((t) => t.remaining !== 0))
})
