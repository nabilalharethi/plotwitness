import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { project, example, csv, mapTable } from '../research/studio/data.js'
import { isolationScores } from '../research/studio/patterns.js'
import { ask, answer } from '../research/studio/answer.js'
import { answerChart } from '../research/studio/answer-chart.js'

const data = JSON.parse(
  readFileSync(new URL('../site/studio.html', import.meta.url), 'utf8').match(
    /<script id="data" type="application\/json">([\s\S]*?)<\/script>/,
  )[1],
)
const p = example(data.models['mT0-small'], 'mT0-small')
const simple = (values) =>
  project({
    info: 'Example data',
    columns: values[0].map((_, i) => 'Column ' + (i + 1)),
    rows: values.map((v, i) => ({ name: 'Row ' + (i + 1), v })),
  })
const names = (q) => q.leaders.map((i) => p.rows[i].name)
test('endpoint challenges use the plotted numbers, keep all ties and preserve the original', () => {
  const snapshot = structuredClone(p)
  const original = ask(p, 'Which language improved the most?')
  assert.deepEqual(names(original), ['Swedish', 'Arabic'])
  assert.equal(original.lines[0].delta, 6)
  assert.equal(original.checks.length, 5)
  assert.equal(original.checks.filter((r) => !r.differs).length, 0)
  const challenge = ask(p, 'Does that still hold?', original)
  assert.deepEqual(names(challenge), ['French'])
  assert.equal(challenge.lines[0].delta, 8)
  assert.equal(challenge.challenge, 'Layout 2 → Layout 4')
  for (const q of [
    'Start at Layout 2',
    'What if we start with the second layout?',
    'Without Layout 1?',
    'Is that still true if we exclude the first column?',
  ])
    assert.deepEqual(ask(p, q, original).plan, challenge.plan)
  assert.deepEqual(
    ask(p, 'Show the biggest gain from Layout 4 to Layout 1').plan.cols,
    [3, 0],
  )
  assert.deepEqual(names(ask(p, 'Who dropped the most?')), [
    'Russian',
    'Turkish',
  ])
  assert.equal(ask(p, 'Why?', original).explain, true)
  assert.deepEqual(p, snapshot)
})
test('follow-up comparison gives signed gaps, reversals, exact values and single-row medians', () => {
  const a = ask(p, 'Who gained the most?')
  const b = ask(p, 'Compare them', a)
  assert.deepEqual(
    b.lines.map((l) => l.delta),
    [-5, -4, 2, -5],
  )
  const c = ask(p, 'Compare Arabic and Swedish')
  assert.equal(c.headline, 'Arabic vs Swedish')
  assert.deepEqual(
    c.lines.map((l) => l.delta),
    [5, 4, -2, 5],
  )
  assert.equal(ask(p, 'Challenge that', c).lines[0].name, 'Layout 3')
  assert.equal(ask(p, 'What about Layout 4?', c).lines[0].delta, 5)
  const d = ask(p, 'What about French?', a)
  assert.equal(d.plan.op, 'trace')
  assert.equal(d.lines[1].end, 11)
  assert.equal(d.lines[0].start, 17)
  assert.equal(
    ask(p, 'Compare it with Swedish', d).headline,
    'French vs Swedish',
  )
})
test('the model is fitted again for each omission with correct ranks and tied profiles', () => {
  const profile = ask(p, 'Which row is most unusual?')
  assert.deepEqual(names(profile), ['Swedish'])
  assert.equal(profile.lines[0].end.toFixed(4), '0.5524')
  assert.equal(profile.checks.length, 4)
  assert.equal(profile.checks.filter((c) => !c.differs).length, 1)
  for (const [j, c] of profile.checks.entries()) {
    const reduced = answer(p, c.plan)
    const expected = isolationScores(
      p.rows.map((r) => r.v.filter((_, k) => j !== k)),
    )
    for (const l of reduced.lines) assert.equal(l.end, expected[l.i])
  }
  const reduced = ask(p, 'What if we leave out Layout 1?', profile)
  assert.equal(reduced.lines[8].name, 'Swedish')
  assert.equal(reduced.headline, 'Arabic · 0.5895')
  const constant = simple(Array.from({ length: 8 }, (_, i) => [i, 4]))
  const a = ask(constant, 'outliers')
  assert.equal(a.checks.filter((c) => !!c.error).length, 1)
  assert.match(a.comparison, /1 unavailable/)
})
test('statistics respect rank direction, equal values and the actual imported groups', () => {
  const t = mapTable(
    csv('Label,Before,After\nNorth,3,7\nNorth,1,1\nSouth,4,0\nWest,-12,4'),
    0,
    [1, 2],
    true,
  )
  assert.deepEqual(
    ask(t, 'Average by column').lines.map((r) => r.end),
    [-2, 8 / 3],
  )
  assert.deepEqual(
    ask(t, 'Show the median').lines.map((r) => r.end),
    [2, 4],
  )
  assert.equal(
    ask(t, 'Which row had the highest value in After?').leaders.length,
    2,
  )
  assert.equal(ask(t, 'Who changed rank the most?').lines[0].start, 1)
  t.low = true
  assert.equal(ask(t, 'Who performed best?').headline, 'South · 0')
  assert.equal(ask(t, 'Who improved most?').headline, 'South · -4')
  assert.equal(ask(t, 'Who gained the most?').headline, 'West · +16')
  assert.equal(ask(t, 'Which row moved the most places?').lines[0].delta, 2)
  assert.throws(() => ask(t, 'Most unusual row?'), /8 plotted/)
  assert.throws(
    () => ask(t, 'Challenge this', ask(t, 'largest gain')),
    /Only one/,
  )
})
test('no change or opposite direction does not manufacture a leader', () => {
  const t = simple([
    [0, 0],
    [1, 1],
  ])
  for (const q of [
    'largest gain',
    'biggest drop',
    'what changed most?',
    'who moved the most places?',
  ])
    assert.deepEqual(ask(t, q).leaders, [])
  assert.deepEqual(
    ask(
      simple([
        [1, 0],
        [2, 1],
      ]),
      'who gained the most?',
    ).leaders,
    [],
  )
  assert.deepEqual(ask(t, 'highest in column 2').leaders, [1])
})
test('questions outside the grammar fail explicitly and leave the last result intact', () => {
  const original = ask(p, 'largest gain')
  for (const q of [
    '',
    'a'.repeat(241),
    'Who is most unusual and highest?',
    'Compare Arabic and Zulu',
    'What caused this?',
    'What about Layout 9?',
    'Calculate a p-value',
    'Who had the highest and lowest score?',
    'Compare French',
    'Where did rank and score increase?',
    'What is the percentage change?',
    'Compare French and German and Spanish',
    'Which column is significant?',
    'compare "German" and "German"',
    'Layout 4 to Layout 4',
    'Without Layout 3?',
    'compare @ #',
    'Show "<script>"',
  ])
    assert.throws(() => ask(p, q, original), q)
  assert.deepEqual(names(original), ['Swedish', 'Arabic'])
})
test('Unicode names, punctuation, escaped quotes, common words and overlapping labels are resolved literally', () => {
  const t = project({
    columns: ['År 1', 'År 2'],
    info: 'imported',
    rows: ['Paris', 'Paris Est', '東京', 'rank', 'X "Z"', 'A', 'B'].map(
      (name, i) => ({ name, v: [i, -i] }),
    ),
  })
  for (const [q, rows] of [
    ['Compare Paris Est with 東京', [1, 2]],
    ['Compare "rank" and Paris', [3, 0]],
    ['Compare A and B', [5, 6]],
    ['Compare "X ""Z""" with A', [4, 5]],
  ])
    assert.deepEqual(ask(t, q).plan.rows, rows)
  assert.deepEqual(ask(t, 'Largest gain from År 2 to År 1?').plan.cols, [1, 0])
  t.columns[0] = 'Paris'
  assert.throws(() => ask(t, 'Show Paris'), /ambiguous/)
})
test('every chart exports as inert SVG with a source and only finite coordinates', () => {
  const d = project({
    ...p,
    source: 'A & B </text><script>alert(1)</script>',
    rows: p.rows.map((r, i) => ({
      ...r,
      name: i ? r.name : '<path onload="bad">',
    })),
  })
  for (const q of [
    'highest score',
    'lowest in Layout 2',
    'average',
    'median',
    'largest drop',
    'rank movement',
    'outliers',
    'Compare Swedish with French',
    'Show Swedish',
    'biggest change',
  ]) {
    const svg = answerChart(d, ask(d, q), true)
    const dom = new JSDOM(svg, { contentType: 'image/svg+xml' })
    const doc = dom.window.document
    assert.equal(doc.querySelectorAll('script,[onload]').length, 0)
    assert.ok(doc.documentElement.textContent.includes(d.source))
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/)
    dom.window.close()
  }
})
test('maximum size tables include every other column pair once', () => {
  const p = simple(
    Array.from({ length: 40 }, (_, i) =>
      Array.from({ length: 8 }, (_, j) => (((i + j) % 3) - 1) * 1e12),
    ),
  )
  const r = ask(p, 'What changed most?')
  assert.equal(r.lines.length, 40)
  assert.equal(r.checks.length, 27)
  assert.equal(new Set(r.checks.map((x) => x.plan.cols.join(','))).size, 27)
  assert.doesNotMatch(answerChart(p, r, true), /Infinity|NaN/)
})
