export function check(s, n, label = 'Label') {
  if (
    typeof s !== 'string' ||
    !s.trim() ||
    s.trim().length > n ||
    /[\0-\x08\x0B\x0C\x0E-\x1F]/.test(s)
  )
    throw Error(`${label} must contain 1–${n} printable characters.`)
  return s.trim()
}
export function csv(text) {
  text = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n+$/, '')
  if (!text || text.length > 2e6) throw Error('Use a nonempty file under 2 MB.')
  const sep = text.split('\n')[0].includes('\t') ? '\t' : ',',
    out = []
  let row = [],
    cell = '',
    quote = false,
    closed = false
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? '\n'
    if (quote) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') {
        cell += '"'
        i++
      } else {
        quote = false
        closed = true
      }
    } else if (c === sep || c === '\n') {
      row.push(cell.trim())
      cell = ''
      closed = false
      if (row.length > 80) throw Error('Use up to 80 columns.')
      if (c === '\n') {
        if (row.length > 1 || row[0]) {
          if (out.length && row.length !== out[0].length)
            throw Error('Wrong field count on row ' + (out.length + 1))
          out.push(row)
          if (out.length > 20001) throw Error('Use up to 20,000 rows.')
        }
        row = []
      }
    } else if (c === '"' && !cell && !closed) quote = true
    else if (closed || c === '"')
      throw Error('Check quotes on row ' + (out.length + 1))
    else cell += c
  }
  if (quote) throw Error('Unclosed quote.')
  const [headers, ...rows] = out
  if (!rows.length || headers.length < 3)
    throw Error('Include headers, a label and at least two measures.')
  if (new Set(headers).size !== headers.length || headers.some((s) => !s))
    throw Error('Use unique nonempty headers.')
  return { headers, rows }
}
export const numeric = (s) =>
  /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s) &&
  Number.isFinite(+s) &&
  Math.abs(+s) <= 1e12
export function mapTable({ headers, rows }, label, metrics, combine) {
  if (
    metrics.length < 2 ||
    metrics.length > 8 ||
    new Set([label, ...metrics]).size !== metrics.length + 1
  )
    throw Error('Choose a label and 2–8 different numeric columns.')
  const groups = new Map()
  rows.forEach((row, i) => {
    const name = check(row[label], 48, 'Label in row ' + (i + 2))
    if (groups.has(name) && !combine)
      throw Error(
        'Repeated label “' +
          name +
          '”. Choose averaging or give each row a different name.',
      )
    const g = groups.get(name) || { v: metrics.map(() => 0), count: 0 }
    g.count++
    metrics.forEach((idx, j) => {
      const s = row[idx]
      if (!numeric(s))
        throw Error(
          `Row ${i + 2}, ${headers[idx]} needs a number. Remove units and check blank values.`,
        )
      g.v[j] += (Number(s) - g.v[j]) / g.count
    })
    groups.set(name, g)
    if (groups.size > 40)
      throw Error(
        'Choose up to 40 distinct labels or group observations by another column.',
      )
  })
  return project({
    columns: metrics.map((i) => headers[i]),
    rows: [...groups].map(([name, { v }]) => ({ name, v })),
    info: combine
      ? `Means by ${headers[label]} · ${rows.length} input rows`
      : `${rows.length} rows · Imported data`,
  })
}
export const kinds = ['rank', 'panels', 'change', 'matrix'],
  styles = ['coast', 'dusk', 'print']
export function clean(p) {
  if (p?.format !== 'plotwitness/figure-1')
    throw Error('Choose a saved figure project.')
  const { columns, rows, kind, style, focus, low } = p
  if (
    !Array.isArray(columns) ||
    columns.length < 2 ||
    columns.length > 8 ||
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 40
  )
    throw Error('Expected 2–8 measures and 1–40 rows.')
  const cols = columns.map((x) => check(x, 36, 'Measure name'))
  const values = rows.map(({ name, v }) => {
    if (
      !Array.isArray(v) ||
      v.length !== cols.length ||
      v.some(
        (x) =>
          typeof x !== 'number' || !Number.isFinite(x) || Math.abs(x) > 1e12,
      )
    )
      throw Error('Invalid project values.')
    return { name: check(name, 48), v }
  })
  if (
    new Set(cols).size !== cols.length ||
    new Set(values.map((r) => r.name)).size !== values.length
  )
    throw Error('Use distinct measure and row names.')
  if (
    !kinds.includes(kind) ||
    !styles.includes(style) ||
    typeof low !== 'boolean' ||
    (focus !== '' && !values.some((r) => r.name === focus))
  )
    throw Error('Invalid figure settings.')
  const opt = (s, n) => (typeof s === 'string' && !s.trim() ? '' : check(s, n))
  return {
    format: p.format,
    columns: cols,
    rows: values,
    kind,
    style,
    focus,
    low,
    title: opt(p.title, 90),
    note: opt(p.note, 150),
    source: opt(p.source, 90),
    unit: opt(p.unit, 26),
    info: check(p.info, 160),
  }
}
export function project(d) {
  return clean({
    format: 'plotwitness/figure-1',
    title: 'Comparing ' + d.columns[0] + ' and ' + d.columns.at(-1),
    source: '',
    unit: '',
    note: '',
    focus: '',
    low: false,
    style: 'coast',
    kind: d.columns.length === 2 ? 'change' : 'panels',
    ...d,
  })
}
export function ranks(rows, j, low = false) {
  const sorted = [...rows].sort(
    (a, b) =>
      (low ? 1 : -1) * (a.v[j] - b.v[j]) || a.name.localeCompare(b.name, 'en'),
  )
  const map = new Map()
  let rank = 0
  sorted.forEach((r, i) => {
    if (!i || r.v[j] !== sorted[i - 1].v[j]) rank = i + 1
    map.set(r.name, { index: i, rank })
  })
  return map
}
export function example(rows, name) {
  return project({
    rows,
    columns: ['Layout 1', 'Layout 2', 'Layout 3', 'Layout 4'],
    info: `${name} · 64 questions per language · related translations`,
    kind: 'rank',
    title: 'How answer order reshuffles the rankings',
    note: 'Each layout rotates the same four options. Follow a language across the page to see how its position changes.',
    unit: 'Correct answers',
    source: 'Belebele · PlotWitness answer-order study',
    focus: name === 'mT0-small' ? 'Arabic' : 'Swedish',
  })
}
export function fromCounts(x) {
  if (
    !['simulation', 'local'].includes(x?.source) ||
    x.protocol !== 'pw-citations-en-1' ||
    !Number.isSafeInteger(x.sessions) ||
    x.sessions < 1
  )
    throw Error('Choose a nonempty Atlas counts export or a saved figure.')
  const columns = ['Plain', 'Linked'],
    n = x.sessions
  const rows = Object.entries(x.items).map(([name, r]) => {
    const v = columns.map((k) => {
      const [a, b] = r[k]
      if (
        !Number.isSafeInteger(a) ||
        !Number.isSafeInteger(b) ||
        a < 0 ||
        b < 1 ||
        a > b ||
        b > n
      )
        throw Error(
          'Every item needs observations in both conditions. Check the assignment groups.',
        )
      return (a * 100) / b
    })
    if (r.Plain[1] + r.Linked[1] !== n) throw Error('Inconsistent item counts.')
    return { name, v }
  })
  if (rows.length !== 8 || rows.some((r) => !/^([AB])[1-4]$/.test(r.name)))
    throw Error('Expected all eight pilot items.')
  for (const k of columns)
    if (
      rows.reduce((a, r) => a + x.items[r.name][k][0], 0) !==
        x.totals[k].correct ||
      rows.reduce((a, r) => a + x.items[r.name][k][1], 0) !== 4 * n
    )
      throw Error('Item totals do not match the session summary.')
  return project({
    columns,
    rows,
    info: `${x.source === 'simulation' ? 'SIMULATED' : 'Imported'} · ${n} sessions · accuracy by item`,
    title: 'Review accuracy with and without highlighting',
    unit: 'Accuracy (%)',
    source: 'PlotWitness · ' + x.protocol,
    note: 'Each person saw each question once. The two values for a question come from different groups of reviewers.',
  })
}

// Ties keep input order. Show the tie count in the menu before a selection.
export function highlights(rows) {
  const change = (r) => r.v.at(-1) - r.v[0]
  const choices = []
  for (const [label, score] of [
    ['Largest increase', change],
    ['Largest decrease', (r) => -change(r)],
    ['Widest range', (r) => Math.max(...r.v) - Math.min(...r.v)],
  ]) {
    const best = Math.max(...rows.map(score))
    if (best <= 0) continue
    const tied = rows.filter((r) => score(r) === best)
    choices.push({ label, row: tied[0].name, count: tied.length })
  }
  return choices
}
