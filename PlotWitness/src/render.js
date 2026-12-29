import { readers, position } from './position.js'
import * as vg from 'vega'
import { compile } from 'vega-lite'
import { expressionInterpreter } from 'vega-interpreter'
import { requireThat } from './controls.js'
const noFetch = {
  load: async () => {
    throw Error('External data is disabled.')
  },
  sanitize: async () => {
    throw Error('External references are disabled.')
  },
}
function fingerprint(root, fields, positions) {
  const out = []
  function walk(mark) {
    if (mark.marktype === 'group') {
      for (const item of mark.items || [])
        for (const m of item.items || []) walk(m)
    } else if (mark.role === 'mark') {
      for (const i of mark.items ?? []) {
        if (fields.length) {
          const tuple = fields.map((k) => {
            requireThat(
              Object.hasOwn(i.datum ?? {}, k) && i.datum[k] !== undefined,
              'Missing rendered datum field ' + k,
            )
            const value = i.datum[k]
            requireThat(
              value === null ||
                typeof value === 'string' ||
                typeof value === 'boolean' ||
                Number.isFinite(value),
              'Fields must contain scalar values or null.',
            )
            return value
          })
          out.push(JSON.stringify(tuple))
        } else {
          requireThat(
            typeof i.description === 'string' && i.description.length,
            'This chart has unlabeled marks. Use --fields or default Vega-Lite descriptions.',
          )
          out.push(i.description + position(i.datum, positions))
        }
      }
    }
  }
  walk(root)
  return out.sort()
}
export function counts(before, after) {
  const delta = new Map()
  for (const x of before) delta.set(x, (delta.get(x) ?? 0) - 1)
  for (const x of after) delta.set(x, (delta.get(x) ?? 0) + 1)
  return [...delta]
    .filter(([, n]) => n !== 0)
    .map(([label, n]) => ({
      label,
      removed: Math.max(-n, 0),
      added: Math.max(n, 0),
    }))
}
export function renderer(body, rows, fields, strict = false) {
  // Use disjoint records. Vega attaches identity metadata to input tuples.
  const errors = []
  const logger = vg.logger(vg.Warn)
  logger.error = (...args) => {
    errors.push(args.map((x) => String(x)).join(' '))
    return logger
  }
  let extentWarning = false
  logger.warn = (...args) => {
    if (
      /^Infinite extent for field .+: \[Infinity, -Infinity\]$/.test(
        args.join(' '),
      )
    )
      extentWarning = true
    else errors.push('Vega warning: ' + args.join(' '))
    return logger
  }
  const spec = compile(
    { ...structuredClone(body), data: { values: structuredClone(rows) } },
    { logger },
  ).spec
  for (const d of spec.data || [])
    requireThat(!d.url, 'External data is disabled.')
  const view = new vg.View(vg.parse(spec, null, { ast: true }), {
    logger,
    loader: noFetch,
    renderer: 'none',
    expr: expressionInterpreter,
  })
  function check() {
    if (errors.length) throw Error(errors.join(' | '))
    const labels = fingerprint(
      view.scenegraph().root,
      fields,
      strict ? readers(spec, view) : [],
    )
    // An empty filtered view can produce this benign scale warning.
    requireThat(
      !extentWarning || labels.length === 0,
      'Nonempty marks with an invalid scale extent.',
    )
    extentWarning = false
    return labels
  }
  return {
    async read(values) {
      for (const [name, value] of Object.entries(values))
        view.signal(name, value)
      await view.runAsync()
      return check()
    },
    async svg() {
      const html = await view.toSVG()
      check()
      return html
    },
    close: () => view.finalize(),
  }
}
export async function scan(
  pair,
  rows,
  states,
  fields,
  visuals = false,
  stop = null,
) {
  const a = renderer(pair.reference, rows, fields, pair.strict)
  let b
  try {
    b = renderer(pair.candidate, rows, fields, pair.strict)
    const results = []
    for (const state of states) {
      const left = await a.read(state.values),
        right = await b.read(state.values)
      const record = { ...state, left, right, diff: counts(left, right) }
      if (visuals) {
        record.referenceSVG = await a.svg()
        record.candidateSVG = await b.svg()
      }
      results.push(record)
      if (stop?.(record, results.length - 1)) break
    }
    return results
  } finally {
    a.close()
    b?.close()
  }
}
