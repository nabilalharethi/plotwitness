import test from 'node:test'
import assert from 'node:assert/strict'
import { checkedPlan } from '../research/studio/local.js'
import { answer } from '../research/studio/answer.js'

const table = {
  columns: ['First', 'Second', 'Last'],
  rows: [
    { name: 'Å', v: [10, 8, 11] },
    { name: 'ب', v: [5, 5, 7] },
  ],
}
const valid = { op: 'gain', columns: ['Second', 'Last'], rows: [] }

test('local proposals map exact labels to the current data and calculate from the table', () => {
  const plan = checkedPlan(table, valid)
  assert.deepEqual(plan, { op: 'gain', cols: [1, 2], rows: [] })
  assert.equal(answer(table, plan).headline, 'Å · +3')
  assert.deepEqual(
    checkedPlan(table, { op: 'compare', rows: ['ب', 'Å'], columns: [] }),
    { op: 'compare', rows: [1, 0], cols: [0, 1, 2] },
  )
  assert.deepEqual(
    checkedPlan(table, { op: 'trace', rows: ['Å'], columns: ['Last'] }),
    { op: 'trace', rows: [0], cols: [2] },
  )
  assert.deepEqual(
    checkedPlan(table, { op: 'challenge', rows: [], columns: [] }),
    { op: 'challenge', rows: [], cols: [] },
  )
})

test('local plans reject invented answers, unknown operations, indices and malformed scopes', () => {
  for (const override of [
    { answer: 'Winner' },
    { code: 'alert(1)' },
    { op: 'constructor' },
    { op: 'evaluate' },
    { op: 'clarify' },
    { columns: ['First'] },
    { columns: ['First', 'First'] },
    { columns: [1, 2] },
    { columns: ['First', 'Unknown'] },
    { columns: [] },
    { columns: null },
    { rows: ['Å'] },
    { op: 'low' },
    { op: 'high', columns: [] },
    { op: 'explain' },
    { op: 'challenge' },
    { op: 'compare', rows: ['Å'] },
    { op: 'compare', rows: ['Å', 'Å'] },
    { op: 'trace', rows: ['missing'] },
    { op: 'trace', rows: ['Å', 'ب'] },
    { op: 'mean', rows: ['Å'] },
    { op: 'profile', columns: ['Last', 'Last'] },
  ])
    assert.throws(
      () => checkedPlan(table, { ...valid, ...override }),
      /Check the calculation/,
    )
})
