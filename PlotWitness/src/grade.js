import { csvParseRows, csvFormatRows } from 'd3-dsv'
import { parseRun, readRuns } from './runs.js'

// The supplied E5 run is the only source of answer keys. Match submitted
// predictions to the exact same translated trials before computing changes.
export function gradeBenchmark(text, referenceCsv, languageCodes) {
  if (
    typeof text !== 'string' ||
    new TextEncoder().encode(text).length > 1000000
  )
    throw Error('Use a prediction CSV no larger than 1 MB.')
  const [header, ...body] = csvParseRows(text.replace(/^\uFEFF/, ''), (r) =>
    r.length === 1 && !r[0].trim() ? null : r,
  )
  const columns = ['id', 'language', 'prediction']
  if (header?.length !== 3 || !columns.every((k) => header.includes(k)))
    throw Error('Expected only id,language,prediction.')
  if (!body.length || body.length > 14400) throw Error('Use 1 to 14,400 rows.')
  const reference = parseRun(referenceCsv, 'E5-small')
  const aliases = new Map()
  for (const { language } of reference.values()) {
    const tag = languageCodes[language]
    if (!tag) throw Error('Unknown reference language')
    for (const name of [language, tag, ...(tag === 'zh' ? ['zh-Hans'] : [])])
      aliases.set(name.toLowerCase(), language)
  }
  const input = [['id', 'language', 'expected', 'prediction']]
  const control = [input[0]]
  const seen = new Set()
  for (const [j, row] of body.entries()) {
    if (row.length !== 3)
      throw Error('Expected three columns at row ' + (j + 2))
    const [idRaw, langRaw, predRaw] = columns.map((k) =>
      row[header.indexOf(k)].trim().normalize('NFC'),
    )
    const language = aliases.get(langRaw.toLowerCase())
    const id = idRaw.toUpperCase()
    const value = predRaw.toUpperCase()
    const key = JSON.stringify([language, 'Evaluation', id])
    const match = reference.get(key)
    if (!match)
      throw Error('Unknown benchmark ID or language at row ' + (j + 2))
    if (seen.has(key)) throw Error('Duplicate prediction at row ' + (j + 2))
    seen.add(key)
    if (!value) continue
    if (!/^[A-D1-4]$/.test(value))
      throw Error('Use A–D or 1–4 at row ' + (j + 2))
    const prediction = 'ABCD'.includes(value)
      ? 'ABCD'.indexOf(value) + 1
      : value
    input.push([id, language, match.expected, prediction])
    control.push([id, language, match.expected, match.prediction])
  }
  if (input.length === 1)
    throw Error(
      'No filled predictions. Enter A–D or 1–4 in the prediction column.',
    )
  const result = readRuns(csvFormatRows(control), csvFormatRows(input))
  result.audit.benchmark = {
    reference: 'E5-small',
    submitted: body.length,
    blank: body.length + 1 - input.length,
  }
  return result
}
