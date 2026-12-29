import { csvParseRows } from 'd3-dsv'
export const theme = {
  $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
  width: 342,
  height: 176,
  config: {
    view: { stroke: null },
    axis: {
      domain: false,
      ticks: false,
      gridColor: '#e4e6ed',
      labelFontSize: 12,
      labelColor: '#415368',
      labelPadding: 8,
      title: null,
    },
    background: '#ffffff',
  },
}
export function select(name, options) {
  return { name, bind: { input: 'select', options }, value: options[0] }
}
export function scoreChart(field, languages, tasks, models, digits = 0) {
  return {
    params: [
      select('language', ['All', ...languages]),
      select('task', ['All', ...tasks]),
    ],
    transform: [
      { filter: "language === 'All' || datum.language === language" },
      { filter: "task === 'All' || datum.task === task" },
      { calculate: 'datum.' + field, as: 'score' },
    ],
    mark: { type: 'bar', size: 84, stroke: '#222222', strokeWidth: 1 },
    encoding: {
      x: {
        field: 'model',
        type: 'nominal',
        title: 'Model',
        axis: { labelAngle: 0 },
      },
      y: {
        aggregate: 'mean',
        field: 'score',
        type: 'quantitative',
        title: 'Pass rate',
        axis: { format: '.' + digits + '%', tickCount: 5 },
        scale: { domain: [0, 1] },
      },
      color: {
        field: 'model',
        type: 'nominal',
        scale: { domain: models, range: ['#1749a1', '#c45519'] },
        legend: null,
      },
    },
  }
}

// Both inputs on a row must refer to the same trial. Only counts, never
// expected answers or predictions, are included in the exported audit.
export function summarizeScores(rows, format = 'scores') {
  const groups = new Map()
  let losses = 0,
    gains = 0
  for (const { language, task, model, final: a, draft: b } of rows) {
    const key = JSON.stringify([language, task, model])
    if (!groups.has(key))
      groups.set(key, {
        language,
        task,
        model,
        n: 0,
        passesA: 0,
        passesB: 0,
        losses: 0,
        gains: 0,
      })
    const g = groups.get(key)
    g.n++
    g.passesA += a
    g.passesB += b
    if (a > b) {
      g.losses++
      losses++
    }
    if (b > a) {
      g.gains++
      gains++
    }
  }
  const results = [...groups.values()].map((g) => ({
    ...g,
    deltaPP: (100 * (g.passesB - g.passesA)) / g.n,
  }))
  return {
    format,
    tests: rows.length,
    losses,
    gains,
    balancedGroups: results.filter((g) => g.losses > 0 && g.losses === g.gains)
      .length,
    groups: results.sort(
      (a, b) => a.deltaPP - b.deltaPP || b.losses - a.losses,
    ),
  }
}

export function importScores(text) {
  return readEvaluation(text).sources
}
const canonical = (s) => s.trim().normalize('NFC')

export function readEvaluation(text, { paired = false } = {}) {
  if (
    typeof text !== 'string' ||
    new TextEncoder().encode(text).length > (paired ? 6_000_000 : 1_000_000)
  )
    throw Error(
      paired
        ? 'Combined run exceeds 6 MB.'
        : 'Use a UTF-8 CSV of at most 1 MB.',
    )
  const [header, ...body] = csvParseRows(text.replace(/^\uFEFF/, ''), (r) =>
    r.length === 1 && !r[0].trim() ? null : r,
  )
  const answers = header?.includes('expected')
  const fields = [
    'language',
    'task',
    'model',
    ...(answers ? ['expected', 'before', 'after'] : ['final', 'draft']),
  ]
  const withID = header?.includes('id')
  if (withID) fields.push('id')
  if (
    header?.length !== fields.length ||
    !fields.every((f) => header.includes(f))
  )
    throw Error(
      'CSV header: language,task,model,final,draft or language,task,model,expected,before,after. Optional column: id.',
    )
  if (!body.length || body.length > (paired ? 20_000 : 5000))
    throw Error(
      paired ? 'Supply 1 to 20,000 pairs.' : 'Supply 1 to 5,000 score rows.',
    )
  const columns = new Map(header.map((h, i) => [h, i]))
  const languages = new Set(),
    tasks = new Set(),
    models = new Set(),
    groups = new Set(),
    ids = new Set()
  const details = []
  const rows = body.map((row, i) => {
    const record = i + 2
    if (row.length !== fields.length)
      throw Error('Expected ' + fields.length + ' fields at record ' + record)
    const get = (col) => row[columns.get(col)]
    const language = get('language').trim(),
      task = get('task').trim(),
      model = get('model').trim()
    if (
      [language, task, model].some(
        (v) => !v || v.length > 80 || /[\x00-\x1f]/.test(v),
      ) ||
      [language, task].includes('All')
    )
      throw Error(
        'Use nonempty names up to 80 characters. Reserve All for the filters. Record ' +
          record,
      )
    const id = withID ? get('id').trim() : String(record)
    const key = JSON.stringify([language, task, model, id])
    if (!id || ids.has(key))
      throw Error(
        'Supply a unique, nonempty trial id per group. Record ' + record,
      )
    ids.add(key)
    let final, draft
    if (answers) {
      const expected = canonical(get('expected'))
      if (!expected) throw Error('Missing expected answer at record ' + record)
      final = Number(canonical(get('before')) === expected)
      draft = Number(canonical(get('after')) === expected)
    } else {
      const scores = ['final', 'draft'].map((c) => get(c).trim())
      if (!scores.every((s) => /^[01]$/.test(s)))
        throw Error('Use 0 or 1 for both final and draft at record ' + record)
      ;[final, draft] = scores.map(Number)
    }
    languages.add(language)
    tasks.add(task)
    models.add(model)
    groups.add(JSON.stringify([language, task, model]))
    const score = { model, language, task, final, draft }
    if (final !== draft)
      details.push({
        ...score,
        id,
        record,
        ...(answers
          ? {
              expected: get('expected'),
              before: get('before'),
              after: get('after'),
            }
          : {}),
      })
    return score
  })
  if (answers && models.size > 2)
    throw Error('Supply answers for one or two models.')
  if (!answers && models.size !== 2)
    throw Error('Supply scores for exactly two models.')
  const views = (languages.size + 1) * (tasks.size + 1)
  if (views > 128)
    throw Error(
      'This CSV needs ' +
        views +
        ' views. Split it into groups of up to 128 views including All.',
    )
  for (const l of languages)
    for (const t of tasks)
      for (const m of models) {
        if (!groups.has(JSON.stringify([l, t, m])))
          throw Error('Missing scores for ' + [l, t, m].join(' / '))
      }
  const audit = summarizeScores(rows, answers ? 'answers' : 'scores')
  // Large runs are reduced to exact, weighted totals for every selectable view.
  // This keeps the browser chart small without losing trial-level audit details.
  const compact =
    rows.length > 5000 || (paired && JSON.stringify(rows).length > 800000)
  let plotted = rows
  if (compact) {
    plotted = []
    for (const language of ['All', ...languages])
      for (const task of ['All', ...tasks])
        for (const model of models) {
          const matches = audit.groups.filter(
            (g) =>
              g.model === model &&
              (language === 'All' || g.language === language) &&
              (task === 'All' || g.task === task),
          )
          const total = (key) => matches.reduce((v, g) => v + g[key], 0)
          const n = total('n')
          plotted.push({
            language,
            task,
            model,
            final: total('passesA') / n,
            draft: total('passesB') / n,
          })
        }
  }
  const sources = ['final', 'draft'].map((field) => {
    const spec = {
      ...theme,
      ...scoreChart(field, [...languages], [...tasks], [...models], 2),
      data: { name: 'sample' },
      datasets: { sample: plotted },
    }
    if (compact) {
      spec.transform[0].filter = 'datum.language === language'
      spec.transform[1].filter = 'datum.task === task'
    }
    const source = JSON.stringify(spec)
    if (new TextEncoder().encode(source).length > 1_000_000)
      throw Error('Generated chart exceeds 1 MB. Split the CSV.')
    return source
  })
  return {
    sources,
    details,
    audit,
  }
}
