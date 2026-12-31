import { answerChart } from './answer-chart.js'
import { answer, labels, scope } from './answer.js'
import { endpoints, paired } from './question.js'

// No model-generated numbers or prose are accepted. Every sentence is built
// from this table, the reviewed plans, and the same results used by the chart.
export function describePlan(p, plan) {
  return [
    labels[plan.op],
    plan.rows.map((i) => p.rows[i].name).join(' vs '),
    scope(p, plan),
  ]
    .filter(Boolean)
    .join(' · ')
}

export function asLabels(p, plan) {
  return {
    op: plan.op,
    columns: plan.cols.map((i) => p.columns[i]),
    rows: plan.rows.map((i) => p.rows[i].name),
  }
}
export function investigationPayload(p, q, baseline) {
  return {
    task: 'investigate',
    question: q,
    columns: p.columns.slice(),
    rows: p.rows.map((r) => r.name),
    baseline: asLabels(p, baseline),
  }
}

export function starter(p) {
  const n = p.columns.length
  const pair = (op, a) => ({ op, cols: [a, n - 1], rows: [] })
  const plans = [pair('gain', n > 2 ? 1 : 0)]
  if (n > 2) plans.push(pair('gain', 0))
  plans.push(pair('loss', plans[0].cols[0]))
  const q =
    'Who gained most from ' +
    p.columns[plans[0].cols[0]] +
    ' to ' +
    p.columns[n - 1] +
    '? ' +
    (n > 2 ? 'Does the leader change starting at ' + p.columns[0] + '? ' : '') +
    'Who lost the most in the original comparison?'
  return {
    question:
      q.length <= 240
        ? q
        : 'Compare the largest gains and losses and check another baseline if possible.',
    plans,
  }
}
export function validateSteps(steps) {
  if (
    !Array.isArray(steps) ||
    steps.length < 2 ||
    steps.length > 3 ||
    steps.some((step) => !Object.hasOwn(labels, step.op))
  )
    throw Error('Choose a main calculation and one or two checks.')
  const ids = steps.map((s) => JSON.stringify([s.op, s.cols, s.rows]))
  if (new Set(ids).size !== steps.length)
    throw Error(
      'Two calculations match. Change a measure or remove the duplicate.',
    )
}

function sameLeaders(a, b) {
  return a.length === b.length && a.every((i) => b.includes(i))
}
export function interpretResults(results) {
  const first = results[0],
    op = first.plan.op
  const parts = [first.scope + ' · ' + first.headline + ' [1].']
  const scored = !paired(op) && !['median', 'mean'].includes(op)
  for (const [i, r] of results.entries()) {
    if (!i) continue
    let prefix = r.title
    if (scored && r.plan.op === op) {
      const same = sameLeaders(first.leaders, r.leaders)
      prefix = same
        ? first.leaders.length
          ? 'Same leaders'
          : 'Still no leader'
        : 'Different outcome'
    }
    parts.push(
      prefix + ' for ' + r.scope + ' · ' + r.headline + ' [' + (i + 1) + '].',
    )
  }
  if (scored) parts.push(first.comparison)
  return parts.join(' ')
}
export function investigate(p, plans) {
  validateSteps(plans)
  const results = plans.map((plan) => answer(p, plan))
  return { results, summary: interpretResults(results) }
}
const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
function table(headers, rows) {
  const line = (cells, tag) =>
    '<tr>' +
    cells.map((c) => '<' + tag + '>' + escape(c) + '</' + tag + '>').join('') +
    '</tr>'
  return (
    '<div><table><thead>' +
    line(headers, 'th') +
    '</thead><tbody>' +
    rows.map((r) => line(r, 'td')).join('') +
    '</tbody></table></div>'
  )
}
export function reportHTML(p, run) {
  const { question, results, summary, proposed, source } = run
  const used = Array.from(new Set(results.flatMap((r) => r.plan.cols))).sort(
    (a, b) => a - b,
  )
  const format = (plan) =>
    [
      labels[plan.op],
      plan.rows.map((i) => p.rows[i].name).join(' vs '),
      plan.cols.map((i) => p.columns[i]).join(' → '),
    ]
      .filter(Boolean)
      .join(' · ')
  const sections = results
    .map((r, i) => {
      const delta = paired(r.plan.op) || endpoints(r.plan.op)
      const columns = delta
        ? [r.axis, r.left, r.right, r.metric]
        : [r.axis, r.metric]
      const rows = r.lines.map((l) =>
        delta ? [l.name, l.start, l.end, l.delta] : [l.name, l.end],
      )
      return `<section id="step-${i + 1}"><h2>[${i + 1}] ${escape(format(r.plan))}</h2>
      <h3>${escape(r.headline)}</h3><p>${escape(r.detail)}</p><p>${escape(r.method)}</p>
      <div>${answerChart(p,r)}</div><details open><summary>Exact results</summary>${table(columns, rows)}</details><p>${escape(r.comparison)}</p></section>`
    })
    .join('')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none'">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>PlotWitness · Research note</title>
  <style>body{font:15px/1.5 system-ui;color:#172c41;max-width:870px;margin:2em auto;padding:0 16px;overflow-wrap:anywhere}h1{font-size:24px}h2{font-size:18px;border-top:1px solid #aebcc6;padding-top:1em}div{overflow:auto}svg{width:100%;height:auto;min-width:620px;margin:10px 0}summary{cursor:pointer;font-weight:600;margin:10px 0}table{border-collapse:collapse;font-variant-numeric:tabular-nums;width:100%}td,th{border-bottom:1px solid #dee5eb;padding:5px;text-align:right}th{background:#eef3f6}td:first-child,th:first-child{text-align:left}aside{background:#f2f6f7;padding:15px;border-left:3px solid #275879}a{color:#224f77;margin-right:12px}@media print{svg{min-width:0}div{overflow:visible}table{font-size:10px}tr,h2,h3{break-inside:avoid}h2,h3{break-after:avoid}}</style></head>
  <body><b>PlotWitness · Research note</b><h1>${escape(question)}</h1>
  <p>${escape([p.info, p.source, p.unit].filter(Boolean).join(' · '))}</p>
  <aside>${escape(summary)}</aside>
  <p>${results.map((_, i) => '<a href="#step-' + (i + 1) + '">[' + (i + 1) + '] Evidence</a>').join('')}<a href="#source">Source values</a></p>
  <p>These are descriptive comparisons. Changing the comparison can change the result. These checks do not establish a cause or statistical significance.</p>
  <h2>Initial plan · ${escape(source)}</h2><ol>${proposed.map((s) => '<li>' + escape(format(s)) + '</li>').join('')}</ol>
  <p>The sections below show the final calculations after review. PlotWitness calculated the numbers on the device.</p>
  ${sections}<h2 id="source">Source values</h2><p>Plotted rows for the measures used above. Each row has equal weight.</p>
  ${table(
    ['Row', ...used.map((i) => p.columns[i])],
    p.rows.map((r) => [r.name, ...used.map((i) => r.v[i])]),
  )}</body></html>`
}
