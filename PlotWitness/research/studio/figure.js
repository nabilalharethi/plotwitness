import { ranks } from './data.js'
const palettes = {
  coast: [
    '#fffef9',
    '#132d3d',
    '#4b6270',
    '#d3dedc',
    '#007c76',
    '#c44820',
    '#6b7b96',
    '#edf3f1',
  ],
  dusk: [
    '#102338',
    '#fffaf0',
    '#c1d5e0',
    '#344e64',
    '#43dcbd',
    '#ff9966',
    '#acc1f5',
    '#162f47',
  ],
  print: [
    '#fffcf6',
    '#231e2b',
    '#645866',
    '#dcd5cf',
    '#3159a3',
    '#a33363',
    '#70687b',
    '#f4f0e9',
  ],
}
export const names = {
  rank: 'Rank paths',
  panels: 'Small multiples',
  change: 'Change plot',
  matrix: 'Heatmap',
}
const last = (a) => a[a.length - 1]
export const fmt = (n) =>
  n !== 0 && (Math.abs(n) < 0.01 || Math.abs(n) >= 100000)
    ? n.toExponential(2)
    : String(+n.toFixed(2))
const sign = (n) => (n > 0 ? '+' : '') + fmt(n)
export const esc = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
const chars = (s) =>
  [...String(s)].reduce(
    (w, c) =>
      w +
      (/[ilI1.,:| '’]/.test(c)
        ? 0.36
        : /[^\u0000-\u02FF]/.test(c)
          ? 1.05
          : /[MW@%]/.test(c)
            ? 0.93
            : 0.62),
    0,
  )
function fit(s, n) {
  if (chars(s) <= n) return s
  let a = ''
  for (const c of s) {
    if (chars(a + c) > n - 1) break
    a += c
  }
  return a + '…'
}
function wrap(s, n) {
  const out = []
  let rest = s
  while (chars(rest) > n) {
    const limit = fit(rest, n).slice(0, -1).length
    const cut = rest.lastIndexOf(' ', limit)
    const at = cut > limit * 0.55 ? cut : limit
    out.push(rest.slice(0, at))
    rest = rest.slice(at).trimStart()
  }
  if (rest) out.push(rest)
  return out
}
function linePath(points) {
  return points
    .map(([x, y], i) => {
      if (!i) return `M${x} ${y}`
      const [a, b] = points[i - 1],
        dx = (x - a) * 0.49
      return `C${a + dx} ${b} ${x - dx} ${y} ${x} ${y}`
    })
    .join('')
}
export function figure(p) {
  const { kind, columns, rows, low, focus } = p,
    m = columns.length,
    n = rows.length
  const [paper, ink, muted, rule, up, down, still, tint] = palettes[p.style]
  const delta = (r) => last(r.v) - r.v[0]
  const color = (r) => (delta(r) > 0 ? up : delta(r) < 0 ? down : still)
  const values = rows.flatMap((r) => r.v),
    min = Math.min(...values),
    max = Math.max(...values)
  const norm = (x) => (max === min ? 0.5 : (x - min) / (max - min))
  const active = (r) => r.name === focus
  let svg = '',
    y = 0
  const T = (
    x,
    y,
    s,
    size = 16,
    c = ink,
    anchor = 'start',
    weight = 400,
    font = 'Arial, sans-serif',
    extras = '',
  ) => {
    svg += `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" text-anchor="${anchor}" font-weight="${weight}" fill="${c}" ${extras}>${esc(s)}</text>`
  }
  const add = (mark) => {
    svg += mark
  }
  const rect = (x, y, w, h, fill, r = 0, opacity = 1) =>
    add(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" opacity="${opacity}"/>`,
    )
  const dot = (x, y, r, fill, stroke = paper, sw = 1.6) =>
    add(
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`,
    )
  const stroke = (d, c = rule, w = 1, o = 1, dash = '') =>
    add(
      `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linecap="round" stroke-dasharray="${dash || 'none'}"/>`,
    )
  const ruleAt = (h) => stroke('M40 ' + h + 'H1080', rule, 1)
  const tag = (x, y, s, c = muted, a = 'start') =>
    T(x, y, s, 13, c, a, 600, 'monospace', 'letter-spacing="1.15"')
  function open(r) {
    const info =
      r.name + ' · ' + r.v.map((v, i) => columns[i] + ' ' + fmt(v)).join(' / ')
    add(`<g data-row="${rows.indexOf(r)}"><title>${esc(info)}</title>`)
  }
  function close() {
    add('</g>')
  }
  tag(40, 38, names[kind].toUpperCase(), up)
  tag(1080, 38, 'PLOTWITNESS    /    FIGURE STUDIO', muted, 'end')
  y = 93
  for (const s of wrap(p.title || 'Untitled comparison', 24)) {
    T(
      38,
      y,
      s,
      42,
      ink,
      'start',
      400,
      'Georgia, serif',
      'letter-spacing="-1.1"',
    )
    y += 48
  }
  y -= 14
  for (const s of wrap(p.note, 56)) {
    T(40, y, s, 18, muted)
    y += 25
  }
  ruleAt(y)
  y += 29
  T(40, y, fit(p.unit || 'Value', 23), 16, ink, 'start', 650)
  if (kind === 'matrix') {
    T(715, y, fmt(min), 15, muted, 'end')
    for (let i = 0; i < 8; i++)
      rect(730 + 31 * i, y - 13, 29, 14, up, 1, 0.08 + (0.92 * i) / 7)
    T(992, y, fmt(max), 15, muted)
  } else if (kind === 'change') {
    dot(535, y - 5, 6, paper, ink, 2)
    T(550, y, fit(columns[0], 13), 16)
    dot(802, y - 5, 7, ink)
    T(817, y, fit(last(columns), 15), 16)
  } else {
    for (const [i, [k, c]] of [
      ['Increase', up],
      ['Decrease', down],
      ['No change', still],
    ].entries()) {
      const x = 674 + i * 142
      stroke(`M${x} ${y - 5}h21`, c, 4, 1, i === 2 ? '3 4' : '')
      T(x + 30, y, k, 15, ink)
    }
    T(634, y, 'First to last', 15, muted, 'end')
  }
  y += 25
  const order = [...rows].sort(
    (a, b) => Math.abs(delta(b)) - Math.abs(delta(a)),
  )
  let explanation = ''
  if (kind === 'rank') {
    const maps = columns.map((_, j) => ranks(rows, j, low))
    const rowHeight = n < 10 ? 40 : 32
    const start = 214,
      span = 692
    const xs = columns.map((_, j) => start + (span * j) / (m - 1))
    const X = xs[0],
      end = last(xs)
    tag(40, y + 8, 'START')
    tag(1080, y + 8, 'FINISH', muted, 'end')
    columns.forEach((s, j) => {
      T(
        xs[j],
        y + 8,
        fit(s, Math.min(12, span / ((m - 1) * 15) - 0.45)),
        15,
        ink,
        'middle',
        650,
      )
      stroke(`M${xs[j]} ${y + 22}v${n * rowHeight}`)
    })
    y += 39
    for (let i = 0; i < n; i++)
      if (i % 2 === 0)
        rect(
          40,
          y + i * rowHeight - rowHeight / 2,
          1040,
          rowHeight,
          tint,
          0,
          0.68,
        )
    const pts = (r) =>
      xs.map((x, j) => [x, y + maps[j].get(r.name).index * rowHeight])
    const drawOrder = [...rows].sort(
      (a, b) => Number(active(a)) - Number(active(b)),
    )
    for (const r of drawOrder) {
      const curve = linePath(pts(r)),
        is = active(r)
      open(r)
      stroke(curve, paper, is ? 12 : 6.5, 0.9)
      stroke(
        curve,
        color(r),
        is ? 8 : 4.2,
        is ? 0.98 : focus ? 0.53 : 0.84,
        delta(r) === 0 ? '5 5' : '',
      )
      close()
    }
    for (const r of drawOrder) {
      const points = pts(r),
        left = points[0][1],
        right = last(points)[1]
      const is = active(r),
        w = is ? 700 : 450
      open(r)
      T(43, left + 5, maps[0].get(r.name).rank, 14, muted)
      T(X - 30, left + 5, fit(r.name, 7.5), 16, is ? color(r) : ink, 'end', w)
      T(
        end + 30,
        right + 5,
        fit(r.name, 7.5),
        16,
        is ? color(r) : ink,
        'start',
        w,
      )
      T(1078, right + 5, last(maps).get(r.name).rank, 14, muted, 'end')
      for (const [j, [x, h]] of points.entries()) {
        const value = fmt(r.v[j]),
          wide = chars(value) > 1.65
        if (wide) {
          const box = Math.min(88, Math.ceil(chars(value) * 13) + 14)
          rect(x - box / 2, h - 12, box, 24, is ? ink : paper, 6)
          rect(x - box / 2, h - 12, box, 2, color(r))
        } else
          dot(x, h, is ? 14 : 12, is ? ink : paper, color(r), is ? 2.8 : 1.75)
        T(x, h + 4.4, value, wide ? 12 : 13, is ? paper : ink, 'middle', 650)
      }
      close()
    }
    y += n * rowHeight - 3
    explanation = `${low ? 'Lowest' : 'Highest'} value ranks first. Values appear on the paths. Ties share a rank and are arranged by name.`
  } else if (kind === 'panels') {
    const cols = n < 3 ? n : m > 5 ? 3 : 4
    const width = 1040 / cols,
      h = 155,
      plotW = width - 45
    order.forEach((r, i) => {
      const x = 40 + (i % cols) * width,
        top = y + Math.floor(i / cols) * h
      const points = r.v.map((v, j) => [
        x + 20 + (j * plotW) / (m - 1),
        top + 110 - 62 * norm(v),
      ])
      open(r)
      if (active(r)) rect(x, top, width - 6, h - 5, tint, 5)
      stroke(
        `M${x + 3} ${top}h${width - 14}`,
        active(r) ? color(r) : rule,
        active(r) ? 3 : 1,
      )
      T(
        x + 10,
        top + 25,
        fit(r.name, (width - 114) / 17),
        17,
        ink,
        'start',
        600,
      )
      T(x + width - 18, top + 25, sign(delta(r)), 15, color(r), 'end', 650)
      for (const offset of [48, 79, 110])
        stroke(`M${x + 20} ${top + offset}h${plotW}`, rule, 1, 0.83, '2 4')
      const d = points
        .map(([a, b], j) => (j ? 'L' : 'M') + a + ' ' + b)
        .join('')
      stroke(d, color(r), 3.2)
      points.forEach(([a, b], j) =>
        dot(a, b, 4.4, j === 0 ? paper : color(r), color(r), 1.8),
      )
      T(x + 12, top + 137, fmt(r.v[0]), 14, muted)
      T(x + width - 18, top + 137, fmt(last(r.v)), 14, muted, 'end')
      close()
    })
    y += Math.ceil(n / cols) * h + 3
    explanation = `Shared vertical scale ${fmt(min)} to ${fmt(max)}. Sorted by absolute change. Read left to right from ${columns.join(' → ')}.`
  } else if (kind === 'change') {
    const x0 = 288,
      span = 626
    const a = order.flatMap((r) => [r.v[0], last(r.v)])
    const lo = Math.min(...a),
      hi = Math.max(...a),
      equal = hi === lo
    const X = (v) => x0 + span * (equal ? 0.5 : (v - lo) / (hi - lo))
    const height = 42
    for (let j = 0; j <= (equal ? 0 : 4); j++) {
      const v = lo + ((hi - lo) * j) / 4,
        x = X(v)
      T(x, y + 12, fmt(v), 14, muted, 'middle')
      stroke(`M${x} ${y + 21}v${height * n}`, rule, 1)
    }
    tag(1080, y + 12, 'CHANGE', muted, 'end')
    y += 44
    for (const r of order) {
      const x = X(r.v[0]),
        z = X(last(r.v)),
        c = color(r)
      open(r)
      if (active(r)) rect(40, y - 19, 1040, 38, tint, 3)
      T(48, y + 5, fit(r.name, 12), 17, ink, 'start', active(r) ? 700 : 450)
      stroke(`M${x} ${y}H${z}`, c, 4.6)
      dot(x, y, 8, paper, c, 2.4)
      dot(z, y, x === z ? 4 : 7, c)
      T(1077, y + 6, sign(delta(r)), 17, c, 'end', 650)
      close()
      y += height
    }
    explanation = `Change = ${last(columns)} minus ${columns[0]}. ${m > 2 ? 'Only the outer columns are shown. ' : ''}Rows are ordered by absolute change.`
  } else {
    const w = 780 / m
    columns.forEach((k, i) =>
      T(
        298 + (i + 0.5) * w,
        y + 12,
        fit(k, (w - 5) / 15),
        15,
        ink,
        'middle',
        600,
      ),
    )
    y += 25
    for (const r of rows) {
      open(r)
      T(40, y + 24, fit(r.name, 14), 16, ink, 'start', active(r) ? 700 : 450)
      if (active(r)) rect(284, y, 4, 36, ink)
      r.v.forEach((v, j) => {
        const x = 298 + j * w,
          t = norm(v),
          alpha = 0.065 + 0.935 * t
        rect(x, y, w - 3, 36, up, 2, alpha)
        T(
          x + (w - 3) / 2,
          y + 24,
          fmt(v),
          14,
          alpha > 0.64 ? paper : ink,
          'middle',
          650,
        )
      })
      close()
      y += 39
    }
    explanation =
      'A single scale covers the whole table. Stronger color indicates a larger value. Rows follow the input order.'
  }
  const chosen = rows.find((r) => r.name === focus)
  if (chosen) {
    // Keep the focus linked to the active scales in both the editor and exports.
    const msg =
      chosen.name +
      '    /    ' +
      chosen.v.map(fmt).join('  →  ') +
      '    /    Change ' +
      sign(delta(chosen))
    const lines = wrap(msg, 55)
    const h = lines.length * 24 + 24
    rect(40, y, 1040, h, tint, 3)
    rect(40, y, 5, h, color(chosen))
    for (const [i, s] of lines.entries())
      T(60, y + 30 + i * 24, s, 17, ink, 'start', 600)
    y += h
    if (kind === 'rank') {
      const place = (j) => {
        const rank = ranks(rows, j, low).get(chosen.name).rank
        const tied = rows.filter((r) => r.v[j] === chosen.v[j]).length > 1
        return (tied ? 'joint ' : '') + 'rank ' + rank
      }
      const text =
        chosen.name +
        ' went from ' +
        place(0) +
        ' in ' +
        columns[0] +
        ' to ' +
        place(m - 1) +
        ' in ' +
        last(columns) +
        '.'
      for (const s of wrap(text, 66)) {
        T(40, y + 21, s, 15, ink)
        y += 21
      }
    }
    y += 7
  }
  for (const s of wrap(explanation, 70)) {
    T(40, y + 15, s, 14, muted)
    y += 20
  }
  y += 14
  ruleAt(y)
  y += 27
  for (const s of wrap(
    [p.source, p.info].filter(Boolean).join('   ·   '),
    70,
  )) {
    T(40, y, s, 14, muted)
    y += 19
  }
  y += 15
  return {
    height: y,
    width: 1120,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="${y}" viewBox="0 0 1120 ${y}" role="img" aria-label="${esc(p.title || names[kind])}"><title>${esc(p.title || names[kind])}</title><desc>${esc([p.info, columns.join(', '), explanation].join(' · '))}</desc><rect width="100%" height="100%" fill="${paper}"/>${svg}</svg>`,
  }
}
