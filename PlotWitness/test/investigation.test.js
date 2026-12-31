import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import {
  investigate,
  starter,
  reportHTML,
  investigationPayload,
} from '../research/studio/investigation.js'

const p = {
  columns: ['A', 'B', 'C', 'Unused'],
  rows: [
    { name: 'North', v: [10, 14, 19, 77777] },
    { name: 'West', v: [13, 10, 16, 77777] },
    { name: 'South', v: [0, 1, -1, 77777] },
  ],
  low: false,
  source: 'Internal',
  info: 'Sample',
  unit: 'cases',
}
const first = { op: 'gain', cols: [1, 2], rows: [] }
const second = { op: 'gain', cols: [0, 2], rows: [] }
const loss = { ...first, op: 'loss' }

test('The review payload exposes labels and baseline only', () => {
  const body = investigationPayload(p, 'What about another baseline?', first)
  assert.deepEqual(body.baseline, { op: 'gain', columns: ['B', 'C'], rows: [] })
  assert.deepEqual(Object.keys(body), [
    'task',
    'question',
    'columns',
    'rows',
    'baseline',
  ])
  assert.deepEqual(body.rows, ['North', 'West', 'South'])
  assert.doesNotMatch(JSON.stringify(body), /77777|Internal|cases/)
})
test('The report cites alternate outcomes and preserves the reviewed calculations', () => {
  const run = investigate(p, [first, second, loss])
  assert.match(run.summary, /West · \+6 \[1\]/)
  assert.match(run.summary, /Different outcome.+North · \+9 \[2\]/)
  assert.match(run.summary, /South · -2 \[3\]/)
  assert.throws(() => investigate(p, [first, first]))
  assert.throws(() => investigate(p, [first]))
  assert.throws(() => investigate(p, [first, second, { op: 'explain' }]))
})
test('A small table can run a complete local investigation and show ties', () => {
  const tiny = {
    columns: ['First', 'Second'],
    rows: [
      { name: 'a', v: [1, 2] },
      { name: 'b', v: [4, 5] },
    ],
  }
  const s = starter(tiny)
  const result = investigate(tiny, s.plans)
  assert.equal(result.results.length, 2)
  assert.match(result.summary, /tie/)
  assert.match(result.summary, /No row decreases/)
})
test('Downloads escape untrusted labels and questions, omit unused columns and contain no executable code', () => {
  const q = '<script>no</script>',
    source = '<img src="url">'
  const run = {
    ...investigate(p, [first, second]),
    question: q,
    source,
    proposed: [first, loss],
  }
  const html = reportHTML(p, run)
  const d = new JSDOM(html).window.document
  assert.equal(d.querySelectorAll('script,img,iframe,[src]').length, 0)
  assert.equal(d.querySelector('h1').textContent, q)
  assert.equal(d.querySelectorAll('section').length, 2)
  assert.equal(d.querySelectorAll('svg').length, 2)
  assert.match(d.body.textContent, /Largest decrease/)
  assert.equal(d.querySelectorAll('a[href^="#"]').length, 3)
  assert.doesNotMatch(d.body.textContent, /77777|Unused/)
  assert.match(d.querySelector('section').textContent, /West10166/)
})
