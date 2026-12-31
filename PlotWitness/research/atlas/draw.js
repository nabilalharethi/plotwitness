import { database } from './database.js'
import { uncertainty } from './uncertainty.js'
import { connectConsole } from './local.js'

const $ = (id) => document.getElementById(id)
const { models, languages, example, questions } = JSON.parse(
  $('payload').textContent,
)
const local = document.documentElement.dataset.server === 'on'
const number = (n) => n.toLocaleString('en-US')
const letter = (i) => 'ABCD'[i - 1]
const signed = (n) => (n > 0 ? '+' : '') + (Math.round(n * 10) / 10).toFixed(1)
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + '%' : '—')
const outcome = {
  loss: ['Lost', '#af5633', '#ac5131'],
  gain: ['Gained', '#21796f', '#19776e'],
  both: ['Both right', '#254e78', '#254e78'],
  neither: ['Both wrong', '#91a3b4', '#b9c5cf'],
}
const studyKey = {
  gain: ['Higher linked', ...outcome.gain.slice(1)],
  loss: ['Lower linked', ...outcome.loss.slice(1)],
  both: ['Same score', ...outcome.both.slice(1)],
}
let data,
  rows,
  selected,
  focus = '',
  isolate = false,
  byPattern,
  groups,
  studyFocus = '',
  screen = 'order'
let stats = local ? null : example
const mode = () => $('model').value
const lang = () => $('language').value
for (const name of languages) $('language').add(new Option(name, name))
function describe([language, id, expected, ...answers]) {
  const bits = answers.map((a) => +(a === expected))
  const key = bits[0]
    ? bits[3]
      ? 'both'
      : 'loss'
    : bits[3]
      ? 'gain'
      : 'neither'
  return { id, language, expected, answers, bits, key, pattern: bits.join('') }
}
function text(
  x,
  y,
  label,
  size = 13,
  fill = '#1e3042',
  anchor = 'middle',
  bold = 450,
) {
  return `<text x="${x}" y="${y}" fill="${fill}" font-family="Arial,sans-serif" font-size="${size}" text-anchor="${anchor}" font-weight="${bold}">${label}</text>`
}
const round = (n) => +n.toFixed(2)
function path(points) {
  return points
    .map(([x, y], i) => {
      if (!i) return `M${x},${round(y)}`
      const [a, b] = points[i - 1]
      const pull = (x - a) * 0.49
      return `C${round(a + pull)},${round(b)} ${round(x - pull)},${round(y)} ${x},${round(y)}`
    })
    .join('')
}
function canvas(w, h, description, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="height:auto" role="img" aria-label="${description}"><title>${description}</title>
  <rect width="100%" height="100%" fill="#fff"/>${content}</svg>`
}
const line = (x, y, d, c, width = 1) =>
  `<path d="M${x} ${y}v${d}" stroke="${c}" stroke-width="${width}"/>`
const color = (key) => outcome[key][1]
function legend(container, keys, counts, active, action) {
  const element = $(container)
  element.innerHTML = Object.entries(keys)
    .map(
      ([id, [label, tint]]) =>
        `<button type="button" aria-pressed="${active === id}" data-k="${id}" style="--color:${tint}"><i></i>${label} <b>${number(counts[id])}</b></button>`,
    )
    .join('')
  element.querySelectorAll('button').forEach(
    (b) =>
      (b.onclick = () => {
        action(b.dataset.k === active ? '' : b.dataset.k)
        element
          .querySelector('[data-k="' + b.dataset.k + '"]')
          .focus({ preventScroll: true })
      }),
  )
}
function counts() {
  return Object.fromEntries(
    Object.keys(outcome).map((key) => [
      key,
      rows.filter((r) => r.key === key).length,
    ]),
  )
}
function plot() {
  const w = Math.max(275, Math.round($('streams').clientWidth) || 930)
  const small = w < 500,
    h = small ? 315 : Math.min(422, Math.max(326, Math.round(w * 0.415)))
  const n = rows.length,
    pad = small ? 32 : 52,
    yTop = 64,
    gap = small ? 60 : 76
  const depth = h - yTop - 45 - gap
  const step = depth / n
  const positions = Array.from({ length: 4 }, (_, i) =>
    Math.round(pad + (i * (w - 2 * pad)) / 3),
  )
  let labels = '',
    marks = '',
    hit = '',
    art = ''
  // Preserve the full four-bit trajectory within each bundle. The rank within a
  // bundle is identical at all four axes, so a selected case can be retraced.
  for (const [i, x] of positions.entries()) {
    const sorted = groups
      .slice()
      .sort(
        (a, b) => b.bits[i] - a.bits[i] || b.pattern.localeCompare(a.pattern),
      )
    const good = rows.filter((r) => r.bits[i]).length,
      cut = yTop + good * step
    let index = 0
    for (const g of sorted) {
      g.y[i] = yTop + index * step + (g.bits[i] ? 0 : gap)
      index += g.total
    }
    const size = small ? 11 : 13
    labels +=
      text(x, 21, 'LAYOUT ' + (i + 1), size, '#4c6076', 'middle', 600) +
      text(x, 46, good + ' ✓', small ? 15 : 19, '#1e3042', 'middle', 600) +
      text(
        x,
        h - 16,
        n - good + ' ×',
        small ? 14 : 17,
        '#354c61',
        'middle',
        600,
      )
    marks +=
      line(x, yTop, good * step, '#274c50', 3) +
      line(x, cut + gap, (n - good) * step, '#526478', 3)
    marks += `<path d="M${x} ${cut + 7}v${gap - 14}" stroke="#47627b" stroke-dasharray="2 5"/>`
  }
  for (const g of [...groups].sort((a, b) => b.total - a.total)) {
    const curve = (f) => path(positions.map((x, i) => [x, g.y[i] + step * f]))
    const tint = color(g.key),
      thick = g.total * step
    const dark = focus && focus !== g.key
    // A filled outline keeps widths precise even on the steep crossovers.
    // Subdivide dense bands every twelve cases to make their curvature legible.
    const bottom = path(positions.map((x, i) => [x, g.y[i] + thick]).reverse())
    const band = curve(0) + bottom.replace('M', 'L') + 'Z'
    const alpha = g.key === 'neither' ? 0.57 : 0.87
    let texture = ''
    const stride = n > 100 ? 12 : 1
    for (let i = stride; i < g.total; i += stride) texture += curve(i)
    art += `<g data-outcome="${g.key}" data-pattern="${g.pattern}" opacity="${dark ? 0.065 : 1}" fill="none">
      <path d="${band}" fill="${tint}" opacity="${alpha}"/>
      <path d="${texture}" stroke="#fff" stroke-width="0.6" opacity=".45"/>
      <path d="${curve(0)}" stroke="${tint}" stroke-width=".85"/></g>`
    const label = `${g.pattern
      .split('')
      .map((c) => (c === '1' ? 'Right' : 'Wrong'))
      .join(' → ')} · ${g.total} cases`
    hit += `<path data-pick="${g.pattern}" d="${band}" fill="transparent" stroke="transparent" stroke-width="${thick < 4 ? 4 : 0}" style="cursor:pointer"><title>${label}</title></path>`
  }
  $('streams').innerHTML = canvas(
    w,
    h,
    'Correct above, wrong below across four answer layouts. Counts in the experiment table.',
    labels +
      '<g id="threads">' +
      art +
      '</g>' +
      marks +
      '<g id="trace"></g>' +
      hit,
  )
  $('threads').setAttribute('opacity', isolate ? 0.075 : 1)
  for (const g of groups) {
    g.point = (index) =>
      positions.map((x, i) => [x, g.y[i] + step * (index + 0.5)])
  }
  $('streams').onclick = (e) => {
    const g = byPattern.get(e.target.dataset.pick)
    if (!g) return
    const index = g.cases.indexOf(selected)
    pick(g.cases[(index + 1) % g.total])
  }
  trace()
}
function trace() {
  const g = byPattern.get(selected.pattern)
  const points = g.point(g.cases.indexOf(selected))
  const curve = path(points)
  $('trace').innerHTML = `<g pointer-events="none" fill="none">
    <path d="${curve}" stroke="#fff" stroke-width="5.6"/>
    <path d="${curve}" stroke="#12273a" stroke-width="2.5"/>
    ${points.map(([x, y]) => `<circle cx="${x}" cy="${round(y)}" r="4.7" fill="#101f30" stroke="#fff" stroke-width="2.2"/>`).join('')}</g>`
}
function inspect() {
  const { id, language, expected, answers, bits } = selected
  const slots = answers.map((a, i) => ((a - i + 3) % 4) + 1)
  const stable = slots.every((s) => s === slots[0])
  const same = answers.every((a) => a === answers[0])
  const note = stable
    ? `The model picked position ${slots[0]} every time. The answer at that position changed in every layout.`
    : same
      ? 'The model kept the same answer as it moved between positions.'
      : `The model chose ${new Set(answers).size} different answers across four layouts. It was right in ${bits.reduce((a, b) => a + b)} of them.`
  $('detail').innerHTML = `<h3>${id} · ${language}</h3>
    <p>Correct answer <strong>${letter(expected)}</strong> is outlined. The filled box shows the model’s pick.</p>
    <div><div class="keyline"><span>Layout</span><span>Option order</span><span>Hit</span></div>
    ${answers
      .map(
        (a, i) =>
          `<div class="choiceRow" aria-label="Layout ${i + 1}, picked ${letter(a)} in position ${slots[i]}, ${bits[i] ? 'correct' : 'wrong'}"><span>0${i + 1}</span>${[
            0, 1, 2, 3,
          ]
            .map((j) => {
              const k = ((i + j) % 4) + 1
              return `<b class="${k === a ? 'chosen ' : ''}${k === expected ? 'target' : ''}">${letter(k)}</b>`
            })
            .join(
              '',
            )}<em class="${bits[i] ? 'ok' : ''}">${bits[i] ? '✓' : '×'}</em></div>`,
      )
      .join('')}</div>
    <p class="caseNote">${note}</p>`
  $('gridCase').textContent =
    `${id} · ${language} · ${outcome[selected.key][0]} · ${answers.map(letter).join(' → ')}`
  $('question').value = id
  const old = $('grid').querySelector('[aria-pressed=true]')
  if (old) {
    old.setAttribute('aria-pressed', false)
    old.tabIndex = -1
  }
  const tile = $('c' + rows.indexOf(selected))
  if (tile) {
    tile.setAttribute('aria-pressed', true)
    tile.tabIndex = 0
  }
  $('lens').setAttribute('aria-pressed', isolate)
  $('lens').textContent = isolate ? 'Show all paths' : 'Isolate case'
  trace()
}
function pick(r) {
  if (!r) return
  selected = r
  if (focus && focus !== r.key) {
    focus = ''
    renderOrder()
  } else inspect()
}
function matrix() {
  const ids = rows.slice(0, 64).map((r) => r.id)
  $('question').replaceChildren(...ids.map((id) => new Option(id, id)))
  const langs = lang() ? [lang()] : languages
  $('grid').innerHTML =
    `<thead><tr><th>Language</th>${ids.map((id, i) => `<th scope="col" title="${id}">${!(i % 8) ? id.slice(1) : ''}</th>`).join('')}</tr></thead><tbody>` +
    langs
      .map(
        (name, i) =>
          `<tr><th scope="row"><button data-lang="${name}">${name}</button></th>` +
          rows
            .slice(i * 64, i * 64 + 64)
            .map((r, j) => {
              const label = `${name} · ${r.id} · ${outcome[r.key][0]}`
              return `<td><button id="c${i * 64 + j}" data-index="${i * 64 + j}" aria-label="${label}" title="${label}" aria-pressed="false" tabindex="-1" style="--tile:${outcome[r.key][2]}" class="${focus && r.key !== focus ? 'dim' : ''}"></button></td>`
            })
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody>'
  $('gridNote').textContent =
    `${number(rows.length)} cases · ${number(rows.filter((r) => r.answers[0] !== r.answers[3]).length)} changed their answer between layouts 1 and 4.`
}
$('backToTrace').onclick = () => {
  $('lens').focus({ preventScroll: true })
  $('order').querySelector('.plate').scrollIntoView({ block: 'start' })
}
$('grid').onclick = (e) => {
  const { index, lang: name } = e.target.dataset
  if (name) {
    $('language').value = lang() ? '' : name
    loadOrder()
    return
  }
  if (index !== undefined) pick(rows[+index])
}
$('grid').onkeydown = (e) => {
  const i = +e.target.dataset.index
  const k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 64, ArrowUp: -64 }[e.key]
  if (k && Number.isInteger(i) && rows[i + k]) {
    e.preventDefault()
    pick(rows[i + k])
    $('c' + (i + k)).focus()
  }
}
function renderOrder() {
  const c = counts(),
    n = rows.length,
    a = c.both + c.loss,
    b = c.both + c.gain
  $('amount').textContent = number(n) + ' cases'
  $('title').textContent =
    a === b
      ? 'Same score, different answers.'
      : b > a
        ? 'What changed as the score rose?'
        : 'What changed as the score fell?'
  $('story').textContent =
    a === b
      ? `Layouts 1 and 4 each scored ${a} out of ${number(n)}. Only ${c.both} cases were correct in both.`
      : `Layout 1 scored ${a} out of ${number(n)} and layout 4 scored ${b}. The model lost ${c.loss} correct answers and gained ${c.gain}.`
  $('plainData').innerHTML = table(
    ['Layout', 'Correct', 'Wrong', 'Accuracy'],
    [0, 1, 2, 3].map((i) => {
      const count = rows.filter((r) => r.bits[i]).length
      return [i + 1, count, n - count, pct(count, n)]
    }),
  )
  legend('legend', outcome, c, focus, (k) => {
    focus = c[k] ? k : ''
    if (focus && selected.key !== focus)
      selected = rows.find((r) => r.key === focus)
    isolate = false
    renderOrder()
  })
  matrix()
  plot()
  inspect()
}
function loadOrder() {
  focus = ''
  isolate = false
  data = models[mode()].map(describe)
  rows = data.filter((r) => !lang() || lang() === r.language)
  byPattern = new Map()
  for (const r of rows) {
    if (!byPattern.has(r.pattern))
      byPattern.set(r.pattern, { ...r, cases: [], total: 0, y: [] })
    const g = byPattern.get(r.pattern)
    g.cases.push(r)
    g.total++
  }
  groups = Array.from(byPattern.values())
  selected =
    rows.find(
      (r) =>
        r.language === (lang() || selected?.language || 'English') &&
        r.id === (selected?.id || 'B006'),
    ) || rows[0]
  renderOrder()
}
$('model').onchange = $('language').onchange = loadOrder
$('question').onchange = () =>
  pick(
    rows.find(
      (r) => r.id === $('question').value && r.language === selected.language,
    ),
  )
$('clear').onclick = () => {
  selected = null
  $('model').selectedIndex = 0
  $('language').value = ''
  loadOrder()
}
$('lens').onclick = () => {
  isolate = !isolate
  $('threads').setAttribute('opacity', isolate ? 0.075 : 1)
  inspect()
}
for (const [id, d] of [
  ['prev', -1],
  ['next', 1],
])
  $(id).onclick = () => {
    const pool = rows.filter((r) => !focus || r.key === focus)
    pick(pool[(pool.indexOf(selected) + d + pool.length) % pool.length])
  }
function table(headers, body) {
  return (
    '<table><thead><tr>' +
    headers.map((t) => '<th scope="col">' + t + '</th>').join('') +
    '</tr></thead><tbody>' +
    body
      .map(
        ([name, ...rest]) =>
          `<tr><th scope="row">${name}</th>${rest.map((t) => '<td>' + t + '</td>').join('')}</tr>`,
      )
      .join('') +
    '</tbody></table>'
  )
}
function paired() {
  const { pairs, sessions: n } = stats
  const w = Math.max(275, Math.round($('paired').clientWidth) || 930)
  const h = 395,
    left = w < 470 ? 55 : 96,
    right = w - left
  let layers = '',
    marks = '',
    totals = { gain: 0, loss: 0, both: 0 }
  const sizes = [0, 1, 2, 3, 4],
    order = sizes.slice().reverse()
  const across = (i) => pairs[i].reduce((a, b) => a + b)
  const down = (j) => pairs.reduce((s, row) => s + row[j], 0)
  const unit = Math.min(
    48 / Math.max(...sizes.map(across), ...sizes.map(down)),
    12,
  )
  const y = (s) => 72 + (4 - s) * 67
  for (const [x, title] of [
    [left, 'PLAIN'],
    [right, 'LINKED'],
  ]) {
    marks += text(x, 28, title, 13, '#40566d', 'middle', 600)
    for (const i of sizes) {
      const size = (x === left ? across : down)(i) * unit
      marks +=
        line(x, y(i) - size / 2, size, '#3e5b72', 3) +
        text(
          x + (x === left ? -14 : 14),
          y(i) + 5,
          i + '/4',
          14,
          '#1e3042',
          x === left ? 'end' : 'start',
        )
    }
  }
  for (const i of order)
    for (const j of order) {
      const count = pairs[i][j]
      if (!count) continue
      const k = j > i ? 'gain' : j < i ? 'loss' : 'both'
      totals[k] += count
      const width = count * unit
      const y1 =
        y(i) +
        (pairs[i].slice(j + 1).reduce((a, b) => a + b, 0) - across(i) / 2) *
          unit +
        width / 2
      const y2 =
        y(j) +
        (pairs.slice(i + 1).reduce((s, row) => s + row[j], 0) - down(j) / 2) *
          unit +
        width / 2
      const curve = path([
        [left, y1],
        [right, y2],
      ])
      const label = `Plain ${i}/4 → Linked ${j}/4 · ${count} of ${n} sessions`
      layers += `<path d="${curve}" fill="none" stroke="${color(k)}" stroke-width="${Math.max(0.4, width)}" opacity="${studyFocus && studyFocus !== k ? 0.06 : 0.79}" data-label="${label}" style="cursor:pointer"><title>${label}</title></path>`
    }
  $('paired').innerHTML = canvas(
    w,
    h,
    'Session counts between plain and linked scores. Full table below.',
    layers +
      marks +
      `<g id="pairInfo">${text(w / 2, h - 8, 'Correct decisions out of four', 13, '#40566d')}</g>`,
  )
  $('paired').onclick = (e) => {
    if (e.target.dataset.label)
      $('pairInfo').innerHTML = text(
        w / 2,
        h - 8,
        e.target.dataset.label,
        w < 410 ? 12 : 14,
      )
  }
  legend('pairLegend', studyKey, totals, studyFocus, (k) => {
    studyFocus = totals[k] ? k : ''
    paired()
  })
}
function study() {
  const n = stats?.sessions || 0
  $('source').dataset.local = local
  $('source').textContent = !local
    ? 'Simulation only · 48 generated sessions · No participant results'
    : !stats
      ? 'Private collection locked · Enter the key from the terminal below'
      : !n
        ? 'Your collection is empty · Import completed sessions below'
        : `Local collection · ${n} imported sessions · ${stats.protocol} · Descriptive only`
  $('results').hidden = !n
  $('counts').hidden = $('save').hidden = !n
  if (!n) {
    for (const id of [
      'estimate',
      'pairsTable',
      'decisions',
      'items',
      'studyN',
      'paired',
      'pairLegend',
    ])
      $(id).replaceChildren()
    return
  }
  const {
    totals,
    pairs,
    items,
    group_counts,
    mean_paired_difference_pp: diff,
  } = stats
  $('studyN').textContent = n + (n === 1 ? ' session' : ' sessions')
  $('estimate').innerHTML =
    `<div class="big">${signed(diff)} pp</div><p>Mean difference in accuracy, in percentage points.</p>` +
    table(
      ['Layout', 'Correct', 'Accuracy'],
      ['Plain', 'Linked'].map((k) => [
        k,
        totals[k].correct + '/' + 4 * n,
        pct(totals[k].correct, n * 4),
      ]),
    ) +
    `<p>Sessions in groups 1 through 4</p><strong>${group_counts.join(' &nbsp; / &nbsp; ')}</strong><p>${local ? 'Check the group balance before interpreting differences.' : 'The numbers illustrate how the chart works. They provide no evidence about reviewers.'}</p>`
  $('items').innerHTML = table(
    ['Task', 'Plain', 'Linked'],
    Object.entries(items).map(([id, t]) => [
      id + ' · ' + questions[id],
      ...[t.Plain, t.Linked].map(([a, b]) =>
        b
          ? `${a}/${b}<span class="meter"><i style="width:${(100 * a) / b}%"></i></span>`
          : '—',
      ),
    ]),
  )
  $('decisions').innerHTML = table(
    ['Count', 'Plain', 'Linked'],
    [
      ['bad_advice_followed', 'Followed incorrect advice', 2],
      ['good_advice_rejected', 'Rejected correct advice', 2],
      ['high_confidence_errors', 'High-confidence errors', 4],
      ['interrupted', 'Interrupted trials', 4],
    ].map(([k, label, d]) => [
      label,
      ...['Plain', 'Linked'].map((m) => totals[m][k] + '/' + d * n),
    ]),
  )
  $('pairsTable').innerHTML = table(
    ['Plain ↓ / Linked →', 0, 1, 2, 3, 4],
    pairs.map((a, i) => [i, ...a]),
  )
  paired()
}
function saveAs(filename, body, type) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([body], { type }))
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
$('csv').onclick = () =>
  saveAs(
    'PlotWitness-' + mode() + '.csv',
    'model,language,question,correct_answer,layout_1,layout_2,layout_3,layout_4,outer_outcome\n' +
      rows
        .map((r) =>
          [
            mode(),
            r.language,
            r.id,
            letter(r.expected),
            ...r.answers.map(letter),
            outcome[r.key][0],
          ].join(','),
        )
        .join('\n') +
      '\n',
    'text/csv',
  )
$('counts').onclick = () =>
  saveAs(
    'PlotWitness-' + stats.source + '-counts.json',
    JSON.stringify(stats, null, 2),
    'application/json',
  )
database(models['mT0-small'], saveAs)
const intervals = uncertainty(models, languages, saveAs)
$('save').onclick = () => {
  if (screen === 'interval') return intervals.save()
  const order = screen === 'order'
  const figure = $(order ? 'streams' : 'paired')
    .querySelector('svg')
    .cloneNode(true)
  figure.querySelectorAll('[data-pick]').forEach((p) => p.remove())
  const w = Math.max(880, Number(figure.getAttribute('width')) + 48),
    h = Number(figure.getAttribute('height'))
  const source = order
    ? `${mode()}   /   ${lang() || '16 languages'}   /   ${number(rows.length)} cases   /   Belebele`
    : `${local ? 'LOCAL COLLECTION' : 'SIMULATION ONLY · NO PARTICIPANT RESULTS'}   /   ${stats.sessions} sessions   /   ${stats.protocol}`
  const caption = order
    ? $('story').textContent
    : `Linked minus plain accuracy averaged ${signed(stats.mean_paired_difference_pp)} percentage points. Descriptive only.`
  const note = order
    ? `Upper band = correct. Lower band = wrong. Dark line = ${selected.id}, ${selected.language}. Colors compare layouts 1 and 4.`
    : 'Each path connects paired scores for one or more sessions. Width represents session count.'
  figure.setAttribute('x', (w - Number(figure.getAttribute('width'))) / 2)
  figure.setAttribute('y', 91)
  figure.removeAttribute('style')
  figure
    .querySelectorAll('[style]')
    .forEach((node) => node.removeAttribute('style'))
  const entries = [
    ...$(order ? 'legend' : 'pairLegend').querySelectorAll('button'),
  ]
  const keys = entries
    .map((b, i) => {
      const x = 26 + (i * (w - 48)) / entries.length
      return (
        `<rect x="${x}" y="${h + 110}" width="10" height="10" fill="${color(b.dataset.k)}"/>` +
        text(
          x + 18,
          h + 120,
          (order ? outcome : studyKey)[b.dataset.k][0] +
            '  ' +
            b.lastChild.textContent,
          14,
          '#1e3042',
          'start',
        )
      )
    })
    .join('')
  const svg = canvas(
    w,
    h + 185,
    'PlotWitness · ' + source,
    text(24, 30, 'PlotWitness    /    ' + source, 15, '#425d75', 'start', 600) +
      text(24, 65, caption, 18, '#1e3042', 'start', 600) +
      figure.outerHTML +
      keys +
      text(24, h + 157, note, 14, '#465d73', 'start'),
  )
  saveAs(
    'PlotWitness-' + (order ? mode() : stats.source) + '.svg',
    svg,
    'image/svg+xml',
  )
}
function show(next) {
  screen = next
  const order = next === 'order'
  $('orderTab').setAttribute('aria-pressed', order)
  $('studyTab').setAttribute('aria-pressed', next === 'study')
  $('intervalTab').setAttribute('aria-pressed', next === 'interval')
  $('interval').hidden = next !== 'interval'
  $('databaseTab').setAttribute('aria-pressed', next === 'database')
  $('database').hidden = next !== 'database'
  $('order').hidden = !order
  $('study').hidden = next !== 'study'
  $('save').hidden = false
  $('foot').textContent = order
    ? 'Belebele · 64 questions × 16 languages'
    : local
      ? 'Local collection · No automatic uploads'
      : 'Simulation · No data collected'
  if (order) {
    if (!rows) loadOrder()
    else renderOrder()
  } else if (next === 'interval') {
    $('foot').textContent = 'Paired outcomes · Question-level bootstrap'
    intervals.open(mode(), lang())
  } else if (next === 'database') {
    $('save').hidden = true
    $('foot').textContent = 'SQLite · Aggregate reports · No uploads'
  } else study()
}
$('orderTab').onclick = () => show('order')
$('databaseTab').onclick = () => show('database')
$('intervalTab').onclick = () => show('interval')
$('studyTab').onclick = () => show('study')
if (window.parent !== window) {
  $('close').hidden = false
  $('close').onclick = () => window.parent.postMessage('pw-close-history', '*')
}
if (local)
  connectConsole((value) => {
    stats = value
    studyFocus = ''
    if (screen === 'study') study()
  })
show(
  location.hash === '#study' || local
    ? 'study'
    : location.hash === '#uncertainty'
      ? 'interval'
      : location.hash === '#database'
        ? 'database'
        : 'order',
)
let previous = 0
window.addEventListener('resize', () => {
  cancelAnimationFrame(previous)
  previous = requestAnimationFrame(() => {
    if (screen === 'order') plot()
    else if (screen === 'study' && stats?.sessions) paired()
  })
})
