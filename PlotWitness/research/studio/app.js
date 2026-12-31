import { localAnalyst } from './local.js'
import {
  clean,
  csv,
  example,
  mapTable,
  numeric,
  fromCounts,
  highlights,
} from './data.js'
import { esc, figure, fmt } from './figure.js'
import { questions } from './ask.js'
import { explorer } from './explorer.js'
import { setup } from './builder.js'

const $ = (id) => document.getElementById(id)
const { models, counts, bank, runner, share } = JSON.parse(
  $('data').textContent,
)
const encoded = (x) => JSON.stringify(x).replaceAll('<', '\\u003c')
let p,
  chart,
  table,
  figureDirty = false,
  planDirty = false
const actions = {
  rank: 'Follow each row across rankings. Equal values share their rank.',
  panels: 'Compare shapes on the same vertical scale across every panel.',
  change: 'See how far each row moves from the first to the last column.',
  matrix: 'Scan for clusters of large or small values across the table.',
}
const fields = ['title', 'note', 'source', 'unit']
function notify() {
  const dirty = figureDirty || planDirty
  $('privacy').textContent = dirty
    ? 'Unsaved edits'
    : document.documentElement.dataset.planner === 'deepseek'
      ? 'Calculations on device'
      : 'Local only'
  if (parent !== window)
    parent.postMessage({ type: 'pw-dirty', value: dirty }, '*')
}
function warn(why, yes) {
  $('confirmText').textContent = why
  $('discard').onclick = () => {
    $('confirm').close()
    yes()
  }
  $('confirm').showModal()
}
function message(title, body) {
  $('messageTitle').textContent = title
  $('messageBody').textContent = body
  $('message').showModal()
}
function safe(fn) {
  return async (...args) => {
    try {
      await fn(...args)
    } catch (e) {
      if ($('load').open) $('loadError').textContent = e.message
      else message('Check your input', e.message)
    }
  }
}
function selectFiles(accept, callback, multiple = false) {
  const el = $('pick')
  el.value = ''
  el.accept = accept
  el.multiple = multiple
  el.onchange = safe(async () => {
    const files = [...el.files]
    if (!files.length) return
    if (
      files.length > 500 ||
      files.some((f) => f.size > 2000000) ||
      files.reduce((s, f) => s + f.size, 0) > 16000000
    )
      throw Error('Use up to 500 files, at most 2 MB each and 16 MB combined.')
    const texts = await Promise.all(files.map((f) => f.text()))
    await callback(multiple ? texts : texts[0])
  })
  el.click()
}
function download(name, data, type) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    data instanceof Blob ? data : new Blob([data], { type }),
  )
  a.download = 'PlotWitness-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
function showStudy(on) {
  $('studio').hidden = on
  $('builder').hidden = !on
  $('figTab').setAttribute('aria-pressed', !on)
  $('expTab').setAttribute('aria-pressed', on)
  window.scrollTo(0, 0)
}
function draw() {
  chart = figure(p)
  $('art').innerHTML = chart.svg
  $('why').textContent = actions[p.kind]
  $('orderSettings').hidden = p.kind !== 'rank'
  $('size').textContent =
    `${p.rows.length} rows  ×  ${p.columns.length} measures`
  $('focus').value = p.focus
  $('low').value = String(p.low)
  for (const k of ['kind', 'style'])
    for (const b of document.querySelectorAll('[data-' + k + ']'))
      b.setAttribute('aria-pressed', b.dataset[k] === p[k])
  const r = p.rows.find((r) => r.name === p.focus)
  $('chartStatus').textContent = r
    ? r.name + '  ·  ' + r.v.map(fmt).join(' → ')
    : 'Select a mark or a table row to highlight it.'
  for (const b of $('table').querySelectorAll('button'))
    b.setAttribute('aria-pressed', p.rows[b.dataset.row].name === p.focus)
}
let previous
function endSuggestion() {
  previous = null
  $('undoBar').hidden = true
}
const suggestions = {
  project: () => p,
  apply: (next, from = 'findPatterns') => {
    previous = { p, figureDirty, from }
    p = { ...p, ...next }
    $('note').value = p.note
    figureDirty = true
    draw()
    notify()
    $('applied').textContent =
      (p.focus ? 'Highlighted ' + p.focus : 'Showing all rows') +
      (next.note ? ' · Caption updated' : '')
    $('undoBar').hidden = false
    $('undoPattern').focus({ preventScroll: true })
    $('undoBar').scrollIntoView({ block: 'nearest' })
  },
}
const showPatterns = explorer(suggestions)
const showAsk = questions({
  attach: localAnalyst,
  project: suggestions.project,
  apply: (next) => suggestions.apply(next, 'askData'),
})
$('undoPattern').onclick = () => {
  if (!previous) return
  const { from } = previous
  p = previous.p
  figureDirty = previous.figureDirty
  $('note').value = p.note
  endSuggestion()
  draw()
  notify()
  $(from).focus()
}
function setProject(next) {
  const apply = () => {
    endSuggestion()
    p = next
    figureDirty = false
    if ($('load').open) $('load').close()
    const shortcuts = document.createElement('optgroup')
    shortcuts.label = 'Find a pattern'
    for (const { label, row, count } of highlights(p.rows)) {
      const o = new Option(
        label +
          ' · ' +
          row +
          (count > 1 ? ' (first of ' + count + ' tied)' : ''),
        '',
      )
      o.dataset.target = row
      shortcuts.append(o)
    }
    const names = document.createElement('optgroup')
    names.label = 'Choose a row'
    names.append(...p.rows.map((r) => new Option(r.name, r.name)))
    $('focus').replaceChildren(new Option('All rows', ''))
    if (shortcuts.children.length) $('focus').append(shortcuts)
    $('focus').append(names)
    fields.forEach((k) => ($(k).value = p[k]))
    $('table').innerHTML =
      '<table><thead><tr><th>Label</th>' +
      p.columns.map((h) => '<th>' + esc(h) + '</th>').join('') +
      '</tr></thead><tbody>' +
      p.rows
        .map(
          (r, i) =>
            `<tr><th><button data-row="${i}">${esc(r.name)}</button></th>${r.v.map((x) => '<td>' + x + '</td>').join('')}</tr>`,
        )
        .join('') +
      '</tbody></table>'
    showStudy(false)
    draw()
    notify()
  }
  if (figureDirty)
    warn(
      'Save your current project first if you need to keep its edits.',
      apply,
    )
  else apply()
}
function edit(k, v) {
  endSuggestion()
  p[k] = v
  figureDirty = true
  draw()
  notify()
}
for (const k of ['kind', 'style'])
  for (const b of document.querySelectorAll('[data-' + k + ']'))
    b.onclick = () => edit(k, b.dataset[k])
for (const k of fields) $(k).oninput = () => edit(k, $(k).value)
$('focus').onchange = () =>
  edit(
    'focus',
    $('focus').selectedOptions[0].dataset.target ?? $('focus').value,
  )
$('low').onchange = () => edit('low', $('low').value === 'true')
$('art').onclick = $('table').onclick = (e) => {
  const g = e.target.closest('[data-row]')
  if (g) {
    const name = p.rows[g.dataset.row].name
    edit('focus', p.focus === name ? '' : name)
  }
}
$('fit').onclick = () => {
  $('fit').textContent = $('art').classList.toggle('full')
    ? 'Fit page'
    : 'Actual size'
}
$('demo').onchange = safe(() => {
  const key = $('demo').value
  $('demo').value = ''
  if (key)
    setProject(key === 'pilot' ? fromCounts(counts) : example(models[key], key))
})
$('project').onclick = safe(() => {
  download('figure.json', JSON.stringify(clean(p), null, 2), 'application/json')
  endSuggestion()
  figureDirty = false
  notify()
})
$('export').onclick = () => {
  $('saveStatus').textContent = ''
  $('save').showModal()
}
$('svg').onclick = () => {
  download('figure.svg', chart.svg, 'image/svg+xml')
  $('save').close()
}
$('interactive').onclick = safe(() => {
  download(
    'figure.html',
    share.replace('/*FIGURE*/', () => encoded(clean(p))),
    'text/html',
  )
  $('save').close()
})
$('png').onclick = safe(async () => {
  const { svg, width, height } = chart
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  const c = document.createElement('canvas')
  c.width = width * 2
  c.height = height * 2
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  const png = await new Promise((r) => c.toBlob(r, 'image/png'))
  if (!png) throw Error('PNG export unavailable. Try SVG.')
  download('figure.png', png)
  $('save').close()
})
$('open').onclick = () => {
  $('loadError').textContent = ''
  $('mapping').hidden = true
  $('load').showModal()
}
function mapChoices() {
  const label = Number($('labels').value)
  $('measures').replaceChildren()
  let selected = 0
  table.headers.forEach((s, i) => {
    if (i === label) return
    const l = document.createElement('label'),
      b = document.createElement('input')
    l.className = 'check'
    b.type = 'checkbox'
    b.value = i
    b.checked = selected < 8 && table.rows.every((r) => numeric(r[i]))
    if (b.checked) selected++
    l.append(b, s)
    $('measures').append(l)
  })
  $('mappingInfo').textContent =
    table.rows.length +
    ' rows. Select 2–8 measures in the same unit. Use decimal points.'
}
function load(text) {
  $('loadError').textContent = ''
  $('mapping').hidden = true
  if (text.trimStart().startsWith('{')) {
    const x = JSON.parse(text)
    setProject(x.format ? clean(x) : fromCounts(x))
    return
  }
  table = csv(text)
  $('labels').replaceChildren(...table.headers.map((s, i) => new Option(s, i)))
  $('mean').checked = false
  mapChoices()
  $('mapping').hidden = false
}
$('labels').onchange = mapChoices
$('choose').onclick = () =>
  selectFiles('.csv,.tsv,.json,.txt', (text) => {
    $('paste').value = ''
    load(text)
  })
$('read').onclick = safe(() => load($('paste').value))
$('paste').oninput = () => {
  $('mapping').hidden = true
  $('loadError').textContent = ''
}
$('make').onclick = safe(() =>
  setProject(
    mapTable(
      table,
      +$('labels').value,
      [...$('measures').querySelectorAll('input:checked')].map((b) => +b.value),
      $('mean').checked,
    ),
  ),
)
$('sampleCSV').onclick = () =>
  download(
    'example.csv',
    [
      'Language,Layout 1,Layout 2,Layout 3,Layout 4',
      ...models['mT0-small'].map((r) => [r.name, ...r.v].join(',')),
    ].join('\r\n'),
    'text/csv',
  )
$('help').onclick = () => $('guide').showModal()
for (const b of document.querySelectorAll('[data-cancel]'))
  b.onclick = () => b.closest('dialog').close()
$('figTab').onclick = () => showStudy(false)
$('expTab').onclick = () => showStudy(true)
if (parent !== window) {
  $('close').hidden = false
  const quit = () => parent.postMessage('pw-close-history', '*')
  $('close').onclick = () =>
    figureDirty || planDirty
      ? warn(
          'Exiting Studio will clear unsaved edits to the figure and study.',
          quit,
        )
      : quit()
  window.addEventListener('message', (e) => {
    if (
      e.source === parent &&
      e.data === 'pw-request-close' &&
      !document.querySelector('dialog[open]')
    )
      $('close').click()
  })
}
window.addEventListener('beforeunload', (e) => {
  if (figureDirty || planDirty) {
    e.preventDefault()
    e.returnValue = true
  }
})
setup({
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
  dirty: (v) => {
    planDirty = v
    notify()
  },
})
setProject(example(models['mT0-small'], 'mT0-small'))
// Following a fragment link from the current tab does not reload the app.
// Keep its figure and private study in memory, including any unsaved edits.
function followSection() {
  const section = location.hash
  if (!['', '#study', '#patterns', '#ask', '#research'].includes(section))
    return
  if (document.querySelector('dialog[open]:not(#explorer):not(#questions)'))
    return
  if ($('explorer').open && section !== '#patterns') $('explorer').close()
  const questionView = section === '#ask' || section === '#research'
  if ($('questions').open && !questionView) $('questions').close()
  showStudy(section === '#study')
  if (questionView && !$('questions').open) showAsk()
  if (questionView && document.documentElement.dataset.planner === 'deepseek') {
    const mode = $('localMode')
    if (section === '#research' || mode.value === 'Investigate') {
      mode.value = section === '#research' ? 'Investigate' : 'DeepSeek'
      mode.dispatchEvent(new Event('change'))
    }
  }
  if (section === '#patterns' && !$('explorer').open) showPatterns()
}
window.addEventListener('hashchange', followSection)
followSection()
