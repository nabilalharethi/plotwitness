// English question grammar for a validated Studio table. Only return indices
// into the current table and a known operation, never executable expressions.
const norm = (s) =>
  s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
const word = (c) => !!c && /[\p{L}\p{N}_]/u.test(c)
const unique = (a) => [...new Set(a)]
const ordinals = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
]
export const allColumns = (p) => p.columns.map((_, i) => i)
export const endpoints = (op) => ['gain', 'loss', 'change', 'rank'].includes(op)
export const single = (op) => ['high', 'low'].includes(op)
export const paired = (op) => ['compare', 'trace'].includes(op)
export class UnsupportedAnalysis extends Error {}
const clarify = (message) => {
  throw Error(message)
}
function labels(p, question) {
  const fields = [
    ...p.rows.map(({ name }, i) => ({ name, i, row: true })),
    ...p.columns.map((name, i) => ({ name, i, row: false })),
  ]
  for (const f of fields) f.key = norm(f.name)
  fields.sort((a, b) => b.key.length - a.key.length)
  const measures = [],
    rows = []
  const raw = question
    .normalize('NFKC')
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
  const s = raw.toLowerCase()
  let rest = ''
  for (let i = 0; i < s.length; ) {
    let found
    if (s[i] === '"') {
      const match = /^"((?:[^"]|"")*)"/.exec(s.slice(i))
      if (!match)
        clarify('Close the double quotes around the row or column name.')
      const end = i + match[0].length - 1
      const exact = raw.slice(i + 1, end).replaceAll('""', '"')
      found = fields.filter(
        (f) => f.name.normalize('NFKC').replace(/\s+/g, ' ') === exact,
      )
      if (!found.length) found = fields.filter((f) => f.key === norm(exact))
      if (!found.length)
        clarify(
          'No matching label for “' +
            exact +
            '”. Check the names under Table labels.',
        )
      i = end + 1
    } else {
      const hit =
        !word(s[i - 1]) &&
        fields.find(
          (f) =>
            (!vocabulary.has(f.key) ||
              f.key === 'before' ||
              f.key === 'after' ||
              (f.key === 'a' && raw[i] === 'A')) &&
            s.startsWith(f.key, i) &&
            !word(s[i + f.key.length]),
        )
      if (!hit) {
        if ('@#'.includes(s[i])) clarify('Use a name from Table labels.')
        rest += s[i++]
        continue
      }
      found = fields.filter((f) => f.key === hit.key)
      i += hit.key.length
    }
    if (found.length !== 1)
      clarify(
        'That label is ambiguous. Use double quotes with the exact spelling, or rename duplicate labels.',
      )
    const hit = found[0]
    if (hit.row) rows.push(hit.i)
    else measures.push(hit.i)
    rest += hit.row ? ' @ ' : ' # '
  }
  return { rows, measures, rest }
}
const vocabulary = new Set(
  'a an the are was is were has had have did do does can please show me tell give draw make chart plot graph visualize find list identify display see calculate check what which who where how many much big biggest greatest larger largest smallest most least more less changed changes change strongest shown differ difference differences absolute net size between from to across with and against vs versus compare comparing comparison gap values value results result data dataset table rows row groups group labels label languages language series scores score points total all each every two both in on at for by of over get got went up down rose rise increased increasing increase increases gains gain gained improvement improvements improved improves improve lost losses loss fell falling fall drops drop dropped decrease decreased declines decline declined lower higher ended ends start starting starts end ending finish rank ranks position positions movement moved move places top bottom highest maximum max lowest minimum min leading lead leads leader leaders won wins unusual outlier outliers anomaly anomalies anomalous profile profiles different stands stand out isolation forest isolated average mean median typical trend trends path paths about instead now just only then next that those these this they it them their same other one order layout layouts option options measure measures column columns if we use using as baseline first last final before after correct answers answer perform performed performance best worst you could would goes will still true holds hold when switch replace better worse doing look like # @'.split(
    ' ',
  ),
)
const unsupported =
  'Try “Who gained the most?”, “Which row is most unusual?” or compare two row names. Use double quotes for labels that are also common words.'

export function parseQuestion(p, q, prev) {
  if (typeof q !== 'string' || !q.trim() || q.length > 240)
    clarify('Enter a question of up to 240 characters.')
  const n = norm(q).replace(/[?.!]+$/, '')
  if (
    /^(why|why is that|explain|show (the )?(work|math|evidence|calculation)|how (did you|was that) (calculate|calculated|compute|computed)( that| it)?|how do you know)$/.test(
      n,
    )
  ) {
    if (!prev) clarify('Ask a question before requesting its evidence.')
    return { action: 'explain' }
  }
  if (
    /^(challenge( (this|that|it|the result|the answer))?|test (this|that|it)|is that (stable|robust|always true)|are you sure|does (that|this|it|the lead) (still )?hold( up)?|show (me )?(a |an )?(counterexample|alternative|exception)|what if we change the baseline)$/.test(
      n,
    )
  ) {
    if (!prev) clarify('Ask a question first, then challenge the answer.')
    return { action: 'challenge' }
  }
  const { rows, measures, rest } = labels(p, q)
  let text = rest
    .replace(/[?,.!:;()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (
    /\b(why|causes?|caused|predict|forecast|significan\w*|confidence|causal|prove|p-value)\b/.test(
      text,
    )
  )
    throw new UnsupportedAnalysis(
      'The table can show descriptive differences. It cannot establish causes, statistical significance or future outcomes.',
    )
  if (/%|\b(percent|percentage|relative|ratio)\b/.test(text))
    throw new UnsupportedAnalysis(
      'I can calculate changes in the original units. Ask for the largest gain or compare two rows.',
    )
  const all = allColumns(p),
    last = all.at(-1),
    cols = []
  const omit =
    /\b(without|omit|omitting|remove|removing|exclude|excluding|leave out|drop column)\b/.test(
      text,
    )
  text = text.replace(
    /\b(without|omit|omitting|remove|removing|exclude|excluding|leave out|drop column)\b/g,
    ' ',
  )
  let next = 0
  text = text
    .replace(
      /#|\b(first|second|third|fourth|fifth|sixth|seventh|eighth|last|final)\b|\b(?:column|measure|layout)\s+(\d+)\b/g,
      (_, ordinal, num) => {
        const j = ordinal
          ? /last|final/.test(ordinal)
            ? last
            : ordinals.indexOf(ordinal)
          : num
            ? Number(num) - 1
            : measures[next++]
        if (!all.includes(j))
          clarify('That column is outside the current table.')
        cols.push(j)
        return ' # '
      },
    )
    .replace(/\s+/g, ' ')
    .trim()
  const unknown = text.split(' ').filter((x) => x && !vocabulary.has(x))
  if (unknown.length)
    clarify('I could not match “' + unknown.join(' ') + '”. ' + unsupported)
  if (cols.length > 2 || unique(cols).length !== cols.length)
    clarify('Choose one measure or two different measures.')
  if (rows.length > 2 || unique(rows).length !== rows.length)
    clarify('Use one row name or two different names.')
  if (omit) {
    if (
      !prev ||
      cols.length !== 1 ||
      rows.length ||
      !/^(?:(?:what|if|we|the|now|column|measure|layout|instead|and|it|that|use|is|this|true|still|does|hold|when|#) *)+$/.test(
        text,
      )
    )
      clarify('After asking a question, try “Without the first column?”')
    const j = cols[0]
    const pool = endpoints(prev.op) ? all : prev.cols
    if (!pool.includes(j))
      clarify('That measure is already outside the comparison.')
    const remaining = pool.filter((x) => x !== j)
    if (remaining.length < (endpoints(prev.op) ? 2 : 1))
      clarify('There are too few measures left. Try a different comparison.')
    if (endpoints(prev.op)) {
      const [a, b] = prev.cols
      if (a !== j && b !== j)
        clarify('That measure is already outside the endpoints.')
      const step = a < b ? 1 : -1
      const next = a === j ? [a + step, b] : [a, b - step]
      if (next[0] === next[1])
        clarify('Choose two different endpoints to compare.')
      return { op: prev.op, rows: prev.rows, cols: next }
    }
    return { op: prev.op, rows: prev.rows, cols: remaining }
  }
  if (
    /\b(them|those|these|they|leaders)\b/.test(text) &&
    /\b(compare|vs|versus|difference|gap)\b/.test(text) &&
    !rows.length
  ) {
    if (prev?.leaders?.length !== 2)
      clarify(
        'Name two rows to compare. The last result did not have exactly two leaders.',
      )
    rows.push(...prev.leaders)
  }
  if (/\b(compare|vs|versus|against)\b/.test(text) && rows.length === 1) {
    if (
      prev?.rows.length === 1 &&
      /\b(it|that|this)\b/.test(text) &&
      rows[0] !== prev.rows[0]
    )
      rows.unshift(prev.rows[0])
    else clarify('Name two different rows to compare.')
  }
  if (
    !rows.length &&
    /\b(it|they|its)\b/.test(text) &&
    prev?.rows.length &&
    /\b(trend|compare|change|did)\b/.test(text)
  )
    rows.push(...prev.rows)
  if (
    /\b(compare|vs|versus|against)\b/.test(text) &&
    !rows.length &&
    cols.length !== 2
  )
    clarify('Name two rows or two measures to compare.')
  const rank = /\b(rank|ranks|places|position|positions)\b/.test(text)
  const gain = /\b(gain\w*|improv\w*|increase\w*|rose|rise|up)\b/.test(text)
  const loss =
    /\b(loss\w*|lost|fell|fall\w*|drop\w*|declin\w*|decreas\w*|down)\b/.test(
      text,
    )
  const avg = /\b(average|mean|median|typical)\b/.test(text)
  const profile =
    /\b(unusual|anomal\w*|outlier\w*|isolat\w*|stands? out)\b/.test(text)
  const peak =
    /\b(highest|maximum|max|top|lead\w*|won|wins|best|lowest|minimum|min|bottom|worst)\b/.test(
      text,
    )
  const change =
    /\b(change\w*|difference\w*|gap|moved|move|movement|trend\w*|path\w*|compare|vs|versus)\b/.test(
      text,
    )
  if (
    /\b(least|smallest|better|worse|more|less|higher|lower|total|many)\b/.test(
      text,
    ) ||
    (gain && loss) ||
    (/\b(highest|maximum|max|top|best)\b/.test(text) &&
      /\b(lowest|minimum|min|bottom|worst)\b/.test(text)) ||
    (avg && /\bmedian\b/.test(text) && /\b(average|mean)\b/.test(text)) ||
    (peak && profile)
  )
    clarify(
      'Please specify a single comparison, such as highest value, largest gain or largest drop.',
    )
  const previous = prev && { op: prev.op, cols: prev.cols, rows: prev.rows }
  if (rows.length) {
    if (
      profile ||
      avg ||
      rank ||
      peak ||
      /\b(most|biggest|largest|greatest)\b/.test(text)
    )
      clarify(
        'Ask for a row by name to inspect its values, or ask about the whole table without a row name.',
      )
    return {
      op: rows.length === 2 ? 'compare' : 'trace',
      rows,
      cols: cols.length ? cols : all,
    }
  }
  if (
    (profile && (avg || change || gain || loss || rank)) ||
    (avg && (change || gain || loss || peak || rank)) ||
    (rank && (gain || loss || peak))
  )
    clarify('Ask about one metric at a time. Try “Who changed rank the most?”')
  const lowerIsBetter = p.low && /\b(improv\w*|best|worst)\b/.test(text)
  let op
  if (profile) op = 'profile'
  else if (avg) op = /\b(median|typical)\b/.test(text) ? 'median' : 'mean'
  else if (rank) op = 'rank'
  else if (gain) op = lowerIsBetter ? 'loss' : 'gain'
  else if (loss) op = 'loss'
  else if (change) op = 'change'
  else if (peak) {
    const lowest = /\b(lowest|minimum|min|bottom|worst)\b/.test(text)
    op = lowest !== lowerIsBetter ? 'low' : 'high'
  }
  if (!op && cols.length === 2 && !previous) op = 'change'
  if (!op && cols.length && previous) {
    if (
      !/\b(what|how|about|if|start|starting|end|ending|use|instead|now|with|from|to|and|same|baseline|switch)\b/.test(
        text,
      ) &&
      text !== '#'
    )
      clarify(unsupported)
    op = previous.op
  }
  if (!op) clarify(unsupported)
  if (endpoints(op)) {
    let pair = cols
    if (!cols.length)
      pair =
        previous &&
        endpoints(previous.op) &&
        /\b(instead|now|what about|same)\b/.test(text)
          ? previous.cols
          : [0, last]
    if (cols.length === 1) {
      const [a, b] =
        previous && endpoints(previous.op) ? previous.cols : [0, last]
      pair = /\b(end|ending|ends|finish|to)\b/.test(text)
        ? [a, cols[0]]
        : [cols[0], b]
    }
    if (pair[0] === pair[1])
      clarify(
        'Choose two different endpoints. Try “From the first to the last column”.',
      )
    return { op, rows: [], cols: pair }
  }
  if (single(op) && cols.length > 1)
    clarify('Choose one measure for the highest or lowest value.')
  return {
    op,
    cols: cols.length ? cols : single(op) ? [last] : all,
    rows: paired(op) ? previous.rows : [],
  }
}
