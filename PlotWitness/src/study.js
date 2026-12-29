// Both report paths must omit individual question IDs and agree on every count.
export function attachStudy(study, paired, order) {
  if (
    paired.overall.n !== 14400 ||
    paired.overall.blocks !== 488 ||
    paired.slices.length !== 16
  )
    throw Error('Invalid paired coverage')
  for (const row of paired.slices.concat(paired.overall)) {
    const record = row.language ? study.languages[row.language] : study.overall
    if (
      !record ||
      record.pairs !== row.n ||
      record.a !== row.a ||
      record.b !== row.b ||
      record.losses !== row.losses ||
      record.gains !== row.gains ||
      !Number.isFinite(row.p_holm ?? row.p)
    )
      throw Error('Recompute paired.json')
    record.p = row.p
    if (row.language) record.adjustedP = row.p_holm
  }
  const { ids, waves, ...summary } = order
  const memberships = {}
  summary.waves = {}
  for (const [k, v] of Object.entries(waves)) {
    const { ids: waveIDs, ...stats } = v
    if (waveIDs.length !== 32) throw Error('Incomplete order panel')
    memberships[k] = waveIDs
    summary.waves[k] = stats
  }
  const union = new Set([...memberships.pilot, ...memberships.replication])
  if (
    ids.length !== 64 ||
    union.size !== 64 ||
    ids.some((id) => !union.has(id))
  )
    throw Error('Order sample membership differs')
  study.order = summary
  return { ids, memberships }
}
