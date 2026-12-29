import { same } from './same.js'
export function requireThat(ok, message) {
  if (!ok) throw new Error(message)
}
export function limit(n, name, max) {
  requireThat(
    Number.isSafeInteger(n) && n >= 1 && n <= max,
    name + ' must be an integer from 1 to ' + max,
  )
  return n
}
const scalar = (x) =>
  typeof x === 'string' || typeof x === 'boolean' || Number.isFinite(x)
export function inspectSpec(spec) {
  requireThat(
    spec &&
      typeof spec === 'object' &&
      spec.mark &&
      ![
        'layer',
        'facet',
        'repeat',
        'concat',
        'hconcat',
        'vconcat',
        'spec',
      ].some((k) => k in spec),
    'Expected a single Vega-Lite unit chart.',
  )
  const type = typeof spec.mark === 'string' ? spec.mark : spec.mark.type
  requireThat(
    ['bar', 'point', 'circle', 'square', 'tick', 'text', 'rect'].includes(type),
    'Unsupported mark ' +
      type +
      '. Use bar, point, circle, square, tick, text or rect.',
  )
  requireThat(
    spec.mark.aria !== false &&
      !spec.encoding?.description &&
      !spec.mark.description,
    'Custom or disabled mark descriptions are not supported.',
  )
  requireThat(
    !['row', 'column', 'facet', 'href', 'url'].some(
      (k) => k in (spec.encoding || {}),
    ),
    'Facets, URL and link channels are unsupported.',
  )
  requireThat(
    Array.isArray(spec.params ?? []) && (spec.params?.length ?? 0) <= 16,
    'Expected at most 16 top-level parameters.',
  )
  const names = new Set()
  const controls = (spec.params ?? [])
    .map((p) => {
      requireThat(
        p &&
          typeof p.name === 'string' &&
          /^[A-Za-z_][A-Za-z0-9_]*$/.test(p.name) &&
          !['__proto__', 'constructor', 'prototype'].includes(p.name) &&
          !names.has(p.name),
        'Use distinct, simple parameter names.',
      )
      names.add(p.name)
      requireThat(
        !('select' in p) && !('expr' in p) && p.bind && scalar(p.value),
        'Use bound variable parameters with explicit scalar defaults. Brush, expression and point selections are unsupported.',
      )
      const { input, options, min, max, step = 1 } = p.bind
      let domain
      if (input === 'checkbox') domain = [false, true]
      else if (input === 'select' || input === 'radio') {
        requireThat(
          Array.isArray(options) &&
            options.length > 0 &&
            options.length <= 1000 &&
            options.every(scalar) &&
            new Set(options).size === options.length,
          'Use 1–1000 distinct scalar options for ' + p.name,
        )
        domain = options
      } else if (input === 'range') {
        requireThat(
          [min, max, step].every(Number.isSafeInteger) &&
            step > 0 &&
            max >= min &&
            (max - min) / step < 1000,
          'Ranges need safe integer bounds, positive steps and at most 1,000 stops.',
        )
        domain = Array.from(
          { length: Math.floor((max - min) / step) + 1 },
          (_, i) => min + i * step,
        )
      } else throw Error('Unsupported input for ' + p.name + ': ' + input)
      requireThat(
        domain.includes(p.value),
        'Default outside the input domain for ' + p.name,
      )
      return {
        name: p.name,
        initial: p.value,
        domain: [p.value, ...domain.filter((x) => x !== p.value)],
      }
    })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  const source = spec.data
  requireThat(
    source && !('url' in source) && !('format' in source),
    'Use inline JSON rows, or a named table in datasets. URL and formatted sources are unsupported.',
  )
  const rows = source.values ?? (source.name && spec.datasets?.[source.name])
  requireThat(
    Array.isArray(rows) &&
      rows.every((x) => x && typeof x === 'object' && !Array.isArray(x)),
    'The data must resolve to an array of records.',
  )
  const { data, datasets, ...body } = spec
  requireThat(
    !(body.transform || []).some((t) => 'lookup' in t),
    'Lookup transforms are unsupported. Supply a single joined table.',
  )
  requireThat(
    !/\b(random|now|sampleNormal|sampleUniform)\s*\(/.test(
      JSON.stringify(body),
    ) && !(body.transform || []).some((t) => 'sample' in t),
    'Remove random, clock and sample transforms to make a repeatable comparison.',
  )
  return { controls, rows, body }
}
export function normalize(a, b) {
  const ref = inspectSpec(a),
    next = inspectSpec(b)
  requireThat(
    same(ref.controls, next.controls),
    'Both charts must expose the same controls, defaults and ordered domains.',
  )
  requireThat(
    same(ref.rows, next.rows),
    'Provide the same rows in the same order in both specifications.',
  )
  return {
    controls: ref.controls,
    rows: ref.rows,
    reference: ref.body,
    candidate: next.body,
  }
}
// Lazy combinations: visit the default, each one-control change, then pairs, etc.
// No full product allocation for large grids.
export function* states(controls) {
  const defaults = Object.fromEntries(controls.map((c) => [c.name, c.initial]))
  function* step(start, left, changes) {
    if (left === 0) {
      yield { values: { ...defaults, ...changes }, changes }
      return
    }
    for (let i = start; i <= controls.length - left; i++) {
      const c = controls[i]
      for (const v of c.domain.slice(1))
        yield* step(i + 1, left - 1, { ...changes, [c.name]: v })
    }
  }
  for (let d = 0; d <= controls.length; d++) yield* step(0, d, {})
}
export function grid(controls, cap) {
  const total = controls.reduce((v, c) => v * BigInt(c.domain.length), 1n),
    visits = []
  for (const s of states(controls)) {
    visits.push(s)
    if (visits.length === cap) break
  }
  return {
    total: total.toString(),
    complete: BigInt(visits.length) === total,
    visits,
  }
}
