// Preserve row order, including duplicates. A verified 1-minimum means no single
// deletion preserves the predicate. It does not imply a global minimum.
export async function reduce(rows, accept, budget) {
  let ids = rows.map((_, i) => i),
    granularity = 2,
    probes = 0
  const cache = new Map()
  async function test(list) {
    const key = list.join(',')
    if (cache.has(key)) return cache.get(key)
    if (probes >= budget) return null
    probes++
    const yes = await accept(list.map((i) => rows[i]))
    cache.set(key, yes)
    return yes
  }
  const result = (verified) => ({ rowIndices: ids, probes, verified })
  if (ids.length === 0) return result(true)
  const empty = await test([])
  if (empty === true) {
    ids = []
    return result(true)
  }
  if (empty === null) return result(false)
  while (ids.length > 1) {
    const chunk = Math.ceil(ids.length / granularity)
    let found = false
    for (let i = 0; i < ids.length; i += chunk) {
      const keep = ids.slice(0, i).concat(ids.slice(i + chunk))
      const ok = await test(keep)
      if (ok === null) return result(false)
      if (ok) {
        ids = keep
        granularity = Math.max(2, granularity - 1)
        found = true
        break
      }
    }
    if (!found) {
      if (chunk === 1) return result(true)
      granularity = Math.min(ids.length, granularity * 2)
    }
  }
  return result(true)
}
