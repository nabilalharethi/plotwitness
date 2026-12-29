import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { csvParse } from 'd3-dsv'
import { atlasData } from '../scripts/atlas.js'

const read = (name) =>
  readFileSync(new URL('../' + name, import.meta.url), 'utf8')

test('all 8,192 recorded picks agree with the Atlas payload and retain their original answer identities', () => {
  const { models, example } = atlasData(read)
  assert.equal(example.source, 'simulation')
  for (const [model, rows] of Object.entries(models)) {
    const table = new Map(
      rows.map(([l, id, key, ...answers]) => [l + id, { key, answers }]),
    )
    assert.equal(table.size, 1024)
    for (const r of csvParse(
      read('examples/order/' + model.toLowerCase() + '.csv'),
    )) {
      const row = table.get(r.language + r.id)
      assert.equal(row.key, +r.expected)
      assert.equal(row.answers[+r.rotation], +r.answer)
      assert.equal(
        row.answers[+r.rotation],
        ((+r.slot - 1 + +r.rotation) % 4) + 1,
      )
    }
    const totals = [3, 4, 5, 6].map(
      (i) => rows.filter((r) => r[2] === r[i]).length,
    )
    assert.deepEqual(
      totals,
      model === 'mT0-small' ? [277, 246, 269, 277] : [354, 352, 381, 321],
    )
  }
})

test('incomplete, duplicate or corrupted rotations stop the build', () => {
  const name = 'examples/order/mt0-small.csv'
  const lines = read(name).trim().split(/\r?\n/)
  for (const data of [
    [...lines, lines[1]],
    lines.slice(0, -1),
    lines.map((s, i) => (i === 1 ? s.replace('B006', 'wrong') : s)),
  ]) {
    assert.throws(
      () => atlasData((path) => (path === name ? data.join('\n') : read(path))),
      /Invalid|Incomplete|Conflicting/,
    )
  }
})
test('unlabelled study data cannot replace the simulated public example', () => {
  assert.throws(
    () => atlasData((p) => (p.endsWith('/example.json') ? '{}' : read(p))),
    /simulated/,
  )
})
