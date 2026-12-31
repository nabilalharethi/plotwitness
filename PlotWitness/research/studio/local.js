import {
  investigate,
  investigationPayload,
  starter,
  validateSteps,
} from './investigation.js'
import { answer, ask, labels } from './answer.js'
import {
  allColumns,
  endpoints,
  paired,
  single,
  parseQuestion,
  UnsupportedAnalysis,
} from './question.js'

const $ = (id) => document.getElementById(id)
const operations = {
  ...labels,
  explain: 'Show previous calculation',
  challenge: 'Test an alternative',
}
const action = (op) => op === 'explain' || op === 'challenge'
const rowNames = (p) => p.rows.map((r) => r.name)
const invalid = () => {
  throw Error(
    'Check the calculation, rows and measures. Each selection must be distinct.',
  )
}

// The server and this client independently enforce the shape of the plan.
// Never evaluate expressions or render model text as an answer.
export function checkedPlan(p, data) {
  if (
    !data ||
    Object.keys(data).length !== 3 ||
    !['op', 'columns', 'rows'].every((key) => Object.hasOwn(data, key)) ||
    typeof data.op !== 'string' ||
    !Object.hasOwn(operations, data.op)
  )
    invalid()
  const { op } = data
  function map(values, names) {
    if (!Array.isArray(values) || new Set(values).size !== values.length)
      invalid()
    return values.map((name) => {
      const i = names.indexOf(name)
      if (i < 0) invalid()
      return i
    })
  }
  const rows = map(data.rows, rowNames(p)),
    cols = map(data.columns, p.columns)
  if (rows.length !== (op === 'compare' ? 2 : op === 'trace' ? 1 : 0)) invalid()
  if (
    (action(op) && cols.length) ||
    (endpoints(op) && cols.length !== 2) ||
    (single(op) && cols.length !== 1)
  )
    invalid()
  return { op, rows, cols: !action(op) && !cols.length ? allColumns(p) : cols }
}
function equal(a, b) {
  return (
    a.op === b.op &&
    a.rows.join() === b.rows.join() &&
    a.cols.join() === b.cols.join()
  )
}
function describe(p, plan) {
  return [
    operations[plan.op],
    plan.rows.map((i) => p.rows[i].name).join(' vs '),
    plan.cols.map((j) => p.columns[j]).join(endpoints(plan.op) ? ' → ' : ', '),
  ]
    .filter(Boolean)
    .join(' · ')
}

function controls(p, proposal, group) {
  const operation = group?.querySelector('select') || $('localOp'),
    args = group?.querySelector('.stepArgs') || $('localArgs'),
    scope = group?.querySelector('.stepScope') || $('localScope')
  operation.replaceChildren()
  for (const [op, name] of Object.entries(group ? labels : operations))
    if (op !== 'compare' || p.rows.length > 1)
      operation.add(new Option(name, op))
  operation.value = proposal.op
  let fields
  function refresh(initial) {
    const op = operation.value
    args.replaceChildren()
    scope.replaceChildren()
    scope.hidden = true
    fields = { rows: [], columns: [] }
    function select(label, values, i, key) {
      const holder = document.createElement('label')
      holder.textContent = label
      const el = document.createElement('select')
      for (const v of values) el.add(new Option(v, v))
      el.selectedIndex = i
      holder.append(el)
      args.append(holder)
      fields[key].push(el)
    }
    if (action(op)) return
    if (paired(op))
      select(
        op === 'trace' ? 'Row' : 'First row',
        rowNames(p),
        initial?.rows[0] ?? 0,
        'rows',
      )
    if (op === 'compare')
      select('Second row', rowNames(p), initial?.rows[1] ?? 1, 'rows')
    if (endpoints(op))
      select('From', p.columns, initial?.cols[0] ?? 0, 'columns')
    if (endpoints(op) || single(op))
      select(
        single(op) ? 'Measure' : 'To',
        p.columns,
        initial?.cols.at(-1) ?? p.columns.length - 1,
        'columns',
      )
    else {
      scope.hidden = false
      scope.textContent = 'Measures'
      const order = initial?.cols ?? allColumns(p)
      for (const j of [
        ...order,
        ...allColumns(p).filter((j) => !order.includes(j)),
      ]) {
        const label = document.createElement('label'),
          el = document.createElement('input')
        el.type = 'checkbox'
        el.value = p.columns[j]
        el.checked = order.includes(j)
        fields.columns.push(el)
        label.append(el, p.columns[j])
        scope.append(label)
      }
    }
  }
  refresh(proposal)
  operation.onchange = () => refresh()
  return () => {
    const columns = fields.columns
      .filter((el) => el.type !== 'checkbox' || el.checked)
      .map((el) => el.value)
    if (!action(operation.value) && !columns.length)
      throw Error('Select at least one measure.')
    return checkedPlan(p, {
      op: operation.value,
      rows: fields.rows.map((el) => el.value),
      columns,
    })
  }
}

// Allowlist instead of serializing the project, data cells, token or session.
export function plannerPayload({ question, columns, rows, previous }) {
  return {
    task: 'plotwitness',
    question,
    columns: [...columns],
    rows: [...rows],
    previous,
  }
}

export function localAnalyst({ project, previous, accept, error }) {
  const token = document.querySelector(
    'meta[name="plotwitness-local"]',
  )?.content
  const online =
    document.documentElement.dataset.planner === 'deepseek' &&
    ['https:', 'http:'].includes(location.protocol) &&
    window.top === window
  if (
    !online &&
    (!token || location.hostname !== '127.0.0.1' || window.top !== window)
  ) {
    const help = $('localHelp'),
      intro = $('localIntro')
    if (window.top === window) {
      help.hidden = false
      help.onclick = () => {
        intro.hidden = !intro.hidden
        help.setAttribute('aria-expanded', String(!intro.hidden))
        $('askScroll').scrollTop = 0
      }
    }
    return
  }
  const mode = $('localMode'),
    connect = $('localConnect'),
    input = $('askText'),
    review = $('localReview'),
    run = $('localRun'),
    submit = $('askSubmit')
  let pending
  if (online) {
    connect.hidden = true
    mode.add(new Option('DeepSeek · online', 'DeepSeek'))
    mode.add(new Option('Research analyst · DeepSeek', 'Investigate'))
    mode.value = 'DeepSeek'
    input.placeholder = 'Which language gained most from Layout 2 to Layout 4?'
    $('askLabels').querySelector('p').textContent =
      'Choose a label to insert it. DeepSeek can interpret questions in different languages.'
  }
  $('localBar').hidden = false
  function stop() {
    pending?.abort()
    pending = undefined
    $('localStatus').hidden = review.hidden = true
    if (online) {
      $('researchPlan').hidden = true
      $('researchSteps').replaceChildren()
      $('runResearch').onclick = $('addResearchStep').onclick = null
      $('cloudCheck').hidden = true
      $('cloudFields').replaceChildren()
      $('cloudSend').onclick = null
    }
    run.onclick = null
    $('localOp').onchange = null
    $('localArgs').replaceChildren()
    $('localScope').replaceChildren()
    $('localHint').textContent = ''
    $('localUseRules').hidden = true
    $('localUseRules').onclick = null
    $('askExamples').hidden = false
    submit.disabled = connect.disabled = false
  }
  function change() {
    stop()
    error('')
    if (online) {
      const multi = mode.value === 'Investigate'
      $('researchStarter').hidden = !multi
      $('askTitle').textContent = multi ? 'Research analyst' : 'Ask the data'
      submit.textContent = mode.value ? 'Review' : 'Ask'
      $('localNotice').textContent = multi
        ? 'Ask one question. Review a main calculation and up to two checks, then inspect the evidence.'
        : mode.value
          ? 'Ask in your language. Review the labels before sending. PlotWitness calculates each answer here.'
          : 'English rules run on this device. No request goes to DeepSeek.'
      $('askEngine').textContent = mode.value
        ? 'DeepSeek via OrcaRouter · Free tier'
        : 'English rules'
      input.placeholder = multi
        ? 'Who gained most? Does it hold with a different baseline?'
        : mode.value
          ? 'Which language gained most from Layout 2 to Layout 4?'
          : 'Who gained the most?'
      return
    }
    submit.textContent = mode.value ? 'Interpret' : 'Ask'
    $('askEngine').textContent = mode.value
      ? 'Local model · Calculations by PlotWitness'
      : 'English questions · Local rules and calculations'
  }
  let opened = false
  function reset() {
    // The sample opens with DeepSeek. Changing data or clearing resets to offline rules.
    if (!online || opened) mode.value = ''
    opened = true
    change()
  }
  mode.onchange = change
  if (online) {
    change()
    $('researchStarter').onclick = () => {
      stop()
      error('')
      const p = project(),
        example = starter(p)
      input.value = example.question
      reviewSteps(
        p,
        previous(),
        example.question,
        example.plans,
        'Built-in example',
      )
    }
    $('discardResearch').onclick = () => {
      stop()
      error('')
      input.focus()
    }
    $('cloudBack').onclick = () => {
      stop()
      input.focus()
    }
  }
  $('localCancel').onclick = $('localDiscard').onclick = () => {
    stop()
    error('')
    input.focus()
  }
  async function request(path, data, status, ready, onFailure) {
    stop()
    error('')
    const controller = new AbortController()
    pending = controller
    $('askScroll').scrollTop = 0
    $('localStatus').hidden = false
    $('localProgress').textContent = status
    submit.disabled = connect.disabled = true
    const timeout = setTimeout(
      () => controller.abort(),
      online ? 28000 : 115000,
    )
    try {
      const response = await fetch(path, {
        method: 'POST',
        signal: controller.signal,
        mode: 'same-origin',
        redirect: 'error',
        credentials: 'omit',
        headers: online
          ? { 'Content-Type': 'application/json' }
          : { 'Content-Type': 'application/json', 'X-PlotWitness': token },
        body: JSON.stringify(data),
      })
      const result = await response.json().catch(() => {
        throw Error('Service unavailable. Try English rules.')
      })
      if (controller !== pending) return
      if (!response.ok)
        throw Error(
          result.error ||
            (online
              ? 'DeepSeek is unavailable. Try English rules.'
              : 'Reopen the page from your local launcher.'),
        )
      pending = undefined
      stop()
      try {
        ready(result)
      } catch (e) {
        error(e.message)
        onFailure?.()
      }
    } catch (e) {
      if (pending !== controller) return
      pending = undefined
      stop()
      error(
        controller.signal.aborted
          ? 'Request timed out. Try English rules.'
          : e instanceof TypeError
            ? online
              ? 'Connection failed. Try English rules.'
              : 'Check the launcher window and reopen local Studio.'
            : e.message,
      )
      onFailure?.()
    } finally {
      clearTimeout(timeout)
    }
  }
  connect.onclick = () => {
    reset()
    mode.options.length = 1
    request('/models', {}, 'Checking installed models…', ({ models }) => {
      if (!models?.length)
        throw Error(
          'No local models found. Run “ollama pull qwen2.5:1.5b” and connect again.',
        )
      for (const name of models) mode.add(new Option(name, name))
      connect.textContent = 'Refresh models'
      mode.value = models.length === 1 ? models[0] : ''
      change()
      if (mode.value) input.focus()
      else mode.focus()
    })
  }
  function reviewSteps(p, prior, q, plans, source) {
    validateSteps(plans)
    const container = $('researchSteps')
    const tasks = []
    const fresh = () =>
      project() === p &&
      previous() === prior &&
      input.value.trim() === q &&
      mode.value === 'Investigate'
    const update = () => {
      tasks.forEach(({ box }, i) => {
        box.querySelector('legend').textContent = i
          ? 'Check ' + i
          : 'Main calculation'
        box.querySelector('button').hidden = !i || tasks.length < 3
      })
      $('addResearchStep').disabled = tasks.length === 3
    }
    function append(plan) {
      const box = document.createElement('fieldset')
      box.innerHTML =
        '<legend></legend><label>Calculation<select></select></label><div class="stepArgs"></div><div class="stepScope"></div><button type="button">Remove</button>'
      container.append(box)
      const task = { box, read: controls(p, plan, box) }
      tasks.push(task)
      box.querySelector('button').onclick = () => {
        box.remove()
        tasks.splice(tasks.indexOf(task), 1)
        update()
      }
      update()
    }
    plans.forEach(append)
    $('researchOrigin').textContent = source
    $('researchPlan').hidden = false
    $('askExamples').hidden = true
    $('researchTitle').focus({ preventScroll: true })
    $('addResearchStep').onclick = () => {
      if (tasks.length < 3)
        append({ op: 'median', cols: allColumns(p), rows: [] })
    }
    $('runResearch').onclick = () => {
      if (!fresh()) return stop()
      try {
        const chosen = tasks.map((t) => t.read())
        const run = {
          question: q,
          source,
          proposed: plans,
          ...investigate(p, chosen),
        }
        const edited =
          chosen.length !== plans.length ||
          chosen.some((v, i) => !equal(v, plans[i]))
        accept(q, run.results[0], {
          run,
          origin:
            source +
            ' · ' +
            (edited ? 'Edited' : 'Confirmed') +
            ' · ' +
            chosen.length +
            ' calculations',
          plan: describe(p, chosen[0]),
        })
      } catch (e) {
        error(e.message)
      }
    }
  }
  function interpret(q) {
    const model = mode.value
    const multi = online && model === 'Investigate'
    if (!model) return false
    stop()
    if (!q || q.length > 240) {
      error('Enter a question of up to 240 characters.')
      return true
    }
    const p = project(),
      prior = previous()
    let grammar
    try {
      const rule = parseQuestion(p, q, {
        ...prior.plan,
        leaders: prior.leaders,
      })
      grammar = rule.action ? { op: rule.action, rows: [], cols: [] } : rule
    } catch (e) {
      if (e instanceof UnsupportedAnalysis) {
        error(e.message)
        return true
      }
    }
    input.value = q
    const start = performance.now()
    const body = {
      model,
      question: q,
      columns: p.columns,
      rows: rowNames(p),
      previous: prior.plan.op,
    }
    function offerRules() {
      if (!grammar) return
      const button = $('localUseRules')
      button.hidden = false
      button.textContent = 'Review English rules instead'
      button.onclick = () => {
        stop()
        error('')
        showProposal(grammar, 'English rules')
      }
    }
    function showProposal(plan, source) {
      if (project() !== p || previous() !== prior) return
      const meta =
        source === model
          ? model +
            ' · ' +
            ((performance.now() - start) / 1000).toFixed(1) +
            ' s'
          : source
      $('localTiming').textContent = meta
      const draft = controls(p, plan)
      const proposed = describe(p, plan)
      const different = grammar && !equal(plan, grammar)
      if (different) offerRules()
      $('localHint').textContent = different
        ? 'English rules suggest a different plan. ' + describe(p, grammar)
        : 'Check the selection before calculating. The chart below still shows your previous answer.'
      review.hidden = false
      $('askExamples').hidden = true
      $('reviewTitle').focus({ preventScroll: true })
      run.onclick = () => {
        if (project() !== p || previous() !== prior || input.value.trim() !== q)
          return stop()
        try {
          const chosen = draft()
          const result = action(chosen.op)
            ? ask(p, chosen.op === 'explain' ? 'Why?' : 'Challenge that', prior)
            : answer(p, chosen)
          const final = describe(p, chosen)
          const edited = !equal(plan, chosen)
          accept(q, result, {
            origin: (edited ? 'Edited' : 'Confirmed') + ' · ' + meta,
            plan:
              'Proposed by ' +
              source +
              ' · ' +
              proposed +
              (edited ? ' / Used · ' + final : ''),
          })
        } catch (e) {
          error(e.message)
        }
      }
    }
    if (online) {
      const fields = $('cloudFields')
      const data = multi
        ? investigationPayload(p, q, prior.plan)
        : plannerPayload(body)
      for (const [label, value] of [
        ['Question', q],
        ['Measures', p.columns.join(' · ')],
        ['Rows', body.rows.join(' · ')],
        multi
          ? ['Current calculation', describe(p, prior.plan)]
          : ['Previous operation', body.previous],
      ]) {
        const name = document.createElement('dt'),
          content = document.createElement('dd')
        name.textContent = label
        content.textContent = value
        fields.append(name, content)
      }
      $('cloudCheck').hidden = false
      $('askExamples').hidden = true
      $('askScroll').scrollTop = 0
      $('cloudTitle').focus({ preventScroll: true })
      $('cloudSend').onclick = () => {
        if (
          project() !== p ||
          previous() !== prior ||
          input.value.trim() !== q ||
          mode.value !== model
        )
          return stop()
        request(
          '/api/research/ai',
          data,
          'Waiting for DeepSeek…',
          (result) => {
            if (!multi) return showProposal(checkedPlan(p, result), model)
            if (
              !result ||
              Object.keys(result).length !== 1 ||
              !Array.isArray(result.plans)
            )
              invalid()
            reviewSteps(
              p,
              prior,
              q,
              result.plans.map((t) => checkedPlan(p, t)),
              'DeepSeek',
            )
          },
          multi ? undefined : offerRules,
        )
      }
      return true
    }
    request(
      '/plan',
      body,
      'Interpreting on this computer…',
      (data) => showProposal(checkedPlan(p, data), model),
      offerRules,
    )
    return true
  }
  return { submit: interpret, stop, reset }
}
