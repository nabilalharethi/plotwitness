// Isolation Forest (Liu, Ting & Zhou, ICDM 2008). The editor caps the table
// at 40 rows, so each tree sees all rows. We need only the training scores,
// and can accumulate leaf lengths directly without retaining any trees.
import { ranks } from './data.js'
export const trees = 256
export function isolationScores(values) {
  const n = values.length
  // Unsplit identical profiles have h(x) = c(n), exactly. Avoid accumulating
  // floating point noise over repeated identical leaves or assigning a winner.
  if (n < 2 || values.every((row) => row.every((x, j) => x === values[0][j])))
    return values.map(() => 0.5)
  const limit = Math.ceil(Math.log2(n))
  const cost = [0, 0]
  for (let k = 2; k <= n; k++) cost[k] = cost[k - 1] + 2 / k
  const depthSum = new Float64Array(n)
  let state = 0x5eed0421
  function random() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  function split(ids, depth) {
    const bounds = []
    if (ids.length > 1 && depth < limit) {
      for (let j = 0; j < values[0].length; j++) {
        let lo = Infinity,
          hi = -Infinity
        for (const i of ids) {
          const v = values[i][j]
          lo = Math.min(lo, v)
          hi = Math.max(hi, v)
        }
        if (lo < hi) bounds.push([j, lo, hi])
      }
    }
    if (!bounds.length) {
      const length = depth + cost[ids.length]
      for (const i of ids) depthSum[i] += length
      return
    }
    const [j, lo, hi] = bounds[Math.floor(random() * bounds.length)]
    const cut = lo + random() * (hi - lo)
    // Even adjacent representable numbers must give two nonempty children.
    const threshold = cut >= hi ? lo : cut
    const left = [],
      right = []
    for (const i of ids) (values[i][j] <= threshold ? left : right).push(i)
    split(left, depth + 1)
    split(right, depth + 1)
  }
  const ids = values.map((_, i) => i)
  for (let t = 0; t < trees; t++) split(ids, 0)
  return Array.from(depthSum, (d) => 2 ** (-d / trees / cost[n]))
}
export function median(values) {
  const a = [...values].sort((a, b) => a - b),
    mid = Math.floor(a.length / 2)
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2
}
const pos = (values, i) => 1 + values.filter((x) => x > values[i]).length
const tied = (values, i) => values.filter((x) => x === values[i]).length
const last = (v) => v.at(-1)
const number = (v) => String(Number(v.toPrecision(6)))
const signed = (v) => (v > 0 ? '+' : '') + number(v)
function excursion(v) {
  let j = 0,
    distance = 0
  const lo = Math.min(v[0], last(v)),
    hi = Math.max(v[0], last(v))
  for (let i = 1; i < v.length - 1; i++) {
    const d = Math.max(lo - v[i], v[i] - hi)
    if (d > distance) {
      distance = d
      j = i
    }
  }
  return { j, distance }
}
export const topics = [
  {
    id: 'profile',
    name: 'Unusual profiles',
    kind: 'matrix',
    metric: 'Isolation score',
    why: 'A heatmap keeps every value visible. Scan across the highlighted row, then compare it with its neighbors.',
    method:
      'Isolation Forest fits 256 random trees to the plotted rows. Higher scores mean it took fewer splits to separate that row. Scores depend on the comparison set. They are neither probabilities nor proof of an error.',
  },
  {
    id: 'inside',
    name: 'Hidden peaks and dips',
    kind: 'panels',
    metric: 'Distance outside endpoints',
    why: 'Small multiples show every intermediate value on a shared scale. An endpoint comparison would miss this feature.',
    method:
      'This measures the largest distance of an interior value above both endpoints or below both endpoints. It depends on column order. Equal peaks or dips use the first occurrence.',
  },
  {
    id: 'rank',
    name: 'Rank movement',
    kind: 'rank',
    metric: 'Places moved',
    why: 'Rank paths trace relative position across the columns. The printed values show whether a change of rank came with a change of value.',
    method:
      'Rows are ordered by absolute change between first and last rank. Equal values share a rank and the next rank skips the tied positions. Other rows can change a rank even if its own value stays fixed.',
  },
  {
    id: 'change',
    name: 'Endpoint change',
    kind: 'change',
    metric: 'Absolute change',
    why: 'The change plot puts both endpoints on the same axis. Compare their distance and check the sign of the difference.',
    method:
      'Ranked by the absolute difference between the last and first measures. The figure prints signed changes. Values between the endpoints do not enter this calculation.',
  },
]
export function analyzeTable({ rows, columns, low }) {
  const vectors = rows.map((r) => r.v)
  const medians = columns.map((_, j) => median(vectors.map((v) => v[j])))
  const places = columns.map((_, j) => {
    const m = ranks(rows, j, low)
    return rows.map(({ name }) => m.get(name).rank)
  })
  const extremes = vectors.map(excursion)
  const scores = {
    inside: extremes.map((e) => e.distance),
    change: vectors.map((v) => Math.abs(last(v) - v[0])),
    rank: rows.map((_, i) => Math.abs(last(places)[i] - places[0][i])),
  }
  const disabled = {}
  if (rows.length < 8) disabled.profile = 'Needs at least 8 rows.'
  else if (new Set(vectors.map((v) => v.join(','))).size < 4)
    disabled.profile = 'Needs at least 4 distinct profiles.'
  else {
    scores.profile = isolationScores(vectors)
    if (Math.max(...scores.profile) - Math.min(...scores.profile) < 1e-10)
      disabled.profile = 'All profiles have the same score.'
  }
  if (columns.length < 3) disabled.inside = 'Needs at least 3 measures.'
  else if (!scores.inside.some(Boolean))
    disabled.inside = 'All middle values stay between the endpoints.'
  if (!scores.change.some(Boolean))
    disabled.change = 'Every row has matching endpoints.'
  if (!scores.rank.some(Boolean)) disabled.rank = 'All endpoint ranks match.'
  const without = []
  if (!disabled.profile) {
    for (let j = 0; j < columns.length; j++) {
      const reduced = vectors.map((v) => v.filter((_, k) => k !== j))
      const result = isolationScores(reduced)
      // Report ties explicitly, including the case where no variation remains.
      without.push(
        rows.map((_, i) => ({ place: pos(result, i), ties: tied(result, i) })),
      )
    }
  }
  const findings = topics.map((topic) => {
    const metric = scores[topic.id]
    const order = disabled[topic.id]
      ? []
      : rows.map((_, i) => i).sort((a, b) => metric[b] - metric[a] || a - b)
    return {
      ...topic,
      metricValues: metric,
      order,
      disabled: disabled[topic.id],
    }
  })
  return { findings, medians, places, extremes, without }
}
function score(v) {
  return v.toFixed(4)
}
export function describe(p, analysis, finding, i) {
  const { columns, rows } = p,
    { name, v } = rows[i],
    { places, extremes, without } = analysis
  const { id, metricValues: metric } = finding
  const first = v[0],
    end = last(v),
    value = metric[i]
  const place = pos(metric, i),
    ties = tied(metric, i)
  let headline,
    caption,
    detail = ''
  if (id === 'profile') {
    headline =
      place === 1
        ? ties > 1
          ? 'Joint highest isolation score'
          : 'Highest isolation score'
        : 'Isolation profile'
    caption = `${name} scored ${score(value)} on the isolation model. The median for all ${rows.length} rows was ${score(median(metric))}.`
    const top = without.filter(
      (col) => col[i].place === 1 && col[i].ties === 1,
    ).length
    const worst = without
      .map((col) => col[i])
      .reduce((a, b) => (a.place > b.place ? a : b))
    const j = without.findIndex((col) => col[i] === worst)
    detail = `This row ranked first outright in ${top} of ${columns.length} runs that left out one measure.`
    if (worst.place > place)
      detail += ` Without ${columns[j]}, it fell to ${worst.ties > 1 ? 'joint ' : ''}rank ${worst.place}.`
  } else if (id === 'inside') {
    const { j, distance } = extremes[i]
    const high = v[j] > Math.max(first, end)
    headline = distance
      ? high
        ? 'Peak above both endpoints'
        : 'Dip below both endpoints'
      : 'Within the endpoint range'
    caption = distance
      ? `${name} reached ${number(v[j])} in ${columns[j]}. Its first and last values were ${number(first)} and ${number(end)}.`
      : `All intermediate values for ${name} fell between ${number(Math.min(first, end))} and ${number(Math.max(first, end))}, inclusive.`
    if (distance)
      detail = `The ${high ? 'peak' : 'dip'} is ${number(distance)} ${high ? 'above the higher' : 'below the lower'} endpoint.`
  } else if (id === 'rank') {
    const from = places[0][i],
      to = last(places)[i]
    const rank = (col) => `${tied(col, i) > 1 ? 'joint ' : ''}rank ${col[i]}`
    headline =
      from === to
        ? 'Same rank at both ends'
        : `${from > to ? 'Up' : 'Down'} ${value} ${value === 1 ? 'place' : 'places'}`
    caption = `${name} held ${rank(places[0])} on the first measure and ${rank(last(places))} on the last. ${p.low ? 'Lowest' : 'Highest'} value ranks first.`
    detail = `The value changed by ${signed(end - first)}. Rank movement depends on all ${rows.length} rows.`
  } else {
    headline =
      first === end
        ? 'Same value at both ends'
        : `${end > first ? 'Increase' : 'Decrease'} of ${number(value)}`
    caption = `${name} went from ${number(first)} in ${columns[0]} to ${number(end)} in ${last(columns)}. The difference was ${signed(end - first)}.`
    if (columns.length > 2)
      detail = 'Only the first and last measures appear in this view.'
  }
  const short = `${name} moved from ${number(first)} to ${number(end)} between the first and last measures.`
  if (caption.length > 150) {
    if (id === 'inside' && value > 0)
      caption = `${name} reached ${number(v[extremes[i].j])} at measure ${extremes[i].j + 1}. Endpoints were ${number(first)} and ${number(end)}.`
    else if (id === 'change') caption = short
  }
  return { headline, caption, detail, place, ties }
}
