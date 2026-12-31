import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { atlasData } from '../scripts/atlas.js'
import { recordedReport, validateReport } from '../research/atlas/database.js'

test('Database report reconstructs the recorded 16-language comparison', () => {
  const { models } = atlasData((path) =>
    readFileSync(new URL('../' + path, import.meta.url), 'utf8'),
  )
  const { total, questions, groups } = recordedReport(models['mT0-small'])
  assert.deepEqual(total, {
    label: 'All segments',
    n: 1024,
    both: 19,
    gain: 258,
    loss: 258,
    neither: 489,
  })
  assert.equal(questions, 64)
  assert.equal(groups.length, 16)
  assert.ok(groups.every((r) => r.n === 64))
})

test('Atlas rejects unsafe counts, impossible samples and duplicate groups', () => {
  const group = { label: 'Arabic', both: 10, gain: 2, loss: 4, neither: 6 }
  const data = {
    schema: 'plotwitness-pairs-1',
    name: 'day 2',
    questions: 12,
    groups: [group],
  }
  assert.equal(validateReport(data).total.n, 22)
  for (const invalid of [
    { questions: 0 },
    { questions: 23 },
    { groups: [group, group] },
    { groups: [] },
    ...[-1, 1.4, 1e16, '4'].map((loss) => ({ groups: [{ ...group, loss }] })),
  ]) {
    assert.throws(() => validateReport({ ...data, ...invalid }))
  }
})
