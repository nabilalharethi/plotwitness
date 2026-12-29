import { scoreChart, theme, select } from '../src/scores.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const file = (name) =>
  fileURLToPath(new URL('../examples/' + name, import.meta.url))
function pair(dir, rows, baseline, candidate) {
  for (const [name, body] of [
    ['reference', baseline],
    ['candidate', candidate],
  ]) {
    const spec = {
      ...theme,
      ...body,
      datasets: { sample: rows },
      data: { name: 'sample' },
    }
    writeFileSync(
      file(dir + '/' + name + '.vl.json'),
      JSON.stringify(spec, null, 0) + '\n',
    )
  }
}
// Within each pair, the two languages exchange success counts between tasks.
// Draft scores swap those counts back. Every marginal rate is preserved.
// Four equal-count pairs serve as negative controls. All scores are invented.
const languages = Object.keys(
  JSON.parse(
    readFileSync(new URL('../src/evaluation-languages.json', import.meta.url)),
  ),
)
const rates = [
  [9, 6],
  [10, 5],
  [9, 5],
  [9, 7],
  [7, 7],
  [8, 8],
  [10, 5],
  [9, 6],
  [9, 7],
  [9, 5],
  [6, 6],
  [9, 9],
  [9, 6],
  [10, 5],
  [9, 6],
  [10, 5],
]
if (rates.length * 2 !== languages.length)
  throw Error('Provide success counts for every language pair')
const rows = []
for (const [i, language] of languages.entries()) {
  const counts = rates[Math.floor(i / 2)]
  for (const [k, task] of ['Support', 'Search'].entries()) {
    const side = (i + k) % 2
    for (const model of ['Cedar', 'Reed']) {
      for (let j = 0; j < 10; j++)
        rows.push({
          model,
          language,
          task,
          final: +(j < (model === 'Cedar' ? 8 : counts[side])),
          draft: +(j < (model === 'Cedar' ? 8 : counts[1 - side])),
        })
    }
  }
}
writeFileSync(
  file('evals/scores.csv'),
  [
    'language,task,model,final,draft',
    ...rows.map((r) =>
      [r.language, r.task, r.model, r.final, r.draft].join(','),
    ),
  ].join('\n') + '\n',
)
const grade = (field) =>
  scoreChart(field, languages, ['Support', 'Search'], ['Cedar', 'Reed'])
pair('evals', rows, grade('final'), grade('draft'))
// The supplied public CSV uses simple unquoted scalar fields.
const [header, ...lines] = readFileSync(file('penguins/penguins.csv'), 'utf8')
  .trim()
  .split(/\r?\n/)
const keys = header.split(',')
const sample = lines.map((row) =>
  Object.fromEntries(
    row
      .split(',')
      .map((v, i) => [
        keys[i],
        v === 'NA' ? null : Number.isFinite(+v) ? +v : v,
      ]),
  ),
)
const penguins = (op) => ({
  params: [
    select('island', ['All', 'Biscoe', 'Dream', 'Torgersen']),
    select('sex', ['All', 'female', 'male']),
  ],
  transform: [
    {
      filter:
        "island === 'All' ? (sex === 'All' || datum.sex === sex) : sex === 'All' ? datum.island === island : (datum.island === island " +
        op +
        ' datum.sex === sex)',
    },
  ],
  mark: { type: 'bar', color: '#1749a1', size: 64, cornerRadiusEnd: 5 },
  encoding: {
    x: {
      field: 'species',
      type: 'nominal',
      title: 'Species',
      scale: { domain: ['Adelie', 'Chinstrap', 'Gentoo'] },
      axis: { labelAngle: 0 },
    },
    y: {
      aggregate: 'count',
      type: 'quantitative',
      title: 'Penguins',
      scale: { domain: [0, 180] },
    },
  },
})
pair('penguins', sample, penguins('&&'), penguins('||'))

// Both of these pairs have identical formatted mark descriptions.
const measurement = [
  { site: 'North', reading: 41.16 },
  { site: 'South', reading: 67.32 },
  { site: 'West', reading: 23.1 },
]
function sensor(reverse, expression) {
  return {
    mark: { type: 'bar', color: '#1749a1', cornerRadiusEnd: 4, size: 55 },
    transform: [{ calculate: expression, as: 'value' }],
    encoding: {
      x: { field: 'site', type: 'nominal', axis: { labelAngle: 0 } },
      y: {
        field: 'value',
        type: 'quantitative',
        title: 'Reading',
        scale: { domain: [0, 80], reverse },
        axis: { format: '.0f', tickCount: 5 },
      },
    },
  }
}
pair(
  'axis',
  measurement,
  sensor(false, 'datum.reading'),
  sensor(true, 'datum.reading'),
)
pair(
  'precision',
  measurement,
  sensor(false, 'datum.reading'),
  sensor(false, 'datum.reading + 0.12'),
)

// A fixed set of synthetic, case-sensitive classification labels. Each trial
// has one expected string. The first eight languages swap one hit and miss.
const tags = [
  ['Ja', 'Nej'],
  ['Yes', 'No'],
  ['نعم', 'لا'],
  ['Sí', 'No'],
  ['是', '否'],
  ['हाँ', 'नहीं'],
  ['Oui', 'Non'],
  ['Ja', 'Nein'],
  ['Sim', 'Não'],
  ['はい', 'いいえ'],
  ['হ্যাঁ', 'না'],
  ['Да', 'Нет'],
  ['예', '아니요'],
  ['Sì', 'No'],
  ['Ya', 'Tidak'],
  ['Evet', 'Hayır'],
  ['Ja', 'Nej'],
  ['Ja', 'Nei'],
  ['Kyllä', 'Ei'],
  ['Ja', 'Nee'],
  ['Tak', 'Nie'],
  ['Так', 'Ні'],
  ['ہاں', 'نہیں'],
  ['بله', 'خیر'],
  ['Có', 'Không'],
  ['ใช่', 'ไม่'],
  ['Oo', 'Hindi'],
  ['Ndiyo', 'Hapana'],
  ['ஆம்', 'இல்லை'],
  ['כן', 'לא'],
  ['Ya', 'Tidak'],
  ['ਹਾਂ', 'ਨਹੀਂ'],
]
const answers = ['id,language,task,model,expected,before,after']
for (const [i, language] of languages.entries()) {
  const [yes, no] = tags[i]
  for (const [j, expected] of [yes, no, no, yes].entries()) {
    const before = j === 1 ? yes : expected
    const after = i < 8 && j < 2 ? no : before
    answers.push(
      [
        language.slice(0, 3) + '-' + (j + 1),
        language,
        'Classification',
        'Cedar',
        expected,
        before,
        after,
      ].join(','),
    )
  }
}
const csv = answers.join('\n') + '\n'
writeFileSync(file('answers/labels.csv'), csv)
const { readEvaluation } = await import('../src/scores.js')
const { sources } = readEvaluation(csv)
for (const [i, side] of ['reference', 'candidate'].entries())
  writeFileSync(file('answers/' + side + '.vl.json'), sources[i] + '\n')

// Frozen benchmark predictions are separate from synthetic fixtures.
const { readRuns } = await import('../src/runs.js')
const { readFileSync: loadRun, writeFileSync: writeSpec } = await import(
  'node:fs'
)
const folder = new URL('../examples/belebele/', import.meta.url)
const runs = readRuns(
  ...['mini', 'e5'].map((m) => loadRun(new URL(m + '.csv', folder), 'utf8')),
)
for (const [i, name] of ['reference', 'candidate'].entries())
  writeSpec(new URL(name + '.vl.json', folder), runs.sources[i] + '\n')
const qaFolder = new URL('../examples/qa/', import.meta.url)
const qaRuns = readRuns(
  ...['mt0-small', 'mt0-base'].map((m) =>
    loadRun(new URL(m + '.csv', qaFolder), 'utf8'),
  ),
)
for (const [i, name] of ['reference', 'candidate'].entries())
  writeSpec(new URL(name + '.vl.json', qaFolder), qaRuns.sources[i] + '\n')

// A first checkout always includes the full world runs.
const worldFolder = new URL('../examples/world/', import.meta.url)
const worldRuns = readRuns(
  ...['mini', 'e5'].map((m) =>
    loadRun(new URL(m + '.csv', worldFolder), 'utf8'),
  ),
)
;['reference', 'candidate'].forEach((name, i) =>
  writeSpec(
    new URL(name + '.vl.json', worldFolder),
    worldRuns.sources[i] + '\n',
  ),
)
const codes = JSON.parse(
  loadRun(new URL('../src/evaluation-languages.json', import.meta.url), 'utf8'),
)
const template = ['id,language,prediction']
for (const name of Object.keys(
  JSON.parse(loadRun(new URL('questions.json', worldFolder), 'utf8')),
)) {
  if (!codes[name]) throw Error('Missing language tag for ' + name)
  for (let i = 1; i <= 900; i++)
    template.push('B' + String(i).padStart(3, '0') + ',' + codes[name] + ',')
}
writeSpec(new URL('template.csv', worldFolder), template.join('\n') + '\n')
