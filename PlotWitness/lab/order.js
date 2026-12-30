// Fixed, numeric study CSVs only. The order tab never parses user files.
let orderId = '',
  orderLang = 'English',
  rotation = 0,
  orderData = null
const modelLabels = ['mT0-small', 'mT0-base']
const ordMember = (r, slot) => ((r + slot) % 4) + 1
function orderLookup() {
  if (orderData) return orderData
  const files = samples.world.order.runs
  orderData = files.map((csv) => {
    const index = new Map()
    for (const line of csv.trim().split(/\r?\n/).slice(1)) {
      const [id, lang, r, gold, slot, answer, ...scores] = line.split(',')
      const key = id + '|' + lang
      if (!index.has(key)) index.set(key, [])
      index.get(key)[+r] = {
        gold: +gold,
        slot: +slot,
        answer: +answer,
        scores: scores.map(Number),
      }
    }
    return index
  })
  return orderData
}
function switchOrderLanguage(lang) {
  orderLang = lang
  if (lab) selectedLang = langs.indexOf(lang)
  renderOrder()
}
function renderOrder() {
  const full = result.audit.study.order
  const study = full.waves[$('orderWave').value] || full
  put('waveSize', t('ordSample').replace('{n}', n(study.questions)))
  if (!study.languages.includes(orderLang)) orderLang = study.languages[0]
  languageOptions($('orderLanguage'), study.languages, orderLang)
  const root = $('orderList')
  root.replaceChildren()
  const guide = el(
    root,
    'p',
    t('ordChange') + ' / ' + n(study.questions),
    'ordLegend',
  )
  guide.title = t('ordMethod')
  const table = el(root, 'table')
  const head = el(el(table, 'thead'), 'tr')
  for (const name of [t('language'), ...modelLabels]) el(head, 'th', name)
  const body = el(table, 'tbody')
  for (const lang of study.languages) {
    const row = el(body, 'tr')
    const pick = el(el(row, 'th'), 'button', languageName(lang))
    pressed(pick, lang === orderLang)
    row.classList.toggle('chosen', orderLang === lang)
    row.onclick = () => switchOrderLanguage(lang)
    for (const name of modelLabels) {
      const stats = study.models[name].languages[lang]
      const td = el(row, 'td', n(stats.changed))
      td.style.setProperty(
        '--extent',
        (stats.changed / stats.cases) * 100 + '%',
      )
    }
  }
  $('orderEvidence').hidden = $('orderFiles').hidden = !lab
  const summary = $('orderSummary')
  summary.replaceChildren()
  const overview = el(summary, 'table', '', 'ordTable')
  const header = el(el(overview, 'thead'), 'tr')
  for (const text of [
    t('language'),
    t('model'),
    t('ordFirst'),
    t('ordRobust'),
    t('ordChange'),
    t('ordSlot'),
  ])
    el(header, 'th', text)
  const results = el(overview, 'tbody')
  for (const selected of [true, false]) {
    for (const [j, name] of modelLabels.entries()) {
      const data = study.models[name]
      const stats = selected ? data.languages[orderLang] : data.overall
      const row = el(results, 'tr')
      if (!j)
        el(row, 'th', selected ? languageName(orderLang) : t('All')).rowSpan = 2
      el(row, 'td', name)
      for (const col of [
        'originalCorrect',
        'allCorrect',
        'changed',
        'sameSlot',
      ]) {
        const td = el(
          row,
          'td',
          n(stats[col]) + ' / ' + n(stats.cases),
          col === 'changed' ? 'ordAccent' : '',
        )
        td.title = n(Math.round((1000 * stats[col]) / stats.cases) / 10) + '%'
      }
    }
  }
  if (lab) selectOrderQuestion()
  remember()
}
const orderMatches = (items, mode) => {
  if (mode === 'change') return new Set(items.map((x) => x.answer)).size > 1
  if (mode === 'slot') return new Set(items.map((x) => x.slot)).size === 1
  if (mode === 'robust') return items.every((x) => x.answer === x.gold)
  return true
}
function selectOrderQuestion() {
  const index = orderLookup()
  const list = $('orderQuestion')
  const study = samples.world.order
  const panel = study.memberships[$('orderWave').value] || study.ids
  const ids = panel.filter((id) =>
    index.some((map) =>
      orderMatches(map.get(id + '|' + orderLang), $('orderFilter').value),
    ),
  )
  if (!ids.includes(orderId)) orderId = ids[0] || ''
  const pos = ids.indexOf(orderId)
  list.replaceChildren()
  for (const id of ids) el(list, 'option', id).value = id
  list.value = orderId
  list.disabled = !orderId
  put('orderCount', n(ids.length) + ' / ' + n(panel.length))
  $('ordBack').disabled = pos <= 0
  $('ordNext').disabled = pos === -1 || pos === ids.length - 1
  const pick = (id) => {
    orderId = id
    rotation = 0
    selectOrderQuestion()
  }
  $('ordBack').onclick = () => pick(ids[pos - 1])
  $('ordNext').onclick = () => pick(ids[pos + 1])
  list.onchange = () => pick(list.value)
  const container = $('orderContent')
  container.replaceChildren()
  if (!orderId) {
    put('orderContent', t('noResults'))
    remember()
    return
  }
  const i = Number(orderId.slice(1)) - 1
  const data = samples.world.evidence[orderLang]
  const [link, no, passage, text, ...choices] = data.questions[i]
  const sets = index.map((map) => map.get(orderId + '|' + orderLang))
  const gold = sets[0][0].gold
  const content = (node, text) => {
    node.textContent = text
    node.lang = languageTag(orderLang)
    node.dir = orderLang === 'Arabic' ? 'rtl' : 'ltr'
  }
  content(el(container, 'h3'), text)
  const strip = el(container, 'div', '', 'layoutStrip')
  strip.dir = 'ltr'
  // Each number represents one answer text, carried through every permutation.
  for (let r = 0; r < 4; r++) {
    const button = el(strip, 'button')
    button.setAttribute('aria-label', t('ordLayout') + ' ' + (r + 1))
    pressed(button, r === rotation)
    el(button, 'b', String(r + 1))
    for (let k = 0; k < 4; k++) {
      const answer = ordMember(r, k)
      const part = el(
        button,
        'span',
        String(answer),
        answer === gold ? 'correct' : '',
      )
      part.title = 'ABCD'[k] + ' · ' + choices[answer - 1]
    }
    button.onclick = () => {
      rotation = r
      selectOrderQuestion()
      $('orderContent')
        .querySelectorAll('.layoutStrip button')
        [r].focus({ preventScroll: true })
    }
  }
  const descriptions = el(container, 'div', '', 'ordCaptions')
  el(descriptions, 'span', t('ordLayout') + ' ' + n(rotation + 1) + ' / 4')
  el(descriptions, 'span', t('expected') + ' #' + gold)
  for (const [m, name] of modelLabels.entries()) {
    const trace = el(descriptions, 'span')
    el(trace, 'b', name + ' ')
    const series = el(trace, 'span')
    series.dir = 'ltr'
    for (const [r, rec] of sets[m].entries()) {
      if (r) el(series, 'span', ' → ')
      el(
        series,
        'span',
        String(rec.answer),
        r === rotation ? 'currentTrace' : '',
      )
    }
  }
  const table = el(container, 'table', '', 'optionTable orderChoices')
  const top = el(el(table, 'thead'), 'tr')
  for (const label of ['A–D', '#', t('qChoices'), ...modelLabels])
    el(top, 'th', label)
  const rows = el(table, 'tbody')
  for (let slot = 0; slot < 4; slot++) {
    const k = ordMember(rotation, slot)
    const row = el(rows, 'tr', '', k === gold ? 'gold' : '')
    el(row, 'td', 'ABCD'[slot])
    el(row, 'td', k + (gold === k ? ' ✓' : ''))
    content(el(row, 'td'), choices[k - 1])
    for (const group of sets) {
      const record = group[rotation]
      const picked = slot + 1 === record.slot
      const td = el(
        row,
        'td',
        (picked ? '▸ ' : '') + record.scores[slot].toFixed(4),
        picked ? 'pickedScore' : '',
      )
      td.dir = 'ltr'
      td.title = String(record.scores[slot])
    }
  }
  const key = el(container, 'div', '', 'qKey')
  el(key, 'span', '▸ ' + t('qPick') + ' · ' + t('qaScore'))
  const jump = el(key, 'button', t('qItems') + ' → ' + orderId, 'itemLink')
  jump.onclick = () => {
    selectedItem = i
    selectedLang = langs.indexOf(orderLang)
    $('qMode').value = 'all'
    $('qSearch').value = ''
    tab('questions')
  }
  const details = el(container, 'details')
  el(details, 'summary', t('qPassage'))
  content(el(details, 'p'), data.passages[passage])
  el(details, 'small', 'FLORES-200 · ' + data.links[link] + ' · #' + no).dir =
    'ltr'
  remember()
}
$('orderFilter').onchange = () => {
  rotation = 0
  selectOrderQuestion()
}
$('orderLanguage').onchange = () =>
  switchOrderLanguage($('orderLanguage').value)

$('orderWave').onchange = () => {
  $('orderFilter').value = 'all'
  rotation = 0
  renderOrder()
}
