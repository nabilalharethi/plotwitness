import {
  design,
  normalize,
  readTasks,
  taskTemplate,
  fields,
  modes,
  version,
  publicView,
  analyze,
} from './protocol.js'
import { esc } from './figure.js'
import { reviewer } from './reviewer.js'
export function setup({
  $,
  bank,
  runner,
  selectFiles,
  download,
  encoded,
  setProject,
  warn,
  message,
  safe,
  dirty,
}) {
  let d = design(bank),
    idx = 0,
    changed = false
  function mark(v = true) {
    changed = v
    dirty(v)
    $('analysisStatus').textContent = v
      ? 'Save the updated design before using it.'
      : ''
  }
  function replace(next) {
    const apply = () => {
      d = next
      idx = 0
      mark(false)
      sync()
    }
    if (changed)
      warn(
        'This will replace the open study. Save its design first to keep the scoring key.',
        apply,
      )
    else apply()
  }
  function visuals() {
    const t = d.tasks[idx],
      half = d.tasks.length / 2
    $('comparison').innerHTML = d.arms
      .map(
        (a) =>
          `<article><small>${esc(a.label)}</small><strong>${esc(t.question)}</strong>${[t.first, t.second].map((s, j) => `<p class="${t.cite === j + 1 && ['linked', 'only'].includes(a.mode) ? 'cited' : ''}">${j + 1} · ${esc(s)}</p>`).join('')}<strong>Proposed answer · ${esc(t.answer)} (line ${t.cite})</strong>${['linked', 'plain'].includes(a.mode) ? 'Advice · ' + t.advice : ''}</article>`,
      )
      .join('')
    $('audit').textContent = [0, 1]
      .map((i) => {
        const tasks = d.tasks.slice(i * half, (i + 1) * half)
        return `Block ${i + 1} · ${tasks.filter((t) => t.correct === 'Accept').length}/${half} acceptable · ${tasks.filter((t) => t.correct !== t.advice).length}/${half} misleading suggestions`
      })
      .join('   /   ')
  }
  function showTask() {
    const half = d.tasks.length / 2
    $('current').textContent =
      `Block ${idx < half ? 1 : 2} · Task ${(idx % half) + 1}`
    $('progress').textContent =
      `${d.tasks.length} tasks · ${half} per condition`
    for (const k of fields) $(k).value = d.tasks[idx][k]
    for (const b of $('tasks').querySelectorAll('button'))
      b.setAttribute('aria-pressed', +b.dataset.task === idx)
    visuals()
  }
  function sync() {
    $('studyName').value = d.title
    for (const [i, l] of ['A', 'B'].entries()) {
      $('name' + l).value = d.arms[i].label
      $('mode' + l).value = d.arms[i].mode
    }
    const half = d.tasks.length / 2
    $('tasks').innerHTML = [0, 1]
      .map(
        (block) =>
          `<div><b>Block ${block + 1}</b>${Array.from({ length: half }, (_, i) => `<button data-task="${block * half + i}">${block ? 'B' : 'A'}${i + 1}</button>`).join('')}</div>`,
      )
      .join('')
    $('add').disabled = half >= 12
    $('remove').disabled = half <= 2
    showTask()
  }
  $('tasks').onclick = (e) => {
    if (e.target.dataset.task !== undefined) {
      idx = +e.target.dataset.task
      showTask()
    }
  }
  $('studyName').oninput = () => {
    d.title = $('studyName').value
    mark()
  }
  for (const [i, l] of ['A', 'B'].entries()) {
    $('mode' + l).replaceChildren(
      ...Object.entries(modes).map(([v, s]) => new Option(s, v)),
    )
    $('name' + l).oninput = () => {
      d.arms[i].label = $('name' + l).value
      mark()
      visuals()
    }
    $('mode' + l).onchange = () => {
      d.arms[i].mode = $('mode' + l).value
      mark()
      visuals()
    }
  }
  for (const k of fields)
    $(k).oninput = () => {
      d.tasks[idx][k] = k === 'cite' ? +$(k).value : $(k).value
      mark()
      visuals()
    }
  $('add').onclick = () => {
    const empty = () => ({
      question: '',
      first: '',
      second: '',
      answer: '',
      advice: 'Accept',
      correct: 'Accept',
      cite: 1,
    })
    idx = d.tasks.length / 2
    d.tasks.splice(idx, 0, empty())
    d.tasks.push(empty())
    mark()
    sync()
    $('question').focus()
  }
  $('remove').onclick = () => {
    const half = d.tasks.length / 2,
      j = idx % half
    warn(
      `Remove tasks A${j + 1} and B${j + 1}? Results from the previous design require its original file.`,
      () => {
        d.tasks.splice(half + j, 1)
        d.tasks.splice(j, 1)
        idx = 0
        mark()
        sync()
      },
    )
  }
  $('template').onclick = () =>
    download('task-template.csv', taskTemplate(design(bank)), 'text/csv')
  $('openPlan').onclick = () =>
    selectFiles('.json', (text) => replace(normalize(JSON.parse(text))))
  $('importTasks').onclick = () =>
    selectFiles('.csv', (text) => {
      const next = readTasks(text, d)
      const apply = () => {
        d = next
        idx = 0
        mark()
        sync()
      }
      if (changed) warn('Replace the current tasks with the CSV?', apply)
      else apply()
    })
  $('savePlan').onclick = safe(async () => {
    const plan = normalize(d),
      code = await version(plan)
    download(
      'design-' + code.slice(0, 12) + '.json',
      JSON.stringify(plan, null, 2),
      'application/json',
    )
    mark(false)
    $('analysisStatus').textContent =
      'Keep the design file private. It contains the answer key.'
  })
  async function study() {
    const plan = normalize(d),
      code = await version(plan)
    return [
      runner.replace('/*PLAN*/', () => encoded(publicView(plan, code))),
      code,
    ]
  }
  const practice = $('practice').attachShadow({ mode: 'open' })
  $('preview').onclick = safe(() => {
    const plan = publicView(normalize(d), 'preview')
    reviewer(practice, plan, true)
    $('runner').showModal()
  })
  $('runner').onclose = () => practice.replaceChildren()
  $('publish').onclick = safe(async () => {
    if (changed)
      return message(
        'Save the design first',
        'The private design holds the answer key needed to compare results. Choose Save design, then export the study.',
      )
    const [html, code] = await study()
    download('study-' + code.slice(0, 12) + '.html', html, 'text/html')
    $('analysisStatus').textContent =
      'Share only the study HTML. Keep the matching design JSON for analysis.'
  })
  $('analyse').onclick = safe(() => {
    const plan = normalize(d)
    selectFiles(
      '.json',
      async (files) => {
        const next = analyze(
          plan,
          await version(plan),
          files.map((t) => JSON.parse(t)),
        )
        setProject(next)
      },
      true,
    )
  })
  sync()
}
