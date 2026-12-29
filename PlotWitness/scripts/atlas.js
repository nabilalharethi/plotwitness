import { csvParse } from 'd3-dsv'

// Only the stable option identifiers enter the visualization. No source passages,
// participant responses or local database files are part of the static build.
export function atlasData(read) {
  const { languages, questions } = JSON.parse(read('examples/order/study.json'))
  const models = {}
  let common
  for (const model of ['mT0-small', 'mT0-base']) {
    const raw = csvParse(read('examples/order/' + model.toLowerCase() + '.csv'))
    const records = new Map()
    for (const r of raw) {
      const key = r.language + '/' + r.id
      const pos = Number(r.rotation)
      if (
        !languages.includes(r.language) ||
        !/^B\d{3}$/.test(r.id) ||
        !/^[0-3]$/.test(r.rotation) ||
        ![r.answer, r.slot, r.expected].every((v) => /^[1-4]$/.test(v)) ||
        ((Number(r.slot) + pos - 1) % 4) + 1 !== Number(r.answer)
      )
        throw Error('Invalid answer rotation for ' + key)
      const row = records.get(key) ?? [r.language, r.id, +r.expected]
      if (row[2] !== +r.expected || row[3 + pos])
        throw Error('Conflicting rotation for ' + key)
      row[3 + pos] = +r.answer
      records.set(key, row)
    }
    const ids = [...new Set(raw.map((r) => r.id))].sort()
    if (ids.length !== questions || languages.length !== 16 || questions !== 64)
      throw Error('Unexpected answer-order sample')
    models[model] = languages.flatMap((lang) =>
      ids.map((id) => {
        const row = records.get(lang + '/' + id)
        if (!row || row.filter(Boolean).length !== 7)
          throw Error('Incomplete rotation')
        return row
      }),
    )
    const check = JSON.stringify(models[model].map((row) => row.slice(0, 3)))
    if (common && common !== check)
      throw Error('Models have different case keys')
    common = check
  }
  const bank = JSON.parse(read('python/plotwitness/study.json'))
  const example = JSON.parse(read('research/atlas/example.json'))
  if (example.source !== 'simulation' || example.protocol !== bank.protocol)
    throw Error('Expected the simulated study fixture')
  return {
    models,
    languages,
    example,
    questions: Object.fromEntries(bank.items.map((r) => r.slice(0, 2))),
  }
}
