import { diagnose } from './diagnose.js'
import { same } from './same.js'
import { normalize, grid, limit, requireThat } from './controls.js'
import { scan } from './render.js'
import { reduce } from './reduce.js'

export async function compare(reference, candidate, options = {}) {
  const {
    maxStates = 128,
    maxProbes = 512,
    explain = true,
    fields = [],
    visuals = false,
    shrink = true,
    strict = false,
  } = options
  limit(maxStates, 'maxStates', 4096)
  limit(maxProbes, 'maxProbes', 5000)
  requireThat(
    Array.isArray(fields) &&
      fields.every((f) => typeof f === 'string' && f.length > 0),
    'fields must be a list of names.',
  )
  const pair = normalize(reference, candidate)
  requireThat(
    typeof strict === 'boolean' && (!strict || !fields.length),
    'Use either --strict or --fields, separately.',
  )
  pair.strict = strict
  const { controls, rows } = pair
  const { total, complete, visits } = grid(controls, maxStates)
  const records = await scan(pair, rows, visits, fields, visuals)
  const first = records.findIndex((x) => x.diff.length > 0)
  const different = records.filter((x) => x.diff.length).length
  const nonempty = records.some((x) => x.left.length || x.right.length)
  const status = different
    ? 'different'
    : !complete || !nonempty
      ? 'inconclusive'
      : 'match'
  const result = {
    version: 2,
    strict,
    status,
    controls,
    fields,
    originalRows: rows.length,
    total,
    complete,
    nonempty,
    checked: records.length,
    different,
    first,
    records,
  }
  if (first === -1) return result
  if (explain) result.diagnosis = await diagnose(pair, records, fields)
  if (!shrink) return result
  const witness = records[first],
    prefix = visits.slice(0, first + 1)
  // Keep BOTH complete failing outputs. Every earlier state must still agree.
  const valid = async (proposed) => {
    const trial = await scan(
      pair,
      proposed,
      prefix,
      fields,
      false,
      (r, i) => i < first && r.diff.length !== 0,
    )
    const last = trial.at(-1)
    return (
      trial.length === prefix.length &&
      same(last.left, witness.left) &&
      same(last.right, witness.right)
    )
  }
  const detail = await reduce(rows, valid, maxProbes)
  const small = detail.rowIndices.map((i) => rows[i])
  requireThat(
    await valid(small),
    'Reduced example failed replay. Check chart determinism.',
  )
  result.reduction = { ...detail, rows: small }
  return result
}
export function fixture(spec, rows) {
  const { datasets, data, ...body } = spec
  return { ...body, data: { values: structuredClone(rows) } }
}
