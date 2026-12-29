// Deterministic check of designed cases. No timing claims or model calls.
import { readFileSync } from 'node:fs'
import { compare } from '../src/index.js'
import assert from 'node:assert/strict'
const rows = []
for (const region of ['SE', 'DK'])
  for (const tier of ['free', 'pro'])
    for (const rev of [2, 3, 7]) rows.push({ region, tier, rev })
const params = ['east', 'paid', 'recent'].map((name) => ({
  name,
  value: false,
  bind: { input: 'checkbox' },
}))
const spec = {
  params,
  data: { values: rows },
  mark: { type: 'bar', color: '#5250bd' },
  transform: [
    { filter: "!east || datum.region==='SE'" },
    { filter: "!paid || datum.tier==='pro'" },
    { filter: '!recent || datum.rev>=3' },
    { calculate: 'datum.rev', as: 'n' },
  ],
  encoding: {
    x: { field: 'region', type: 'nominal' },
    y: {
      field: 'n',
      aggregate: 'sum',
      type: 'quantitative',
      axis: { format: '.0f' },
      scale: { domain: [0, 80] },
    },
  },
}
const cases = []
function mutate(name, edit, firstDepth, group = 'value') {
  const candidate = structuredClone(spec)
  edit(candidate)
  cases.push({ name, group, pair: [spec, candidate], firstDepth })
}
function formula(name, expr, depth, group) {
  mutate(name, (c) => (c.transform[3].calculate = expr), depth, group)
}
mutate('wrong aggregate', (c) => (c.encoding.y.aggregate = 'mean'), 0)
formula('currency factor', 'datum.rev * 2', 0)
mutate(
  'excluded rows',
  (c) => c.transform.push({ filter: 'datum.rev !== 2' }),
  0,
)
mutate(
  'country inversion',
  (c) => (c.transform[0].filter = "!east || datum.region==='DK'"),
  1,
)
mutate(
  'subscription filter missing',
  (c) => (c.transform[1].filter = 'true'),
  1,
)
mutate(
  'threshold boundary',
  (c) => (c.transform[2].filter = '!recent || datum.rev>3'),
  1,
)
formula('conditional discount', 'paid ? datum.rev * 0.8 : datum.rev', 1)
mutate(
  'joint exclusion',
  (c) => c.transform.push({ filter: '!(east && recent && datum.rev===7)' }),
  2,
)
formula('regional price', 'east && paid ? datum.rev + 1 : datum.rev', 2)
formula('pro threshold charge', 'paid && recent ? datum.rev + 2 : datum.rev', 2)
formula('three-way adjustment', 'east && paid && recent ? 0 : datum.rev', 3)
mutate(
  'three-way boundary',
  (c) =>
    c.transform.push({ filter: '!east || !paid || !recent || datum.rev>3' }),
  3,
)
for (const name of ['evals', 'penguins']) {
  const pair = ['reference', 'candidate'].map((t) =>
    JSON.parse(
      readFileSync(
        new URL('../examples/' + name + '/' + t + '.vl.json', import.meta.url),
      ),
    ),
  )
  cases.push({ name, group: 'value', pair, firstDepth: 2 })
}
mutate('bar color', (c) => (c.mark.color = '#2fb097'), null, 'style')
mutate('width', (c) => (c.width = 610), null, 'style')
mutate('background', (c) => (c.background = '#f4f4f4'), null, 'style')
mutate(
  'axis text size',
  (c) => (c.encoding.y.axis.labelFontSize = 16),
  null,
  'style',
)
formula('sub-rounding change', 'datum.rev + 0.0001', null, 'limit')
mutate(
  'reversed scale',
  (c) => (c.encoding.y.scale.reverse = true),
  null,
  'limit',
)
const rowsOut = []
for (const { name, group, pair, firstDepth } of cases) {
  const r = await compare(...pair, { shrink: false })
  const enhanced = await compare(...pair, {
    shrink: false,
    explain: false,
    strict: true,
  })
  assert.equal(enhanced.status, group === 'style' ? 'match' : 'different', name)
  assert.ok(r.complete && r.nonempty)
  const depth =
    r.first < 0 ? null : Object.keys(r.records[r.first].changes).length
  assert.equal(depth, firstDepth, name)
  const seen = (max) =>
    r.records.some(
      (rec) => Object.keys(rec.changes).length <= max && rec.diff.length > 0,
    )
  rowsOut.push({
    name,
    group,
    opening: seen(0),
    throughSingles: seen(1),
    all: seen(Infinity),
    strict: enhanced.different > 0,
    depth,
    differing: r.different,
    checked: r.checked,
    singleEditMatch:
      r.diagnosis?.trials.some((t) => t.remaining === 0) ?? false,
  })
}
const summary = ['value', 'style', 'limit'].map((group) => {
  const items = rowsOut.filter((x) => x.group === group)
  const stats = Object.fromEntries(
    ['opening', 'throughSingles', 'all', 'strict', 'singleEditMatch'].map(
      (k) => [k, items.filter((x) => x[k]).length],
    ),
  )
  return { group, cases: items.length, ...stats }
})
if (process.argv.includes('--json'))
  console.log(JSON.stringify({ version: 2, summary, cases: rowsOut }, null, 2))
else {
  console.table(rowsOut)
  console.table(summary)
  console.log(
    'Counts of flagged pairs, grouped by designed behavior. Read docs/RESEARCH.md for limits.',
  )
}
