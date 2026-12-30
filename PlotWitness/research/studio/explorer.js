import { analyzeTable, describe } from './patterns.js'
import { esc, fmt, names } from './figure.js'

const $ = (id) => document.getElementById(id)
const text = (id, value) => {
  $(id).textContent = value
}
const option = (s, v) => new Option(s, String(v))
const metricText = (f, i) =>
  f.id === 'profile' ? f.metricValues[i].toFixed(4) : fmt(f.metricValues[i])

// Horizontal dot strips share one scale. Repeated values stack vertically.
// Navigation and the exact values table offer the same choices without a pointer.
function comparison(p, analysis, f, i) {
  const { rows, columns } = p,
    selected = rows[i]
  const rank = f.id === 'rank'
  const vectors = rank
    ? analysis.places
    : columns.map((_, j) => rows.map((r) => r.v[j]))
  const values = vectors.flat(),
    lo = rank ? 1 : Math.min(...values),
    hi = rank ? rows.length : Math.max(...values)
  const x = (v) => (lo === hi ? 208 : 8 + (400 * (v - lo)) / (hi - lo))
  const body = vectors
    .map((values, j) => {
      const chosen = values[i],
        median = analysis.medians[j]
      let svg = '<path d="M8 21H408" stroke="#bfd0d0" />'
      for (const v of new Set(values)) {
        const n = values.filter((a) => a === v).length
        const step = Math.min(8, 30 / Math.max(1, n - 1))
        const label = values
          .map((a, index) => (a === v ? rows[index].name : ''))
          .filter(Boolean)
          .join(', ')
        svg += `<g><title>${esc(label)} · ${v}</title>`
        for (let d = 0; d < n; d++) {
          if (v === chosen && d === Math.floor(n / 2)) continue
          svg += `<circle cx="${x(v)}" cy="${21 + (d - (n - 1) / 2) * step}" r="3.1" fill="#879ca5" opacity=".8"/>`
        }
        svg += '</g>'
      }
      if (!rank)
        svg += `<path d="M${x(median)} 12 l7 9 -7 9 -7 -9 z" fill="#fffdf7" stroke="#b84618" stroke-width="2.2"><title>Median · ${median}</title></path>`
      svg += `<circle cx="${x(chosen)}" cy="21" r="6.4" fill="#006e67" stroke="#fff" stroke-width="1.7"><title>${esc(selected.name)} · ${chosen}</title></circle>`
      return `<tr><th scope="row">${esc(columns[j])}</th><td><svg aria-hidden="true" viewBox="0 0 416 42" preserveAspectRatio="none">${svg}</svg></td><td>${selected.v[j]}</td><td>${rank ? chosen : median}</td></tr>`
    })
    .join('')
  return `<table class="stripTable"><thead><tr><th scope="col">Measure</th><th><div class="stripScale"><span>${fmt(lo)}</span><span>${rank ? 'Rank' : esc(p.unit || 'Value')}</span><span>${fmt(hi)}</span></div></th><th>Value</th><th>${rank ? 'Rank' : 'Median'}</th></tr></thead><tbody>${body}</tbody></table>`
}

function rankings(p, f, i) {
  return (
    `<table><thead><tr><th scope="col">Row</th><th scope="col">${f.metric}</th>${p.columns.map((h) => '<th scope="col">' + esc(h) + '</th>').join('')}</tr></thead><tbody>` +
    f.order
      .map(
        (k) =>
          `<tr><th scope="row"><button data-inspect="${k}" aria-pressed="${k === i}">${esc(p.rows[k].name)}</button></th><td>${f.metricValues[k]}</td>${p.rows[k].v.map((v) => '<td>' + v + '</td>').join('')}</tr>`,
      )
      .join('') +
    '</tbody></table>'
  )
}

export function explorer({ project, apply }) {
  let p, analysis, active, index
  const dialog = $('explorer')
  function inspect(i) {
    index = i
    const f = active,
      r = p.rows[i]
    const { headline, caption, detail, place, ties } = describe(
      p,
      analysis,
      f,
      i,
    )
    $('inspectRow').value = String(i)
    const position = `${ties > 1 ? 'Joint ' : ''}${place} of ${p.rows.length}${ties > 1 ? ' · ' + ties + ' tied' : ''}`
    text('patternPosition', position)
    text('patternTitle', headline)
    text('patternCaption', caption)
    $('modelHint').hidden = f.id !== 'profile'
    text('selectedName', r.name)
    $('medianKey').hidden = f.id === 'rank'
    $('evidencePlot').innerHTML = comparison(p, analysis, f, i)
    text('sensitivity', detail)
    $('sensitivity').hidden = !detail
    $('refits').hidden = f.id !== 'profile'
    $('refits').innerHTML =
      f.id === 'profile'
        ? `<h3>Rank after omitting one measure</h3><div>${analysis.without.map((r, j) => `<span>Without ${esc(p.columns[j])}<b>${r[i].ties > 1 ? 'Joint ' : ''}${r[i].place} of ${p.rows.length}</b></span>`).join('')}</div>`
        : ''
    $('allScores').innerHTML = rankings(p, f, i)
    text('applyView', 'Use ' + names[f.kind].toLowerCase())
    $('applyView').disabled = false
    text(
      'reason',
      f.id === 'inside' && !f.metricValues[i]
        ? 'Use small multiples to compare the middle measures in this row with the rest of the table.'
        : f.why,
    )
    text('recommendName', names[f.kind])
    text('technique', f.method)
    $('useText').checked = false
    $('useText').disabled = caption.length > 150
    text(
      'captionAction',
      caption.length > 150
        ? 'Summary exceeds the caption limit'
        : p.note
          ? 'Replace caption with this summary'
          : 'Use summary as caption',
    )
    $('copyPattern').hidden = false
  }
  function choose(f) {
    active = f
    for (const b of $('patternTypes').querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.dataset.topic === f.id))
    $('inspectRow').replaceChildren(
      ...f.order.map((i) =>
        option(p.rows[i].name + '  ·  ' + metricText(f, i), i),
      ),
    )
    $('auditScores').open = false
    text('inspectLabel', f.metric + ' · highest first')
    text(
      'patternMethod',
      f.id === 'profile'
        ? 'Local model · Isolation Forest'
        : 'Calculated comparison',
    )
    inspect(f.order[0])
    $('patternBody').scrollTop = 0
  }
  function show() {
    p = project()
    analysis = analyzeTable(p)
    const list = analysis.findings
    text('patternInfo', p.info)
    text(
      'patternSize',
      p.rows.length + ' rows × ' + p.columns.length + ' measures',
    )
    $('patternTypes').replaceChildren(
      ...list.map((f) => {
        const b = document.createElement('button')
        b.dataset.topic = f.id
        const { disabled, order } = f
        b.disabled = !!disabled
        b.innerHTML = `<span>${f.name}${f.id === 'profile' ? '<small>ML</small>' : ''}</span><span>${disabled || esc(p.rows[order[0]].name) + ' · ' + metricText(f, order[0])}</span>`
        b.onclick = () => choose(f)
        return b
      }),
    )
    const first = list.find((f) => !f.disabled)
    $('patternContent').hidden = !first
    $('noFinding').hidden = !!first
    $('copyPattern').hidden = !first
    $('applyView').disabled = false
    if (first) choose(first)
    else {
      text('applyView', 'Use heatmap')
      text('noReason', list.map((f) => f.disabled).join(' '))
    }
    dialog.showModal()
    $('patternBody').scrollTop = 0
  }
  $('findPatterns').onclick = show
  $('inspectRow').onchange = () => inspect(+$('inspectRow').value)
  $('allScores').onclick = (e) => {
    const b = e.target.closest('button[data-inspect]')
    if (!b) return
    inspect(+b.dataset.inspect)
    $('inspectRow').focus()
    $('patternBody').scrollTop = 0
  }
  $('applyView').onclick = () => {
    const hasFinding = !$('patternContent').hidden
    const next = hasFinding
      ? { kind: active.kind, focus: p.rows[index].name }
      : { kind: 'matrix', focus: '' }
    if (hasFinding && $('useText').checked)
      next.note = $('patternCaption').textContent
    dialog.close()
    apply(next)
  }
  return show
}
