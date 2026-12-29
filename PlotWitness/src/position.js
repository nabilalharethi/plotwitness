// Read the actual runtime scale and the direct numeric field behind the
// positional channel. Do not compare pixels, which would flag resized charts.
const continuous = new Set([
  'linear',
  'pow',
  'sqrt',
  'symlog',
  'log',
  'identity',
])
export function readers(spec, view) {
  let mark = spec.marks?.[0]
  while (mark?.type === 'group' && mark.marks?.length === 1)
    mark = mark.marks[0]
  const update = mark?.encode?.update || {}
  const result = []
  for (const channel of ['x', 'xc', 'x2', 'y', 'yc', 'y2']) {
    const binding = update[channel],
      axis = channel[0]
    if (binding?.scale !== axis || typeof binding.field !== 'string') continue
    const scale = view.scale(axis)
    if (!scale || !continuous.has(scale.type)) continue
    const domain = scale.domain()
    const a = domain[0],
      b = domain.at(-1)
    const dx = Math.sign(b - a) * Math.sign(scale(b) - scale(a))
    const direction =
      dx > 0
        ? axis === 'x'
          ? 'right'
          : 'down'
        : dx < 0
          ? axis === 'x'
            ? 'left'
            : 'up'
          : 'flat'
    result.push({
      channel: channel.replace('c', ''),
      field: binding.field,
      direction,
    })
  }
  return result
}
export function position(datum, items) {
  let s = ''
  for (const { channel, field, direction } of items) {
    const value = datum?.[field]
    if (Number.isFinite(value))
      s +=
        '  ·  ' +
        channel +
        '=' +
        Number(value.toPrecision(12)) +
        ' (higher ' +
        direction +
        ')'
  }
  return s
}
