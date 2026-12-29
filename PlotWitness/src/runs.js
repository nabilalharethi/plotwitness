import { csvParseRows, csvFormatRows } from 'd3-dsv'
import { readEvaluation } from './scores.js'

const norm = (v) => v.trim().normalize('NFC')
export function parseRun(text, side) {
  if (
    typeof text !== 'string' ||
    new TextEncoder().encode(text).length > 2_000_000
  )
    throw Error(side + ' exceeds 2 MB.')
  const [header, ...body] = csvParseRows(text.replace(/^\uFEFF/, ''), (r) =>
    r.length === 1 && !r[0].trim() ? null : r,
  )
  const required = ['id', 'language', 'expected', 'prediction']
  const scores = ['score1', 'score2', 'score3', 'score4']
  const fields = required.concat(
    header?.includes('task') ? ['task'] : [],
    header?.includes('score1') ? scores : [],
  )
  if (
    header?.length !== fields.length ||
    !fields.every((f) => header.includes(f))
  )
    throw Error(
      side +
        ' needs id,language,expected,prediction. Optional columns are task and the complete set score1 to score4.',
    )
  if (!body.length || body.length > 20_000)
    throw Error(side + ' needs 1 to 20,000 records.')
  const rows = new Map()
  for (const [i, row] of body.entries()) {
    const at = side + ' record ' + (i + 2)
    if (row.length !== fields.length)
      throw Error('Incorrect column count at ' + at)
    const get = (name) => row[header.indexOf(name)]
    const id = norm(get('id')),
      language = norm(get('language')),
      task = header.includes('task') ? norm(get('task')) : 'Evaluation'
    const expected = get('expected'),
      prediction = get('prediction')
    if (!id || !language || !task || !norm(expected))
      throw Error('Missing id, language, task or expected answer at ' + at)
    const key = JSON.stringify([language, task, id])
    if (rows.has(key))
      throw Error('Duplicate id in the same language and task at ' + at)
    const values = fields.includes('score1')
      ? scores.map((s) => (get(s).trim() === '' ? NaN : Number(get(s))))
      : null
    if (
      values &&
      (!values.every(Number.isFinite) ||
        !['1', '2', '3', '4'].includes(norm(expected)) ||
        !['1', '2', '3', '4'].includes(norm(prediction)) ||
        values[Number(norm(prediction)) - 1] !== Math.max(...values))
    )
      throw Error('Invalid option scores or prediction at ' + at)
    rows.set(key, { id, language, task, expected, prediction, values, at })
  }
  return rows
}

// Match on identity, never position. Do not silently drop coverage gaps.
export function readRuns(a, b) {
  const left = parseRun(a, 'A'),
    right = parseRun(b, 'B')
  const out = [
    ['id', 'language', 'task', 'model', 'expected', 'before', 'after'],
  ]
  for (const [key, r] of left) {
    const next = right.get(key)
    if (!next) throw Error('B has no matching item for ' + r.at)
    if (norm(r.expected) !== norm(next.expected))
      throw Error('Answer key changed between ' + r.at + ' and ' + next.at)
    out.push([
      r.id,
      r.language,
      r.task,
      'A / B',
      r.expected,
      r.prediction,
      next.prediction,
    ])
  }
  if (left.size !== right.size)
    throw Error(
      'B contains ' +
        (right.size - left.size) +
        ' extra item(s). Check the paired files.',
    )
  return readEvaluation(csvFormatRows(out), { paired: true })
}
