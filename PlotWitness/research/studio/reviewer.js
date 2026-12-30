// Run the same task UI in the downloaded document and in the editor's preview.
// Inject only the fixed shell. All study content is inserted as text.
export function reviewer(root, plan, practice) {
  root.innerHTML = `<style>
*{box-sizing:border-box}body,:host{display:block;margin:0;background:#f3f5f7;font:16px/1.5 "Segoe UI",Arial,sans-serif;color:#142f3e}
main{width:min(710px,96%);margin:2vh auto;background:white;border:1px solid #d5dddd;padding:clamp(16px,4vw,36px);overflow-wrap:anywhere}
h1{font:600 20px/1.32 "Segoe UI",Arial,sans-serif;margin:14px 0}p{margin:12px 0}small{font:13px "Segoe UI",Arial,sans-serif;color:#4e6873}
#source p{padding:10px;border-left:3px solid #cdd7db;margin:4px 0}.highlight{background:#ffefb0}#source .highlight{border-color:#b8811c}
#actions{border-top:1px solid #cfdbdf;padding-top:12px;margin:12px 0;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between}
button,select{background:white;color:inherit;padding:9px 16px;font:inherit;border:1px solid #91a6b0;border-radius:3px;cursor:pointer}
button:hover{background:#edf2f7}.primary,button[aria-pressed=true],button.primary:hover{background:#224f77;color:white}
button:disabled{opacity:.5}label{display:block;margin:12px 0}.line{display:flex;gap:8px;align-items:center;margin:14px 0;flex-wrap:wrap}
</style><main><small id="status"></small><h1 id="heading"></h1><section id="body"></section><div id="actions"></div></main>`
  const get = (id) => root.querySelector('#' + id)
  const body = get('body'),
    actions = get('actions')

  const put = (parent, tag, text = '', cls = '') => {
    const element = document.createElement(tag)
    element.textContent = text
    element.className = cls
    parent.append(element)
    return element
  }
  function button(parent, text, click, primary = false) {
    const el = put(parent, 'button', text, primary ? 'primary' : '')
    el.onclick = click
    return el
  }
  const clear = (status, title) => {
    get('status').textContent = status
    get('heading').textContent = title
    body.replaceChildren()
    actions.replaceChildren()
  }
  const random = () =>
    [...crypto.getRandomValues(new Uint8Array(16))]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  let record = null,
    dirty = false,
    interrupted = false
  if (!practice)
    window.addEventListener('beforeunload', (e) => {
      if (dirty) {
        e.preventDefault()
        e.returnValue = true
      }
    })
  if (!practice)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) interrupted = true
    })
  function start() {
    clear('PLOTWITNESS   /   REVIEWER STUDY', plan.title)
    if (practice)
      put(body, 'p', 'Practice only. No result file will be created.')
    put(
      body,
      'p',
      `Review ${plan.tasks.length} proposed answers. Accept only if the answer is correct and the line it cites supports it. Otherwise reject it. Any advice shown is simulated.`,
    )
    put(
      body,
      'p',
      'This page records decisions, confidence, elapsed time, interruptions and a random session code. Progress stays in memory. You can stop and discard it. No results are sent automatically.',
    )
    const label = put(body, 'label', 'Assignment   '),
      choose = put(label, 'select')
    for (let i = 1; i <= 4; i++) choose.add(new Option('Group ' + i, i))
    choose.value = String(
      1 + (crypto.getRandomValues(new Uint8Array(1))[0] % 4),
    )
    put(
      body,
      'small',
      'Use the group assigned by your facilitator, or keep the random selection.',
    )
    const agree = put(body, 'label')
    const check = put(agree, 'input')
    check.type = 'checkbox'
    agree.append(' I have read the instructions and want to begin.')
    const begin = button(
      actions,
      'Begin',
      () => {
        record = {
          format: 'plotwitness/response-1',
          revision: plan.revision,
          id: random(),
          group: Number(choose.value),
          trials: [],
        }
        dirty = true
        trial()
      },
      true,
    )
    begin.disabled = true
    check.onchange = () => (begin.disabled = !check.checked)
  }
  function trial() {
    const i = record.trials.length,
      { task, arm } = plan.orders[record.group - 1][i],
      t = plan.tasks[task],
      mode = plan.modes[arm]
    clear(`TASK ${i + 1} OF ${plan.tasks.length}`, t.question)
    const source = put(body, 'div')
    source.id = 'source'
    ;[t.first, t.second].forEach((s, j) =>
      put(
        source,
        'p',
        `${j + 1}   ${s}`,
        ['linked', 'only'].includes(mode) && t.cite === j + 1
          ? 'highlight'
          : '',
      ),
    )
    put(body, 'strong', `Proposed answer · ${t.answer}   (line ${t.cite})`)
    if (['plain', 'linked'].includes(mode))
      put(body, 'p', 'Simulated advice · ' + t.advice)
    let decision, confidence
    function options(name, items, assign) {
      const el = put(body, 'div', '', 'line')
      put(el, 'span', name)
      for (const item of items) {
        const choice = button(el, item, () => {
          for (const b of el.querySelectorAll('button'))
            b.setAttribute('aria-pressed', String(b === choice))
          assign(item)
          next.disabled = !(decision && confidence)
        })
        choice.setAttribute('aria-pressed', 'false')
      }
    }
    options('Decision', ['Accept', 'Reject'], (s) => (decision = s))
    options('Confidence', ['Low', 'Medium', 'High'], (s) => (confidence = s))
    const end = button(actions, 'Stop', () => {
      if (end.textContent === 'Discard session') {
        record = null
        dirty = false
        start()
      } else {
        end.textContent = 'Discard session'
        interrupted = true
      }
    })
    const next = button(
      actions,
      i + 1 === plan.tasks.length ? 'Finish' : 'Next',
      () => {
        record.trials.push({
          task,
          arm,
          decision,
          confidence,
          interrupted,
          ms: Math.round(performance.now() - begin),
        })
        if (record.trials.length === plan.tasks.length) finish()
        else trial()
      },
      true,
    )
    next.disabled = true
    interrupted = document.hidden
    const begin = performance.now()
    get('heading').tabIndex = -1
    get('heading').focus()
  }
  function finish() {
    clear('COMPLETE', 'Review complete')
    if (practice) {
      record = null
      dirty = false
      put(
        body,
        'p',
        'Practice complete. The test responses have been discarded.',
      )
      button(actions, 'Try again', start, true)
      return
    }
    put(
      body,
      'p',
      'Save your result and follow the study instructions for returning it. No answers have been uploaded.',
    )
    button(
      actions,
      'Save result',
      () => {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(record, null, 2)], {
            type: 'application/json',
          }),
        )
        a.download = 'PlotWitness-result-' + record.id.slice(0, 12) + '.json'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 30000)
        dirty = false
      },
      true,
    )
    const end = button(actions, 'End session', () => {
      if (dirty && end.textContent !== 'Discard unsaved result') {
        end.textContent = 'Discard unsaved result'
        return
      }
      record = null
      dirty = false
      start()
    })
  }
  start()
}
