import { esc } from './figure.js'
import { median } from './patterns.js'
import { number, signed } from './answer.js'

const ink = '#1c3045',
  blue = '#224f77',
  muted = '#465e73',
  rule = '#d6dfe6'
const width = (s) =>
  [...s].reduce(
    (w, c) =>
      w +
      (/[^\x00-\xff]/.test(c)
        ? 1.07
        : /[ilI1.,:| '’]/.test(c)
          ? 0.36
          : /[MW@%]/.test(c)
            ? 0.95
            : 0.61),
    0,
  )
function fit(s, n) {
  if (width(s) <= n) return s
  let value = ''
  for (const c of s) {
    if (width(value + c) > n - 1) break
    value += c
  }
  return value + '…'
}
function wrap(s, n) {
  const out = []
  while (width(s) > n) {
    const limit = fit(s, n).length - 1,
      word = s.lastIndexOf(' ', limit)
    const cut = word > limit / 2 ? word : limit
    out.push(s.slice(0, cut))
    s = s.slice(cut).trimStart()
  }
  return out.concat(s)
}
export function answerChart(p, result, standalone = false, compact = false) {
  const { lines, plan, leaders, paired } = result
  const model = plan.op === 'profile',
    rank = plan.op === 'rank'
  const value = (r) => (paired ? r.delta : r.end)
  const values = lines.map(value)
  const anchor = model ? median(values) : 0
  const lo = Math.min(anchor, ...values),
    hi = Math.max(anchor, ...values)
  const size = compact ? 406 : 960
  const start = compact ? 139 : paired ? 451 : 247,
    end = compact ? 291 : 802
  const x = (v) =>
    lo === hi
      ? (start + end) / 2
      : start + (end - start) * ((v - lo) / (hi - lo))
  const text = (x, y, s, size = 15, c = ink, align = 'start', w = 400) =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${align}" fill="${c}" font-weight="${w}">${esc(s)}</text>`
  const line = (x, y, u, v, c = rule, w = 1) =>
    `<path d="M${x} ${y}L${u} ${v}" fill="none" stroke="${c}" stroke-width="${w}"/>`
  let y = 0,
    svg = ''
  const section = (s, n, size, c, dy, weight = 400) => {
    for (const chunk of wrap(s, n)) {
      y += dy
      svg += text(16, y, chunk, size, c, 'start', weight)
    }
  }
  if (standalone) {
    y = 6
    section(
      'PlotWitness  /  ' +
        result.title +
        '  ·  ' +
        (model ? 'Isolation Forest' : 'Calculated comparison'),
      105,
      14,
      muted,
      20,
      600,
    )
    section(result.headline, 58, 23, ink, 30, 600)
    section(result.detail, 93, 15, ink, 21)
    section(
      result.scope + (p.unit && !rank && !model ? '  ·  ' + p.unit : ''),
      96,
      15,
      muted,
      22,
      600,
    )
    y += 18
  }
  // The paths show the original values and the rows below show their gaps.
  // Both share the full observed domain, including negative values.
  if ((plan.op === 'compare' || plan.op === 'trace') && lines.length > 1) {
    const vals = lines.flatMap((r) => [r.start, r.end])
    const min = Math.min(...vals),
      max = Math.max(...vals)
    const x0 = compact ? 78 : 121,
      x1 = size - (compact ? 34 : 87)
    const ys = y + 52,
      ye = ys + (compact ? 105 : 134)
    const pos = (i) => x0 + (i * (x1 - x0)) / (lines.length - 1)
    const scale = (v) =>
      min === max ? (ys + ye) / 2 : ye - (ye - ys) * ((v - min) / (max - min))
    for (const v of new Set([min, (max + min) / 2, max])) {
      const yy = scale(v)
      svg +=
        line(x0, yy, x1, yy) +
        text(x0 - 10, yy + 5, number(v), compact ? 11 : 14, muted, 'end')
    }
    for (const [k, v] of lines.entries()) {
      svg += line(pos(k), ys, pos(k), ye, '#e1e7ec')
      const w = (x1 - x0) / (lines.length - 1)
      const t =
        compact && w < 70
          ? String(k + 1)
          : fit(v.name, Math.min(compact ? 4.5 : 10, w / 16))
      svg += text(pos(k), ye + 23, t, compact ? 12 : 14, muted, 'middle', 500)
    }
    for (const [key, name, color] of [
      ['start', result.left, '#9e4325'],
      ['end', result.right, blue],
    ]) {
      const path = lines
        .map((r, i) => (i ? 'L' : 'M') + pos(i) + ' ' + scale(r[key]))
        .join(' ')
      const ref = key === 'start'
      const lx = ref ? size / 2 + 15 : 20
      svg += `<path d="M${lx} ${y + 22}h26" fill="none" stroke="${color}" stroke-width="2.8" stroke-dasharray="${ref ? '6 4' : 'none'}"/>`
      svg += text(
        lx + 34,
        y + 27,
        fit(name, compact ? 9.5 : 26),
        15,
        color,
        'start',
        600,
      )
      svg += `<path d="${path}" fill="none" stroke="${color}" stroke-width="${ref ? 3 : 2.6}" stroke-dasharray="${ref ? '6 4' : 'none'}"/>`
      for (const [i, v] of lines.entries()) {
        const xx = pos(i),
          yy = scale(v[key])
        svg += `<g><title>${esc(name + ' · ' + v.name + ' · ' + v[key])}</title>`
        svg += ref
          ? `<rect x="${xx - 6}" y="${yy - 6}" width="12" height="12" fill="white" stroke="${color}" stroke-width="2.3"/>`
          : `<circle cx="${xx}" cy="${yy}" r="5.1" fill="${color}" stroke="white" stroke-width="1.25"/>`
        svg += '</g>'
      }
    }
    y = ye + 42
  }
  const rowH = compact ? 32 : 30,
    top = y + 40,
    bottom = top + lines.length * rowH
  svg += `<rect y="${y}" width="${size}" height="40" fill="#f3f6f8"/>`
  const header = (xx, title, align = 'end', room = 12) =>
    text(xx, y + 25, fit(title, room), 14, muted, align, 600)
  svg += header(16, result.axis, 'start') + header(size - 16, result.metric)
  if (paired && !compact)
    svg +=
      header(297, result.left, 'end', 7) + header(420, result.right, 'end', 7.4)
  const tick = (v) => (model ? v.toFixed(4) : number(v))
  const axis = (v) =>
    compact && tick(v).length > 7 ? v.toExponential(1) : tick(v)
  if (lo === hi) svg += header(x(anchor), tick(anchor), 'middle')
  else {
    svg +=
      header(start, axis(lo), 'start', 15) + header(end, axis(hi), 'end', 15)
    if (x(anchor) - start > 98 && end - x(anchor) > 98)
      svg += header(x(anchor), model ? 'Median' : '0', 'middle')
  }
  for (const [k, r] of lines.entries()) {
    const yy = top + k * rowH,
      highlight = leaders.includes(r.i)
    svg += `<rect x="0" y="${yy}" width="${size}" height="${rowH}" fill="${highlight ? '#e7eff7' : k % 2 ? '#f8fafb' : '#ffffff'}"/>`
    if (highlight)
      svg += `<rect y="${yy}" width="4" height="${rowH}" fill="${blue}"/>`
  }
  for (const v of new Set([lo, hi, anchor]))
    svg += line(
      x(v),
      top,
      x(v),
      bottom,
      v === anchor ? '#758898' : '#d5e0e6',
      v === anchor ? 1.4 : 1,
    )
  for (const [k, r] of lines.entries()) {
    const yy = top + k * rowH + rowH / 2,
      u = value(r),
      highlight = leaders.includes(r.i)
    const c = paired
      ? u > 0
        ? '#00695d'
        : u < 0
          ? '#9e4325'
          : '#526478'
      : blue
    const printed = paired ? signed(u) : tick(u)
    const label =
      r.name +
      ' · ' +
      (paired
        ? result.left +
          ' ' +
          r.start +
          ' · ' +
          result.right +
          ' ' +
          r.end +
          ' · '
        : '') +
      result.metric +
      ' ' +
      u
    svg += `<g role="group" aria-label="${esc(label)}"><title>${esc(label)}</title>`
    svg += text(
      16,
      yy + 5,
      fit(r.name, compact ? 7.4 : paired ? 10.1 : 14),
      15,
      highlight ? blue : ink,
      'start',
      highlight ? 700 : 500,
    )
    if (paired && !compact) {
      svg +=
        text(297, yy + 5, number(r.start), 14, muted, 'end') +
        text(420, yy + 5, number(r.end), 14, ink, 'end')
    }
    svg += line(x(anchor), yy, x(u), yy, c, highlight ? 4 : 2.5)
    svg += `<circle cx="${x(u)}" cy="${yy}" r="${highlight ? 6 : 4.7}" fill="${c}" stroke="#fff" stroke-width="1.25"/>`
    svg +=
      text(
        size - 16,
        yy + 5,
        printed,
        printed.length > 10 ? 11 : 15,
        c,
        'end',
        600,
      ) + '</g>'
  }
  y = bottom
  svg += line(0, y, size, y)
  if (standalone) {
    y += 7
    section(result.comparison, 96, 15, ink, 22, 600)
    section(result.method, 107, 14, muted, 20)
    section(
      'Data · ' + [p.info, p.source].filter(Boolean).join(' · '),
      106,
      14,
      muted,
      20,
    )
    section(
      'Measures · ' + plan.cols.map((i) => p.columns[i]).join('  /  '),
      106,
      14,
      muted,
      20,
    )
    if (plan.rows.length)
      section(
        'Rows · ' + plan.rows.map((i) => p.rows[i].name).join(' / '),
        106,
        14,
        muted,
        20,
      )
    if (rank)
      section(
        'Positions are calculated across every plotted row.',
        106,
        14,
        muted,
        20,
      )
    section(
      'Labels may be shortened. Values are rounded for display. See the exact table in Ask the data.',
      106,
      14,
      muted,
      20,
    )
    y += 18
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${y + 1}" viewBox="0 0 ${size} ${y + 1}" font-family="Arial,sans-serif" style="font-variant-numeric:tabular-nums" role="img" aria-label="${esc(result.title + ' · ' + result.headline)}"><title>${esc(result.headline)}</title><desc>${esc(result.scope + ' · ' + result.detail + ' ' + result.method)}</desc><rect width="${size}" height="100%" fill="#fff"/>${svg}</svg>`
}
