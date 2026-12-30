import { check, project, csv } from './data.js'
export const modes = {
  plain: 'Plain text with advice',
  linked: 'Highlight citation with advice',
  hidden: 'Plain text without advice',
  only: 'Highlight without advice',
}
const choices = ['Accept', 'Reject']
export const fields = [
  'question',
  'first',
  'second',
  'answer',
  'cite',
  'advice',
  'correct',
]
export function design(bank) {
  return {
    format: 'plotwitness/design-1',
    title: 'Checking the evidence',
    arms: [
      { label: 'Plain', mode: 'plain' },
      { label: 'Linked', mode: 'linked' },
    ],
    tasks: bank.items.map(
      ([, question, first, second, answer, cite, advice, key]) => ({
        question,
        first,
        second,
        answer,
        cite,
        advice,
        correct: key ? 'Accept' : 'Reject',
      }),
    ),
  }
}
export function normalize(d) {
  if (
    d?.format !== 'plotwitness/design-1' ||
    d.arms?.length !== 2 ||
    !Array.isArray(d.tasks)
  )
    throw Error('Choose a PlotWitness design JSON.')
  const arms = d.arms.map((a) => {
    if (typeof a.mode !== 'string' || !Object.hasOwn(modes, a.mode))
      throw Error('Choose a supported presentation.')
    return { label: check(a.label, 26, 'Condition label'), mode: a.mode }
  })
  if (arms[0].label === arms[1].label || arms[0].mode === arms[1].mode)
    throw Error('Use two different condition labels and presentations.')
  if (d.tasks.length < 4 || d.tasks.length > 24 || d.tasks.length % 2)
    throw Error('Use 4–24 tasks, split equally into two blocks.')
  const tasks = d.tasks.map((t, i) => {
    const k = 'Task ' + (i + 1) + ' · '
    if (
      ![1, 2].includes(t.cite) ||
      !choices.includes(t.advice) ||
      !choices.includes(t.correct)
    )
      throw Error(k + 'use citation 1 or 2 and Accept or Reject.')
    return {
      question: check(t.question, 160, k + 'question'),
      first: check(t.first, 400, k + 'line 1'),
      second: check(t.second, 400, k + 'line 2'),
      answer: check(t.answer, 100, k + 'answer'),
      cite: t.cite,
      advice: t.advice,
      correct: t.correct,
    }
  })
  return {
    format: d.format,
    title: check(d.title, 70, 'Study name'),
    arms,
    tasks,
  }
}
export function readTasks(text, d) {
  const { headers, rows } = csv(text)
  if (
    headers.length !== fields.length ||
    fields.some((f) => !headers.includes(f))
  )
    throw Error('Use the seven headers in the task template.')
  return normalize({
    ...d,
    tasks: rows.map((row) => {
      const t = Object.fromEntries(headers.map((h, i) => [h, row[i]]))
      if (!['1', '2'].includes(t.cite)) throw Error('Citations must be 1 or 2.')
      return { ...t, cite: Number(t.cite) }
    }),
  })
}
export function taskTemplate(d) {
  const q = (v) => '"' + String(v).replaceAll('"', '""') + '"'
  return [
    fields.join(','),
    ...d.tasks.map((t) => fields.map((k) => q(t[k])).join(',')),
  ].join('\r\n')
}
export async function version(plan) {
  const bytes = new TextEncoder().encode(JSON.stringify(normalize(plan)))
  if (!globalThis.crypto?.subtle)
    throw Error(
      'Open Studio in a modern browser on HTTPS or from its offline file to identify the design.',
    )
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')
}
export function planOrder(count, group) {
  const size = count / 2
  return Array.from({ length: count }, (_, i) => ({
    task: (i + (group > 2 ? size : 0)) % count,
    arm: (Math.floor(i / size) + group - 1) % 2,
  }))
}
export function publicView(d, revision) {
  return {
    title: d.title,
    revision,
    modes: d.arms.map((a) => a.mode),
    tasks: d.tasks.map(({ question, first, second, answer, cite, advice }) => ({
      question,
      first,
      second,
      answer,
      cite,
      advice,
    })),
    orders: [1, 2, 3, 4].map((g) => planOrder(d.tasks.length, g)),
  }
}
export function analyze(plan, revision, batch) {
  const d = normalize(plan)
  if (!batch.length || batch.length > 500)
    throw Error('Select 1–500 complete sessions from the same study.')
  const seen = new Set(),
    counts = [0, 0, 0, 0],
    n = d.tasks.length
  const metrics = [
    'Accuracy',
    'High confidence',
    'High-confidence errors',
    'Interrupted trials',
  ]
  const sums = metrics.map(() => [0, 0])
  for (const [index, s] of batch.entries()) {
    const bad = 'File ' + (index + 1)
    if (s?.format !== 'plotwitness/response-1' || s.revision !== revision)
      throw Error(
        bad +
          ' belongs to a different design. Open the original unchanged design.',
      )
    if (
      typeof s.id !== 'string' ||
      !/^[a-f0-9]{32}$/.test(s.id) ||
      !Number.isInteger(s.group) ||
      s.group < 1 ||
      s.group > 4 ||
      !Array.isArray(s.trials) ||
      s.trials.length !== n
    )
      throw Error(bad + ' is incomplete or invalid.')
    if (seen.has(s.id))
      throw Error('Duplicate session. Include one copy of each result.')
    seen.add(s.id)
    counts[s.group - 1]++
    const order = planOrder(n, s.group)
    s.trials.forEach((t, i) => {
      const { task, arm } = order[i]
      if (
        t?.task !== task ||
        t.arm !== arm ||
        !choices.includes(t.decision) ||
        !['Low', 'Medium', 'High'].includes(t.confidence) ||
        typeof t.interrupted !== 'boolean' ||
        !Number.isSafeInteger(t.ms) ||
        t.ms < 0
      )
        throw Error(
          bad +
            ', trial ' +
            (i + 1) +
            ' has invalid order, condition or answers.',
        )
      const ok = t.decision === d.tasks[task].correct,
        high = t.confidence === 'High'
      ;[ok, high, high && !ok, t.interrupted].forEach(
        (value, k) => (sums[k][arm] += Number(value)),
      )
    })
  }
  const total = (batch.length * n) / 2
  const rows = metrics.map((name, i) => ({
    name,
    v: sums[i].map((a) => (a * 100) / total),
  }))
  const info = `${batch.length} session${batch.length === 1 ? '' : 's'} · ${total} trials per condition · Groups ${counts.join('/')} · Descriptive only`
  return project({
    rows,
    columns: d.arms.map((a) => a.label),
    info,
    title: d.title,
    unit: 'Share of trials (%)',
    kind: 'change',
    source: 'Study ' + revision.slice(0, 12),
    note: 'Each measure uses all trials in that condition. Change is in percentage points. The two conditions use different tasks per session.',
    focus: 'Accuracy',
  })
}
