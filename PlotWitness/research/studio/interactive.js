import { questions } from './ask.js'
import { explorer } from './explorer.js'
import { clean, kinds } from './data.js'
import { figure, names } from './figure.js'
const p = clean(JSON.parse(document.getElementById('payload').textContent))
const art = document.querySelector('main'),
  nav = document.querySelector('nav')
const focus = document.createElement('select')
focus.setAttribute('aria-label', 'Highlight row')
focus.add(new Option('All rows', ''))
p.rows.forEach((r) => focus.add(new Option(r.name, r.name)))
function draw() {
  art.innerHTML = figure(p).svg
  focus.value = p.focus
  nav
    .querySelectorAll('button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.value === p.kind)))
}
for (const k of kinds) {
  const b = document.createElement('button')
  b.value = k
  b.textContent = names[k]
  b.onclick = () => {
    p.kind = k
    draw()
  }
  nav.append(b)
}
nav.append(focus)
focus.onchange = () => {
  p.focus = focus.value
  draw()
}
art.onclick = (e) => {
  const g = e.target.closest('[data-row]')
  if (g) {
    const name = p.rows[g.dataset.row].name
    p.focus = p.focus === name ? '' : name
    draw()
  }
}
const start = { kind: p.kind, focus: p.focus, note: p.note }
const suggestions = {
  project: () => p,
  apply: (next) => {
    Object.assign(p, next)
    draw()
  },
}
explorer(suggestions)
questions({ ...suggestions, shared: true })
document.querySelector('#explorer [data-cancel]').onclick = () =>
  document.getElementById('explorer').close()
document.getElementById('resetShare').onclick = () => {
  Object.assign(p, start)
  draw()
}
document.title = p.title || 'PlotWitness'
draw()
