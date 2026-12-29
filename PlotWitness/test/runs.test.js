import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as file } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readRuns } from '../src/index.js'
import { parseRun } from '../src/runs.js'
const read = (name) =>
  file(new URL('../examples/belebele/' + name, import.meta.url), 'utf8')
const header = 'id,language,expected,prediction\n'
test('two exports align by normalized ID and language even with shuffled rows, scripts, quotes and empty predictions', () => {
  const a = header + '7,العربية,نعم,نعم\n7,Svenska,Ja,Nej\n"8,9",Svenska,Å,Å'
  const b =
    '\ufefflanguage,prediction,id,expected\nSvenska,Å,"8,9",Å\nSvenska,Ja,7,Ja\nالعربية,,7,نعم'
  const { audit, sources, details } = readRuns(a, b)
  assert.deepEqual([audit.tests, audit.losses, audit.gains], [3, 1, 1])
  assert.equal(details[0].after, '')
  assert.equal(details[1].language, 'Svenska')
  for (const val of ['نعم', '8,9', 'Nej'])
    assert.ok(!sources.join('').includes(val))
})
test('paired import refuses duplicate, unpaired, conflicting or inconsistent predictions', () => {
  const a = header + '7,English,Yes,Yes'
  for (const [b, re] of [
    [a + '\n7,English,Yes,No', /Duplicate/],
    [a + '\n8,English,Yes,No', /extra/],
    [a.replace('7', '8'), /no matching/],
    [a.replace('Yes', 'No'), /key changed/],
    [a.replace('7', ''), /Missing/],
    [a.replace('id', 'task'), /needs id/],
    [a.replace('Yes,Yes', 'Yes,Yes,No'), /column count/],
  ]) {
    assert.throws(() => readRuns(a, b), re)
  }
  const scored =
    'id,language,expected,prediction,score1,score2,score3,score4\n7,English,2,2,5,4,3,2'
  assert.throws(() => readRuns(scored, scored), /Invalid option/)
  assert.throws(() => readRuns(a, 'a'.repeat(2000001)), /2 MB/)
})
test('all 5400 predictions match their highest option scores and independently reproduce the study', () => {
  const [a, b] = ['mini.csv', 'e5.csv'].map(read)
  const { audit } = readRuns(a, b)
  const study = JSON.parse(read('study.json')),
    data = JSON.parse(read('questions.json'))
  assert.equal(audit.tests, 2700)
  assert.deepEqual([audit.losses, audit.gains], [360, 409])
  const both = [parseRun(a, 'A'), parseRun(b, 'B')]
  let mixed = 0,
    english = 0,
    wrong = 0
  for (let i = 0; i < 900; i++) {
    const id = 'B' + String(i + 1).padStart(3, '0')
    const shifts = Object.entries(data).map(([lang, items]) => {
      const row = items.questions[i],
        base = data.English,
        ref = base.questions[i]
      assert.equal(items.links[row[0]], base.links[ref[0]])
      assert.equal(row[1], ref[1])
      assert.ok(items.passages[row[2]])
      const [left, right] = both.map((map) =>
        map.get(JSON.stringify([lang, 'Evaluation', id])),
      )
      assert.equal(left.expected, right.expected)
      for (const r of [left, right])
        assert.equal(r.values.indexOf(Math.max(...r.values)) + 1, +r.prediction)
      if (
        left.prediction !== right.prediction &&
        left.prediction !== left.expected &&
        right.prediction !== right.expected
      )
        wrong++
      return (
        Number(right.prediction === right.expected) -
        Number(left.prediction === left.expected)
      )
    })
    if (shifts.includes(-1) && shifts.includes(1)) mixed++
    if (shifts[0] === 1 && shifts.includes(-1)) english++
  }
  assert.deepEqual([mixed, english, wrong], [78, 24, 644])
  assert.deepEqual(
    [study.opposite, study.englishGainOtherLoss, study.bothWrongDifferent],
    [mixed, english, wrong],
  )
  for (const g of audit.groups) {
    const s = study.languages[g.language]
    assert.deepEqual(
      [g.n, g.passesA, g.passesB, g.losses, g.gains],
      [900, s.a, s.b, s.losses, s.gains],
    )
    assert.ok(s.ci95[0] < 0 && s.ci95[1] > 0)
  }
  assert.deepEqual([study.overall.a, study.overall.b], [749, 798])
})
test('the pair command checks a real regression and ignores order', () => {
  const run = (...opts) =>
    spawnSync(
      process.execPath,
      ['bin/plotwitness.js', 'pair', ...opts, '--json'],
      { cwd: fileURLToPath(new URL('../', import.meta.url)), encoding: 'utf8' },
    )
  const a = 'examples/belebele/mini.csv',
    b = 'examples/belebele/e5.csv'
  const regression = run(a, b, '--fail-on-loss')
  assert.equal(regression.status, 1, regression.stderr)
  const r = JSON.parse(regression.stdout)
  assert.equal(r.audit.losses, 360)
  assert.equal(r.audit.gains, 409)
  assert.equal(r.gate.failed, true)
  assert.equal(run(a, a, '--fail-on-loss').status, 0)
  assert.equal(run(a).status, 2)
})
