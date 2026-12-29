import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as file } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { compare, gradeBenchmark, readRuns } from '../src/index.js'
import { parseRun } from '../src/runs.js'
const read = (p) => file(new URL('../' + p, import.meta.url), 'utf8')
const codes = JSON.parse(read('src/evaluation-languages.json'))
const mini = read('examples/world/mini.csv'),
  e5 = read('examples/world/e5.csv')
const langs = Object.values(JSON.parse(read('integrations/world.json'))).map(
  (m) => m.language,
)
const header = 'id,language,prediction\n'
test('the 16 parallel datasets align to the same 900 questions, labels, and official language tags', () => {
  const questions = JSON.parse(read('examples/world/questions.json'))
  const legacy = JSON.parse(read('examples/belebele/questions.json'))
  assert.equal(langs.length, 16)
  assert.deepEqual(Object.keys(questions), langs)
  const data = [parseRun(mini, 'A'), parseRun(e5, 'B')]
  for (const d of data) assert.equal(d.size, 14400)
  const english = questions.English
  for (const l of langs) {
    const q = questions[l]
    assert.equal(q.questions.length, 900)
    assert.equal(q.links.length, 488)
    assert.deepEqual(q.links, english.links)
    assert.deepEqual(
      q.questions.map((x) => x.slice(0, 2)),
      english.questions.map((x) => x.slice(0, 2)),
    )
    if (l in legacy) assert.deepEqual(q, legacy[l])
    const duplicates = []
    for (const [i, row] of q.questions.entries()) {
      assert.ok(q.passages[row[2]].length > 0)
      assert.equal(row.length, 8)
      if (new Set(row.slice(4).map((s) => s.trim())).size < 4)
        duplicates.push(i + 1)
      const lookup = (lang) =>
        JSON.stringify([
          lang,
          'Evaluation',
          'B' + String(i + 1).padStart(3, '0'),
        ])
      const label = data[0].get(lookup('English')).expected
      for (const d of data) {
        const sample = d.get(lookup(l))
        assert.equal(sample.expected, label)
        assert.equal(
          Math.max(...sample.values),
          sample.values[+sample.prediction - 1],
        )
      }
    }
    assert.deepEqual(duplicates, [402, 780])
  }
})
test('all displayed 16-language changes and counts agree with the paired trials', async () => {
  const data = readRuns(mini, e5)
  const study = JSON.parse(read('examples/world/study.json'))
  assert.equal(data.audit.tests, 14400)
  assert.equal(data.audit.groups.length, 16)
  assert.equal(data.audit.losses, study.overall.losses)
  assert.equal(data.audit.gains, study.overall.gains)
  for (const g of data.audit.groups) {
    const s = study.languages[g.language]
    assert.deepEqual(
      [g.n, g.passesA, g.passesB, g.losses, g.gains],
      [s.pairs, s.a, s.b, s.losses, s.gains],
    )
  }
  const specs = data.sources.map((s) => JSON.parse(s))
  const trace = await compare(...specs, {
    strict: true,
    explain: false,
    shrink: false,
  })
  assert.equal(trace.checked, 34)
  assert.ok(trace.complete)
  for (const r of trace.records) {
    const stats =
      r.values.language === 'All'
        ? study.overall
        : study.languages[r.values.language]
    for (const [side, hits] of [
      ['left', stats.a],
      ['right', stats.b],
    ]) {
      const rate = Number(/Pass rate: ([\d.]+)%/.exec(r[side][0])[1])
      assert.ok(Math.abs(rate - (100 * hits) / stats.pairs) < 0.006)
    }
  }
})
test('large compacted runs preserve trial weights across unequal groups and tasks', async () => {
  const sizes = [
    ['English', 'A', 12],
    ['Swedish', 'A', 5000],
    ['English', 'B', 5],
    ['Swedish', 'B', 7],
  ]
  const make = (choose) =>
    'id,language,task,expected,prediction\n' +
    sizes
      .flatMap(([l, t, size]) =>
        Array.from({ length: size }, (_, i) =>
          [i, l, t, '1', choose(l, t) ? '1' : '2'].join(','),
        ),
      )
      .join('\n')
  const result = readRuns(
    make((l) => l === 'English'),
    make((l, t) => t === 'A'),
  )
  const data = JSON.parse(result.sources[0]).datasets.sample
  assert.equal(data.length, 9)
  assert.equal(
    data.find((r) => r.language === 'All' && r.task === 'All').final,
    17 / 5024,
  )
  assert.equal(
    data.find((r) => r.language === 'All' && r.task === 'A').final,
    12 / 5012,
  )
  assert.equal(
    data.find((r) => r.language === 'English' && r.task === 'All').draft,
    12 / 17,
  )
  assert.equal(result.audit.losses, 5)
  assert.equal(result.audit.gains, 5000)
})
test('grade accepts a mix of codes and names, ignores blank predictions and rejects mismatched submissions', () => {
  const rows = langs
    .map((l, i) => 'B001,' + (i % 2 ? codes[l] : l) + ',' + (i % 2 ? 'A' : '1'))
    .join('\n')
  const outcome = gradeBenchmark(header + rows + '\nB002,es,', e5, codes)
  assert.equal(outcome.audit.groups.length, 16)
  assert.equal(outcome.audit.tests, 16)
  assert.equal(outcome.audit.benchmark.blank, 1)
  assert.equal(outcome.audit.benchmark.submitted, 17)
  assert.ok(outcome.audit.groups.every((g) => g.passesB === 1))
  assert.equal(
    gradeBenchmark(header + 'b001,zh-Hans,a', e5, codes).audit.tests,
    1,
  )
  for (const entry of [
    'B000,es,A',
    'B001,es,Q',
    'B001,en,',
    'B001,zz,1',
    'B001,es,A\nB001,Spanish,B',
    'B901,ja,D',
    'B001,es,5',
    'B001,en,A,1',
  ]) {
    assert.throws(() => gradeBenchmark(header + entry, e5, codes))
  }
})
test('grading all 14,400 E5 predictions against the same baseline yields no gains or losses', () => {
  const submitted =
    header +
    e5
      .trim()
      .split('\n')
      .slice(1)
      .map((row) => {
        const [id, l, , prediction] = row.split(',')
        return [id, codes[l], prediction].join(',')
      })
      .join('\n')
  const graded = gradeBenchmark(submitted, e5, codes)
  assert.deepEqual(
    [graded.audit.tests, graded.audit.losses, graded.audit.gains],
    [14400, 0, 0],
  )
})
test('each order experiment reuses answer identity across all four positions and the two models', () => {
  const stats = JSON.parse(read('examples/order/study.json'))
  assert.equal(stats.ids.length, 64)
  const m = JSON.parse(read('examples/world/questions.json'))
  const keys = parseRun(e5, 'E5')
  for (const stem of ['mt0-small', 'mt0-base']) {
    const rows = read('examples/order/' + stem + '.csv')
      .trim()
      .split('\n')
      .slice(1)
    assert.equal(rows.length, 4096)
    const grouped = new Map()
    for (const row of rows) {
      const [id, lang, r, gold, slot, answer, ...scores] = row.split(',')
      assert.ok(stats.ids.includes(id) && langs.includes(lang))
      assert.equal(
        gold,
        keys.get(JSON.stringify([lang, 'Evaluation', id])).expected,
      )
      assert.equal(+answer, ((+slot + +r - 1) % 4) + 1)
      assert.equal(+scores[+slot - 1], Math.max(...scores.map(Number)))
      const q = m[lang].questions[+id.slice(1) - 1]
      assert.equal(new Set(q.slice(4).map((s) => s.trim())).size, 4)
      const key = lang + '/' + id
      if (!grouped.has(key)) grouped.set(key, [])
      const group = grouped.get(key)
      assert.equal(+r, group.length)
      group.push({ slot, answer, correct: answer === gold })
    }
    assert.equal(grouped.size, 1024)
    const groups = [...grouped.values()]
    const recorded = stats.models[stem.replace('mt0', 'mT0')].overall
    assert.ok(groups.every((g) => g.length === 4))
    assert.equal(
      recorded.changed,
      groups.filter((g) => new Set(g.map((x) => x.answer)).size > 1).length,
    )
    assert.equal(
      recorded.sameSlot,
      groups.filter((g) => new Set(g.map((x) => x.slot)).size === 1).length,
    )
    assert.equal(
      recorded.allCorrect,
      groups.filter((g) => g.every((x) => x.correct)).length,
    )
    assert.equal(
      recorded.originalCorrect,
      groups.filter((g) => g[0].correct).length,
    )
  }
})
test('grade CLI compares submitted rows only and keeps individual predictions out of the report data', () => {
  const run = spawnSync(
    process.execPath,
    ['bin/plotwitness.js', 'grade', 'examples/order/submission.csv', '--json'],
    { encoding: 'utf8', cwd: fileURLToPath(new URL('../', import.meta.url)) },
  )
  assert.equal(run.status, 0, run.stderr)
  const result = JSON.parse(run.stdout)
  assert.equal(result.audit.tests, 4)
  assert.equal(result.audit.benchmark.blank, 1)
  assert.equal(result.audit.groups.length, 4)
  assert.ok(!run.stdout.includes('B828'))
})
