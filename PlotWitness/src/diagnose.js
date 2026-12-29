import { same } from './same.js'
import { renderer } from './render.js'

// Try isolated reversions without mutating either supplied specification.
// Changing array lengths or adding entire channels is outside this search.
function* leaves(a, b, path = []) {
  if (same(a, b)) return
  if (
    a === null ||
    b === null ||
    typeof a !== 'object' ||
    typeof b !== 'object'
  ) {
    if (
      (a === null || typeof a !== 'object') &&
      (b === null || typeof b !== 'object')
    )
      yield { path, reference: a, candidate: b }
    return
  }
  if (
    Array.isArray(a) !== Array.isArray(b) ||
    (Array.isArray(a) && a.length !== b.length)
  )
    return
  for (const key of Object.keys(b).sort()) {
    if (
      !Object.hasOwn(a, key) ||
      ['constructor', 'prototype', '__proto__'].includes(key)
    )
      continue
    yield* leaves(a[key], b[key], [...path, key])
  }
}
export async function diagnose(pair, records, fields, cap = 12) {
  const trials = []
  let capped = false
  for (const section of ['transform', 'encoding', 'mark']) {
    if (
      !Object.hasOwn(pair.reference, section) ||
      !Object.hasOwn(pair.candidate, section)
    )
      continue
    for (const edit of leaves(
      pair.reference[section],
      pair.candidate[section],
      [section],
    )) {
      if (trials.length === cap) {
        capped = true
        break
      }
      const revised = structuredClone(pair.candidate)
      const parent = edit.path.slice(0, -1).reduce((obj, k) => obj[k], revised)
      parent[edit.path.at(-1)] = edit.reference
      let run
      try {
        run = renderer(revised, pair.rows, fields, pair.strict)
        let remaining = 0
        for (const state of records)
          if (!same(await run.read(state.values), state.left)) remaining++
        trials.push({ ...edit, remaining })
      } catch {
        trials.push({ ...edit, remaining: null })
      } finally {
        run?.close()
      }
    }
    if (capped) break
  }
  return { trials, capped }
}
