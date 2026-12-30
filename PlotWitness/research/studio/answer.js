import { ranks } from './data.js'
import { isolationScores, median } from './patterns.js'
import {
  allColumns,
  endpoints,
  paired,
  single,
  parseQuestion,
} from './question.js'

export const number = (x) => String(Number(x.toPrecision(6)))
export const signed = (x) => (x > 0 ? '+' : '') + number(x)
export const labels = {
  gain: 'Largest increase',
  loss: 'Largest decrease',
  change: 'Largest absolute change',
  rank: 'Largest rank movement',
  high: 'Highest value',
  low: 'Lowest value',
  profile: 'Highest isolation score',
  mean: 'Mean by measure',
  median: 'Median by measure',
  compare: 'Row comparison',
  trace: 'Row and median',
}
const display = (op, x) => (op === 'profile' ? x.toFixed(4) : number(x))
const moves = (a, b) => (a === b ? 'no change' : signed(b - a))
const list = (names) =>
  names.length < 3
    ? names.join(' and ')
    : names.slice(0, 2).join(', ') + ' and ' + (names.length - 2) + ' more'
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x))
const equalOrder = (a, b) => a.every((x, j) => x === b[j])
export function scope(p, plan) {
  const { op, cols } = plan
  const names = cols.map((j) => p.columns[j])
  return endpoints(op)
    ? names.join(' → ')
    : names.length === p.columns.length && equalOrder(allColumns(p), cols)
      ? 'All ' + names.length + ' measures'
      : names.join(' · ')
}
function summary(p, plan) {
  const { op, cols, rows: ids } = plan
  const all = p.rows,
    names = ids.map((i) => all[i].name)
  const lines = cols.map((j) => {
    const values = all.map((r) => r.v[j])
    const start = op === 'compare' ? all[ids[1]].v[j] : median(values)
    const end =
      op === 'mean'
        ? values.reduce((s, v) => s + v, 0) / values.length
        : op === 'median'
          ? start
          : all[ids[0]].v[j]
    return {
      name: p.columns[j],
      i: j,
      start,
      end,
      delta: end - start,
      score: end,
    }
  })
  const first = lines[0],
    last = lines.at(-1),
    one = lines.length === 1
  const leaders = [],
    kind = 'panels',
    focus = names[0] || ''
  let headline, detail, method
  if (paired(op)) {
    const [a, b = 'the median'] = names
    const above = lines.filter((x) => x.delta > 0).length,
      below = lines.filter((x) => x.delta < 0).length,
      equal = lines.length - above - below
    headline =
      op === 'trace' && !one
        ? `${a} goes from ${number(first.end)} to ${number(last.end)} (${moves(first.end, last.end)})`
        : one
          ? `${a} ${number(first.end)} · ${b} ${number(first.start)}`
          : `${a} vs ${b}`
    detail = `${a} is above ${b} on ${above} of ${lines.length} measures, below on ${below} and tied on ${equal}.`
    method =
      `Gap = ${a} minus ${b} in each column.` +
      (op === 'trace' ? ' The median includes the selected row.' : '')
  } else {
    headline = one
      ? `${labels[op].split(' ')[0]} · ${number(first.end)}`
      : `${number(first.end)} → ${number(last.end)} (${moves(first.end, last.end)})`
    detail = `${op === 'mean' ? 'Arithmetic mean' : 'Median'} across ${all.length} plotted rows per measure. Each row counts once.`
    method =
      op === 'mean'
        ? 'Sum the plotted values in each column and divide by the number of rows. Group sizes are not weights.'
        : 'Sort each column. Use the middle value, or the average of the middle two for an even count.'
  }
  return {
    headline,
    detail,
    method,
    lines,
    leaders,
    kind,
    focus,
    left: op === 'compare' ? names[1] : 'Median',
    right: paired(op) ? names[0] : op === 'mean' ? 'Mean' : 'Median',
    paired: paired(op),
    axis: 'Measure',
    metric: paired(op) ? 'Gap' : op === 'mean' ? 'Mean' : 'Median',
  }
}
function ranked(p, plan) {
  const { op, cols } = plan
  const [a, b] = cols,
    rank = op === 'rank',
    model = op === 'profile',
    pair = endpoints(op)
  let left = p.columns[a],
    right = p.columns[b ?? a]
  const places = rank ? cols.map((j) => ranks(p.rows, j, p.low)) : null
  let scores
  if (model) {
    const vectors = p.rows.map((r) => cols.map((j) => r.v[j]))
    if (vectors.length < 8)
      throw Error('Isolation Forest needs at least 8 plotted rows.')
    if (new Set(vectors.map((v) => v.join(','))).size < 4)
      throw Error(
        'Isolation Forest needs at least 4 distinct profiles in this comparison.',
      )
    scores = isolationScores(vectors)
    if (Math.max(...scores) - Math.min(...scores) < 1e-10)
      throw Error(
        'The model cannot distinguish these profiles. All isolation scores match.',
      )
  }
  const lines = p.rows
    .map(({ name, v }, i) => {
      const start = rank ? places[0].get(name).rank : v[a]
      const end = model
        ? scores[i]
        : rank
          ? places[1].get(name).rank
          : v[b ?? a]
      const delta = rank ? start - end : end - start
      const score = model
        ? end
        : op === 'gain'
          ? delta
          : op === 'loss'
            ? -delta
            : op === 'low'
              ? -end
              : op === 'high'
                ? end
                : Math.abs(delta)
      return {
        i,
        name,
        start: pair ? start : 0,
        end,
        score,
        delta: pair ? delta : 0,
      }
    })
    .sort((a, b) => b.score - a.score || a.i - b.i)
  const top = lines[0]
  const none = pair && top.score <= 0
  const leaders = none
    ? []
    : lines.filter((x) => x.score === top.score).map((x) => x.i)
  const names = leaders.map((i) => p.rows[i].name)
  const who = list(names)
  const headline = none
    ? {
        gain: 'No row increases',
        loss: 'No row decreases',
        change: 'All endpoints match',
        rank: 'All endpoint ranks match',
      }[op]
    : `${who}${leaders.length > 1 ? ' tie' : ''} · ${rank ? top.score + ' ' + (top.score === 1 ? 'place' : 'places') : op === 'change' ? number(top.score) : pair ? signed(top.delta) : display(op, top.end)}`
  const detail = none
    ? 'Every row is shown below. Try changing the comparison.'
    : model
      ? `Median isolation score ${median(scores).toFixed(4)}. A higher score means a profile was easier to isolate. It does not establish an error.`
      : single(op)
        ? `${leaders.length} of ${p.rows.length} rows at the ${op === 'high' ? 'maximum' : 'minimum'} in ${left}.`
        : lines
            .slice(0, Math.min(3, leaders.length))
            .map(
              (r) =>
                `${r.name} ${rank ? 'rank ' : ''}${number(r.start)} → ${number(r.end)}`,
            )
            .join('  ·  ') +
          (leaders.length > 3 ? `  ·  +${leaders.length - 3} more tied` : '')
  const method = model
    ? 'Isolation Forest fits 256 trees on the selected measures using the same fixed seed as Pattern explorer. Scores are not probabilities.'
    : rank
      ? `Rank 1 is the ${p.low ? 'lowest' : 'highest'} value. Tied rows share a rank. Order by absolute places moved. Positive movement means a rise toward rank 1.`
      : single(op)
        ? `Sort by ${left}, ${op === 'high' ? 'highest' : 'lowest'} first.`
        : `Change = ${right} minus ${left}. ${op === 'gain' ? 'Largest positive change first.' : op === 'loss' ? 'Most negative change first.' : 'Sort by absolute change and display the sign.'} Intermediate values are excluded.`
  const kind = rank
    ? 'rank'
    : pair && a === 0 && b === p.columns.length - 1
      ? 'change'
      : 'matrix'
  return {
    lines,
    leaders,
    headline,
    detail,
    method,
    kind,
    focus: names.length === 1 ? names[0] : '',
    paired: pair,
    metric: model ? 'Isolation' : rank ? 'Places' : pair ? 'Change' : 'Value',
    axis: 'Row',
    left,
    right,
  }
}
function calculate(p, plan) {
  const result =
    paired(plan.op) || ['mean', 'median'].includes(plan.op)
      ? summary(p, plan)
      : ranked(p, plan)
  return { ...result, plan, title: labels[plan.op], scope: scope(p, plan) }
}
// Exhaust the feasible alternatives for a table with at most eight measures.
// Never pick a new baseline just because it produces a larger effect.
function alternatives(p, result) {
  const { plan, leaders, lines } = result,
    { op, cols } = plan
  const all = allColumns(p)
  let variants = [],
    heading,
    comparison
  if (endpoints(op)) {
    heading = 'Change endpoints'
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const pair = cols[0] < cols[1] ? [i, j] : [j, i]
        if (!equalOrder(cols, pair))
          variants.push({ plan: { ...plan, cols: pair } })
      }
    // Prefer testing the same finish against the next possible starting point.
    variants.sort(
      (a, b) =>
        Number(b.plan.cols[1] === cols[1]) - Number(a.plan.cols[1] === cols[1]),
    )
  } else if (op === 'profile') {
    heading = 'Omit one measure'
    if (cols.length > 1)
      variants = cols.map((j) => ({
        label: 'Without ' + p.columns[j],
        plan: { ...plan, cols: cols.filter((k) => j !== k) },
      }))
  } else if (single(op)) {
    heading = 'Check other measures'
    variants = all
      .filter((j) => j !== cols[0])
      .map((j) => ({ plan: { ...plan, cols: [j] } }))
  } else if (paired(op)) {
    heading = 'Compare the gaps'
    // A negative gap is a counterexample to a positive gap, and vice versa.
    const sign = Math.sign(lines[0].delta)
    const different = lines.filter((x) => Math.sign(x.delta) !== sign)
    comparison =
      lines.length > 1
        ? `The direction of the gap differs from ${lines[0].name} on ${different.length} of ${lines.length - 1} other measures.`
        : 'Compare the gap across all measures.'
    variants = all
      .filter((j) => cols.length !== 1 || cols[0] !== j)
      .map((j) => ({ plan: { ...plan, cols: [j] } }))
  } else {
    heading = 'Change the summary'
    const other = op === 'mean' ? 'median' : 'mean'
    variants = [{ plan: { ...plan, op: other }, label: labels[other] }]
    comparison =
      'Compare the mean and median to check how the choice of summary affects the result.'
  }
  const checks = variants.map(({ label, plan: q }) => {
    const labelText = label || scope(p, q)
    try {
      const r = calculate(p, q)
      let answer = r.headline
      let differs = !same(leaders, r.leaders)
      if (paired(op)) {
        answer = 'Gap ' + signed(r.lines[0].delta)
        differs = Math.sign(r.lines[0].delta) !== Math.sign(lines[0].delta)
      } else if (op === 'mean' || op === 'median')
        differs = lines.some((v, i) => v.end !== r.lines[i].end)
      return { label: labelText, plan: q, answer, differs }
    } catch (e) {
      return { label: labelText, error: e.message }
    }
  })
  const valid = checks.filter((c) => !c.error)
  if (!comparison) {
    const count = valid.filter((c) => !c.differs).length
    comparison = valid.length
      ? `${count} of ${valid.length} other ${op === 'profile' ? 'fits' : 'comparisons'} ${leaders.length ? 'have the same leaders' : 'also have no leader'}.`
      : checks.length
        ? 'No alternative can be scored.'
        : op === 'profile'
          ? 'Only one measure remains.'
          : 'Only one endpoint pair is available.'
    if (valid.length < checks.length)
      comparison += ` ${checks.length - valid.length} unavailable.`
  }
  return { checks, heading, comparison }
}
export function answer(p, plan) {
  const result = calculate(p, plan)
  return { ...result, ...alternatives(p, result) }
}
export function ask(p, q, previous) {
  const prev = previous && { ...previous.plan, leaders: previous.leaders }
  const plan = parseQuestion(p, q, prev)
  if (plan.action === 'explain') return { ...previous, explain: true }
  if (plan.action === 'challenge') {
    const option =
      previous.checks.find((c) => c.differs) ||
      previous.checks.find((c) => !c.error)
    if (!option)
      throw Error(
        previous.comparison + ' Open the exact values to inspect this result.',
      )
    return { ...answer(p, option.plan), challenge: option.label }
  }
  return answer(p, plan)
}
