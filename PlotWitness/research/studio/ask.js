import { answer, ask, labels } from './answer.js'
import { answerChart } from './answer-chart.js'
import { paired, endpoints } from './question.js'
import { reportHTML, describePlan } from './investigation.js'
import { names } from './figure.js'

const quote = (s) => '"' + s.replaceAll('"', '""') + '"'
const $ = (id) => document.getElementById(id)
const text = (id, s) => {
  $(id).textContent = s
}
function item(parent, tag, s) {
  const el = document.createElement(tag)
  el.textContent = s
  parent.append(el)
  return el
}
function button(parent, s, action) {
  const el = item(parent, 'button', s)
  el.type = 'button'
  el.onclick = action
  return el
}
function values(p, r) {
  const target = $('askExact')
  target.replaceChildren()
  const table = item(target, 'table', '')
  const head = table.createTHead().insertRow()
  const scored = !paired(r.plan.op) && !['mean', 'median'].includes(r.plan.op)
  const cols = r.plan.cols
  for (const h of [
    'Row',
    ...cols.map((j) => p.columns[j]),
    ...(scored ? [r.metric] : []),
  ])
    item(head, 'th', h).scope = 'col'
  const body = table.createTBody()
  for (const { i } of scored ? r.lines : p.rows.map((_, i) => ({ i }))) {
    const tr = body.insertRow(),
      row = p.rows[i]
    if (r.leaders.includes(i) || r.plan.rows.includes(i))
      tr.className = 'highlight'
    item(tr, 'th', row.name).scope = 'row'
    for (const j of cols) item(tr, 'td', String(row.v[j]))
    if (scored) {
      const l = r.lines.find((x) => x.i === i)
      item(tr, 'td', String(r.paired ? l.delta : l.end))
    }
  }
  if (!scored) {
    const foot = table.createTFoot()
    for (const [name, key] of r.paired
      ? [
          [r.left, 'start'],
          [r.right, 'end'],
          ['Gap', 'delta'],
        ]
      : [[r.metric, 'end']]) {
      const tr = foot.insertRow()
      item(tr, 'th', name).scope = 'row'
      for (const line of r.lines) item(tr, 'td', String(line[key]))
    }
  }
}
// A session belongs to one table and rank convention. It is never put into
// a project file, a shared figure or browser storage.
export function questions({ project, apply, shared = false, attach }) {
  const dialog = $('questions'),
    input = $('askText')
  let history = [],
    current,
    source,
    low
  function error(message) {
    text('askError', message)
    input.setAttribute('aria-invalid', String(!!message))
  }
  const analyst = attach?.({
    project,
    error,
    previous: () => current.r,
    accept: (q, r, record) => enter(q, r, current, false, record),
  })
  function enter(label, r, previous, example = false, record) {
    const entry = { label, r, prior: previous?.r, example, record }
    if (!example) {
      if (!history.length && current?.example) history.push(current)
      history.push(entry)
      history = history.slice(-30)
    }
    showEntry(entry)
  }
  function submit(q) {
    if (analyst?.submit(q)) return
    try {
      const r = ask(project(), q, current?.r)
      enter(q, r, current)
    } catch (e) {
      error(e.message)
      input.focus()
      input.select()
    }
  }
  function choices(p, r) {
    const el = $('askExamples')
    el.replaceChildren()
    const options = [
      'Who gained the most?',
      'Which row dropped most?',
      'Who changed rank most?',
      'Show the median',
    ]
    if (
      p.rows.length >= 8 &&
      new Set(p.rows.map((r) => r.v.join(','))).size >= 4
    )
      options.splice(1, 0, 'Which row is most unusual?')
    if (r.leaders.length === 2) options.unshift('Compare them')
    else if (p.rows.length > 1) {
      const a = p.rows[r.leaders[0] ?? 0].name,
        b = p.rows.find((row) => row.name !== a).name
      options.unshift('Compare ' + quote(a) + ' and ' + quote(b))
    }
    if (r.checks.some((c) => !c.error)) options.unshift('Challenge that')
    for (const q of options) {
      if (q === current.label || q.length > 90) continue
      button(el, q, () => submit(q))
    }
  }
  function showResearch(p, entry) {
    const run = entry.record?.run
    const box = $('researchNote'),
      list = $('researchEvidence')
    box.hidden = !run
    list.replaceChildren()
    $('saveResearch').onclick = null
    if (!run) {
      text('researchQuestion', '')
      text('researchSummary', '')
      return
    }
    text('researchQuestion', run.question)
    text('researchSummary', run.summary)
    for (const [index, result] of run.results.entries()) {
      const el = button(list, '', () => {
        showEntry({
          ...entry,
          r: result,
          record: { ...entry.record, plan: describePlan(p, result.plan) },
        })
        $('askAudit').open = true
        $('askSummary').scrollIntoView({ block: 'nearest' })
        list.children[index].focus({ preventScroll: true })
      })
      item(el, 'span', '[' + (index + 1) + '] ' + describePlan(p, result.plan))
      item(el, 'strong', result.headline)
      el.setAttribute('aria-pressed', String(result === entry.r))
    }
    $('saveResearch').onclick = () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([reportHTML(p, run)], { type: 'text/html;charset=utf-8' }),
      )
      a.download = 'PlotWitness-research-note.html'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    }
  }
  function showEntry(entry) {
    analyst?.stop()
    const p = project(),
      { r, prior } = entry
    current = entry
    showResearch(p, entry)
    error('')
    input.value = ''
    const op = r.plan.op
    text('askMetric', (op === 'profile' ? 'Isolation Forest · ' : '') + r.title)
    text('askScope', r.scope)
    text('askHeadline', r.headline)
    text('askDetail', r.detail)
    text('askOrigin', entry.record?.origin || '')
    text('askPlan', entry.record?.plan || '')
    $('askLabels').hidden = true
    $('askHelp').setAttribute('aria-expanded', 'false')
    const changed =
      !r.explain &&
      prior &&
      prior.plan.op === op &&
      !paired(op) &&
      prior.scope !== r.scope
    const shifts = changed
      ? prior.leaders.slice(0, 2).map((i) => {
          const row = r.lines.find((l) => l.i === i)
          const position = 1 + r.lines.filter((l) => l.score > row.score).length
          const tie = r.lines.filter((l) => l.score === row.score).length > 1
          return row.name + ' now ' + (tie ? 'joint ' : '') + '#' + position
        })
      : []
    const contrast = r.explain
      ? r.method
      : (r.challenge || changed) && prior
        ? 'Previous · ' +
          prior.scope +
          ' · ' +
          prior.headline +
          (shifts.length ? '  /  ' + shifts.join(' · ') : '')
        : ''
    $('askContrast').hidden = !contrast
    text('askContrast', contrast)
    $('askChart').innerHTML = answerChart(p, r) + answerChart(p, r, false, true)
    let caption =
      op === 'profile'
        ? 'Line at the median score. Scores are not probabilities.'
        : op === 'rank'
          ? 'Positive = moved toward rank 1. Negative = moved away.'
          : paired(op)
            ? 'Gap = ' + r.right + ' minus ' + r.left + '.'
            : endpoints(op)
              ? 'Change = end minus start.'
              : ''
    if (p.unit && op !== 'profile' && op !== 'rank')
      caption += ' Unit: ' + p.unit + '.'
    if (r.leaders.length)
      caption +=
        ' Shading marks ' +
        (r.leaders.length === 1 ? 'the leader.' : 'all tied leaders.')
    text('askLegend', caption.trim())
    text('askMethod', r.method)
    text(
      'askSource',
      [p.info, p.source].filter(Boolean).join(' · ') +
        '. Each plotted row counts once. Values below use the original precision.',
    )
    values(p, r)
    $('askAudit').open = !!r.explain
    text('checkTitle', r.heading)
    text('askCheck', r.comparison)
    const checks = $('askAlternatives')
    checks.replaceChildren()
    for (const c of r.checks) {
      const b = button(checks, '', () => {
        const next = answer(p, c.plan)
        next.challenge = c.label
        enter(c.label + ' · ' + labels[c.plan.op], next, entry)
      })
      item(b, 'span', c.label)
      item(b, 'strong', c.error || c.answer)
      b.disabled = !!c.error
    }
    const log = $('askHistory')
    log.replaceChildren()
    for (const h of history.length ? [...history].reverse() : [entry]) {
      const b = button(log, '', () => showEntry(h))
      item(b, 'span', h.example ? 'Example · ' + h.label : h.label)
      item(b, 'strong', h.r.headline)
      if (h.record) item(b, 'small', h.record.origin)
      b.setAttribute(
        'aria-pressed',
        String(
          h === entry ||
            (h.record?.run && h.record.run === entry.record?.run) ||
            false,
        ),
      )
    }
    $('clearQuestions').disabled = !history.length
    choices(p, r)
    text('askApply', names[r.kind] + ' · full table')
    $('askApply').title =
      'Use the full table in ' +
      (shared ? 'the figure' : 'Studio') +
      (r.focus ? ' with ' + r.focus + ' highlighted.' : '.')
    input.placeholder =
      $('localMode').value === 'Investigate'
        ? 'Ask a question and test a different assumption…'
        : 'Try “Why?” or “Challenge that”'
    $('askScroll').scrollTop =
      log.scrollTop =
      checks.scrollTop =
      $('askAlternatives').scrollLeft =
      $('askChart').scrollLeft =
        0
    if (dialog.open) input.focus({ preventScroll: true })
    if (r.explain) $('askAudit').scrollIntoView({ block: 'nearest' })
  }
  function reset() {
    analyst?.reset()
    const p = project()
    history = []
    source = p.rows
    low = p.low
    $('askLabels').hidden = true
    $('askHelp').setAttribute('aria-expanded', 'false')
    for (const [id, names] of [
      ['askRows', p.rows.map((r) => r.name)],
      ['askMeasures', p.columns],
    ]) {
      const holder = $(id)
      holder.replaceChildren()
      for (const s of names)
        button(holder, s, () => {
          const v = quote(s) + ' '
          const prefix = input.value && !input.value.endsWith(' ') ? ' ' : ''
          input.value = (input.value + prefix + v).slice(0, 240)
          input.dispatchEvent(new Event('input'))
          input.focus()
        })
    }
    const op = p.rows.some((r) => r.v.at(-1) > r.v[0]) ? 'gain' : 'change'
    enter(
      op === 'gain' ? 'Who gained the most?' : 'What changed the most?',
      answer(p, { op, cols: [0, p.columns.length - 1], rows: [] }),
      null,
      true,
    )
  }
  function open() {
    const p = project()
    if (p.rows !== source || low !== p.low) reset()
    text(
      'askInfo',
      p.info +
        ' · ' +
        p.rows.length +
        ' rows × ' +
        p.columns.length +
        ' measures',
    )
    dialog.showModal()
    input.focus({ preventScroll: true })
  }
  $('askHelp').onclick = () => {
    const el = $('askLabels')
    el.hidden = !el.hidden
    $('askHelp').setAttribute('aria-expanded', String(!el.hidden))
    $('askScroll').scrollTop = 0
  }
  // The desktop viewer permits scripts and downloads but has no form permission.
  $('askSubmit').onclick = () => submit(input.value.trim())
  input.onkeydown = (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.repeat) return
    e.preventDefault()
    $('askSubmit').click()
  }
  input.oninput = () => {
    analyst?.stop()
    error('')
  }
  dialog.addEventListener('close', () => analyst?.stop())
  $('clearQuestions').onclick = reset
  $('askSVG').onclick = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([answerChart(project(), current.r, true)], {
        type: 'image/svg+xml',
      }),
    )
    a.download = 'PlotWitness-answer.svg'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  $('askApply').onclick = () => {
    const { kind, focus } = current.r
    dialog.close()
    apply({ kind, focus })
  }
  $('askClose').onclick = () => dialog.close()
  $('askData').onclick = open
  return open
}
