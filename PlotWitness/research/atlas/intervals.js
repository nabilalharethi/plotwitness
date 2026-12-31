import { csvParseRows } from 'd3-dsv'

export const draws = 5000
export const seed = 1729

export function readPairs(text) {
  if (typeof text !== 'string' || text.length > 1_000_000)
    throw Error('Use a CSV up to 1 MB.')
  const [header, ...body] = csvParseRows(text.replace(/^\uFEFF/, '').trim())
  if (header?.length !== 4 || header.join(',') !== 'case,question,before,after')
    throw Error('Use the columns case,question,before,after in that order.')
  if (!body.length || body.length > 20000) throw Error('Use 1 to 20,000 pairs.')
  const seen = new Set()
  return body.map((fields, i) => {
    const [key, id, a, b] = fields.map((x) => x.trim())
    if (
      fields.length !== 4 ||
      !key ||
      !id ||
      seen.has(key) ||
      !/[01]/.test(a) ||
      !/[01]/.test(b) ||
      a.length !== 1 ||
      b.length !== 1 ||
      key.length > 120 ||
      id.length > 120
    )
      throw Error(
        'Check record ' +
          (i + 2) +
          '. Use unique case IDs, question IDs and two 0 or 1 scores.',
      )
    seen.add(key)
    return { id, a: +a, b: +b }
  })
}

// Keep each source question together across translations and both layouts.
// Recompute the case-weighted ratio on every draw, including unequal clusters.
export function estimate(pairs) {
  const groups = new Map()
  let gain = 0,
    loss = 0,
    both = 0
  for (const { id, a, b } of pairs) {
    if (!id || ![0, 1].includes(a) || ![0, 1].includes(b))
      throw Error('Expected binary paired outcomes.')
    const group = groups.get(id) || { n: 0, delta: 0, flips: 0 }
    group.n++
    group.delta += b - a
    group.flips += +(a !== b)
    groups.set(id, group)
    gain += +(a < b)
    loss += +(a > b)
    both += a * b
  }
  const blocks = [...groups]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, v]) => v)
  const k = groups.size,
    n = pairs.length
  if (k < 1 || k > 2000) throw Error('Use 1 to 2,000 source questions.')
  const delta = [],
    flips = []
  let state = seed
  if (k >= 10) {
    for (let b = 0; b < draws; b++) {
      let total = 0,
        d = 0,
        f = 0
      for (let j = 0; j < k; j++) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        const cluster = blocks[Math.floor((state / 4294967296) * k)]
        total += cluster.n
        d += cluster.delta
        f += cluster.flips
      }
      delta.push((100 * d) / total)
      flips.push((100 * f) / total)
    }
  }
  const sorted = (a, b) => a - b
  return {
    n,
    k,
    gain,
    loss,
    both,
    delta: delta.sort(sorted),
    flips: flips.sort(sorted),
    change: (100 * (gain - loss)) / n,
    rate: (100 * (gain + loss)) / n,
  }
}

export function bounds(sorted, level) {
  if (![90, 95, 99].includes(level))
    throw Error('Unsupported confidence level.')
  if (!sorted.length || sorted[0] === sorted.at(-1)) return null
  const percentile = (t) => {
    const i = t * (sorted.length - 1)
    return (
      sorted[Math.floor(i)] +
      (i % 1) * (sorted[Math.ceil(i)] - sorted[Math.floor(i)])
    )
  }
  const tail = (100 - level) / 200
  return [percentile(tail), percentile(1 - tail)]
}
