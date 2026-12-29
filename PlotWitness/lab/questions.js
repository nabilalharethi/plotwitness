// The question inspector reads only the attributed, bundled study. User CSVs stay in the local audit.
let langs = [],
  rankExpanded = false,
  pageStart = 0,
  comparisonLang = 'Spanish'
const wideStudy = () => sample === 'world'
const pageLength = () => (wideStudy() ? 50 : 900)
const duplicateOptions = (options) =>
  new Set(options.map((x) => x.trim())).size < 4
const languageTag = (lang) =>
  lang === 'Chinese' ? 'zh-Hans' : languageCodes[lang]
function languageOptions(select, names, choice) {
  select.replaceChildren()
  for (const name of names) {
    const option = el(select, 'option', languageName(name))
    option.value = name
  }
  select.value = choice
}
function activeLanguages() {
  if (!wideStudy()) return langs
  // Keep the selected translation and one reference visible without scrolling.
  return [langs[0], langs.includes(comparisonLang) ? comparisonLang : langs[1]]
}
const questionId = (i) => 'B' + String(i + 1).padStart(3, '0')
let selectedItem = -1,
  selectedLang = 0,
  visibleItems = []
const studyItems = () => samples[sample].evidence
const hasItems = () => lab && ['qa', 'world', 'belebele'].includes(sample)
const shift = (r) => Number(r[2] === r[0]) - Number(r[1] === r[0])
const symbol = (r) =>
  shift(r) > 0 ? '+' : shift(r) < 0 ? '−' : r[1] === r[0] ? '✓' : '×'
const shiftClass = (r) =>
  shift(r) > 0
    ? 'rise'
    : shift(r) < 0
      ? 'fall'
      : r[1] === r[0]
        ? 'steady'
        : 'miss'
function selectItem(i, l, focus = false) {
  const pos = visibleItems.indexOf(i)
  if (pos === -1) return
  selectedItem = i
  selectedLang = langs[l] ? l : 0
  if (wideStudy() && selectedLang > 0) comparisonLang = langs[selectedLang]
  l = selectedLang
  if (pos < pageStart || pos >= pageStart + pageLength()) {
    pageStart = Math.floor(pos / pageLength()) * pageLength()
    drawRows()
  }
  if (wideStudy()) {
    $('qLocale').value = langs[l]
    put('templateCsv', '↓ ' + languageName(langs[l]) + ' · CSV')
    for (const cell of $('qList').querySelectorAll('thead th')) {
      cell.classList.toggle('chosenColumn', cell.cellIndex === l + 1)
    }
    $('qMode').querySelector('[value=focusedLoss]').textContent =
      languageName(langs[l]) + ' · ' + t('losses')
    $('qMode').querySelector('[value=focusedGain]').textContent =
      languageName(langs[l]) + ' · ' + t('gains')
    showRankRows(result.audit.study)
  }
  const root = $('qDetail'),
    nav = $('qLang')
  root.replaceChildren()
  nav.replaceChildren()
  put('qID', questionId(i))
  $('qBack').disabled = pos <= 0
  $('qNext').disabled = pos === visibleItems.length - 1
  const rows = $('qRows')
  const prevRow = rows.querySelector('.currentItem')
  prevRow?.classList.remove('currentItem')
  const button = prevRow?.querySelector('[tabindex="0"]')
  if (button) button.tabIndex = -1
  const row = rows.rows[pos - pageStart]
  row.classList.add('currentItem')
  const target = row.querySelectorAll('button')[l]
  target.tabIndex = 0
  if (focus) target.focus({ preventScroll: true })
  const list = $('qList')
  if (
    row.offsetTop < list.scrollTop + 26 ||
    row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight
  )
    list.scrollTop = Math.max(0, row.offsetTop - 56)
  if (wideStudy()) {
    const box = list.getBoundingClientRect(),
      cell = target.getBoundingClientRect()
    if (cell.left < box.left + 52) list.scrollLeft += cell.left - box.left - 52
    else if (cell.right > box.right - 9)
      list.scrollLeft += cell.right - box.right + 9
  }
  activeLanguages().forEach((lang) => {
    const col = langs.indexOf(lang)
    const one = studyItems()[lang].results[i]
    const b = el(
      nav,
      'button',
      languageName(lang) + ' ' + symbol(one),
      'raised',
    )
    pressed(b, l === col)
    b.onclick = () => {
      selectLanguage(col)
      $('qLang').querySelector('[aria-pressed=true]')?.focus()
    }
  })
  const lang = langs[l],
    data = studyItems()[lang]
  const [link, no, passage, question, ...answers] = data.questions[i]
  const [correct, a, b, ...scores] = data.results[i]
  const rtl = lang === 'Arabic'
  const q = el(root, 'h3', question)
  q.dir = rtl ? 'rtl' : 'ltr'
  q.lang = languageTag(lang)
  if (duplicateOptions(answers)) el(root, 'p', t('dupNote'), 'dupNote')
  const table = el(root, 'table', '', 'optionTable')
  const head = el(el(table, 'thead'), 'tr')
  for (const s of [
    '#',
    t('qChoices'),
    result.audit.study.reference,
    result.audit.study.candidate,
  ])
    el(head, 'th', s)
  const body = el(table, 'tbody')
  answers.forEach((answer, j) => {
    const k = j + 1,
      tr = el(body, 'tr', '', k === correct ? 'gold' : '')
    const mark = el(tr, 'td', String(k) + (k === correct ? ' ✓' : ''))
    if (k === correct) mark.title = t('expected')
    const cell = el(tr, 'td', answer)
    cell.dir = q.dir
    cell.lang = q.lang
    for (const [which, pick] of [a, b].entries()) {
      const raw = scores[j + 4 * which]
      const td = el(
        tr,
        'td',
        (pick === k ? '▶ ' : '') + raw.toFixed(4),
        pick === k ? 'pickedScore' : '',
      )
      td.dir = 'ltr'
      td.title = String(raw)
    }
  })
  const key = el(root, 'div', '', 'qKey')
  el(key, 'b', '✓ ' + t('expected') + ' ' + correct)
  el(key, 'span', '▶︎ ' + t('qPick'))
  el(key, 'span', sample === 'qa' ? t('qaScore') : t('qCosine'))
  el(root, 'strong', t('qPassage'))
  const passageText = el(root, 'p', data.passages[passage])
  passageText.dir = q.dir
  passageText.lang = q.lang
  const ref = el(
    root,
    'small',
    'FLORES-200 · ' + data.links[link] + ' · #' + no,
  )
  ref.dir = 'ltr'
  $('qInspector').scrollTop = 0
  if (wideStudy() && samples.world.order.ids.includes(questionId(i))) {
    const link = el(key, 'button', t('ord') + ' →', 'itemLink')
    link.onclick = () => {
      $('orderFilter').value = 'all'
      orderId = questionId(i)
      orderLang = lang
      tab('orderPanel')
    }
  }
  remember()
}
function renderStudy() {
  const stats = result.audit.study
  put('studySize', 'Belebele · ' + n(stats.questions) + ' × ' + n(langs.length))
  $('worldBar').hidden = !wideStudy()
  $('gradeTools').hidden = !wideStudy()
  if (wideStudy()) languageOptions($('qLocale'), langs, langs[selectedLang])
  const header = $('qList').querySelector('thead tr')
  header.replaceChildren()
  el(header, 'th', 'ID')
  for (const [index, language] of langs.entries()) {
    const code = languageCodes[language].toUpperCase()
    const cell = el(header, 'th')
    if (wideStudy()) {
      const button = el(cell, 'button', code)
      button.title = languageName(language)
      button.setAttribute('aria-label', button.title)
      button.onclick = () => selectLanguage(index)
    } else cell.textContent = code
  }
  if (wideStudy() && selectedLang > 0) comparisonLang = langs[selectedLang]
  const mode = $('qMode')
  for (const [value, name] of [
    ['focusedLoss', 'losses'],
    ['focusedGain', 'gains'],
    ['duplicates', 'duplicates'],
  ]) {
    let option = mode.querySelector('[value=' + value + ']')
    if (!option) {
      option = el(mode, 'option')
      option.value = value
    }
    option.hidden = !wideStudy() && value !== 'duplicates'
    option.textContent =
      value === 'duplicates'
        ? t(name)
        : languageName(langs[selectedLang]) + ' · ' + t(name)
  }
  mode.querySelector('[value=english]').textContent = t(
    wideStudy() ? 'worldEnglish' : 'qEnglish',
  )
  $('qSearch').placeholder = t('Search') + ' · ID'
  put(
    'studyNote',
    t('qMixed') +
      '   ' +
      n(stats.opposite) +
      ' / ' +
      n(stats.questions) +
      '    ·    ' +
      t(wideStudy() ? 'worldEnglish' : 'qEnglish') +
      '   ' +
      n(stats.englishGainOtherLoss) +
      ' / ' +
      n(stats.questions),
  )
  put('studyA', stats.reference)
  put('studyB', stats.candidate)
  put('qType', sample === 'qa' ? t('qaType') : t('qMethod'))
  showRankRows(stats)
  showPositions(stats)
  filterQuestions()
}
function showRankRows(stats) {
  $('qExpand').textContent = rankExpanded
    ? t('focusOnly')
    : t('All') + ' ' + n(langs.length)
  $('qExpand').setAttribute('aria-expanded', String(rankExpanded))
  const extent = Math.max(
    1,
    ...Object.values(stats.languages)
      .concat(stats.overall)
      .flatMap((s) => s.ci95.map(Math.abs)),
  )
  const paired = Number.isFinite(stats.overall.p)
  $('pHeading').hidden = $('pairedNote').hidden = !paired
  const body = $('studyBody')
  body.replaceChildren()
  const dec = (x) =>
    Number(x).toLocaleString(numericLocale(), {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })
  const pp = (x) => (x > 0 ? '+' : '') + dec(x)
  for (const lang of [...(rankExpanded ? langs : activeLanguages()), 'All']) {
    const s = lang === 'All' ? stats.overall : stats.languages[lang]
    const tr = el(body, 'tr')
    if (wideStudy() && lang === langs[selectedLang])
      tr.classList.add('focusLanguage')
    const title = el(tr, 'th')
    if (lang === 'All') title.textContent = t('All')
    else {
      const link = el(title, 'button', languageName(lang), 'itemLink')
      link.title = t('audit')
      link.onclick = () => {
        resetAudit()
        chosenGroup = result.audit.groups.find((g) => g.language === lang)
        tab('audit')
        $('auditTab').focus()
      }
    }
    for (const count of [s.a, s.b]) {
      const cell = el(tr, 'td', dec((100 * count) / s.pairs) + '%')
      cell.title = count + ' / ' + s.pairs
    }
    const change = el(
      tr,
      'td',
      pp(s.delta),
      s.delta < 0 ? 'fall' : s.delta > 0 ? 'rise' : '',
    )
    change.dir = 'ltr'
    const range = el(tr, 'td', '', 'rangeCell')
    const ciLabel = '[' + s.ci95.map(pp).join(', ') + ']'
    range.dir = 'ltr'
    const track = el(range, 'span', '', 'interval')
    track.setAttribute('aria-hidden', 'true')
    const line = el(track, 'span')
    line.style.left = 50 + (s.ci95[0] / extent) * 48 + '%'
    line.style.width = ((s.ci95[1] - s.ci95[0]) / extent) * 48 + '%'
    const point = el(track, 'b')
    point.style.left = 50 + (s.delta / extent) * 48 + '%'
    el(range, 'span', ciLabel)
    range.title = t('qCI') + ' ' + ciLabel
    range.setAttribute('aria-label', range.title)
    el(tr, 'td', n(s.losses))
    el(tr, 'td', n(s.gains))
    if (paired) {
      const p = s.adjustedP ?? s.p
      const cell = el(tr, 'td', p < 0.0001 ? '<0.0001' : p.toFixed(4))
      cell.dir = 'ltr'
      cell.title =
        'p = ' +
        s.p.toPrecision(5) +
        (s.adjustedP == null ? '' : ' · Holm = ' + p.toPrecision(5))
    }
  }
}
function selectLanguage(index) {
  selectedLang = index
  if (
    ['focusedLoss', 'focusedGain'].includes($('qMode').value) ||
    !visibleItems.length
  ) {
    renderStudy()
  } else selectItem(selectedItem, index)
}
$('qLocale').onchange = () => selectLanguage(langs.indexOf($('qLocale').value))
$('qExpand').onclick = () => {
  rankExpanded = !rankExpanded
  showRankRows(result.audit.study)
}
function filterQuestions() {
  const items = studyItems()
  const mode = $('qMode').value
  const search = $('qSearch').value.trim().normalize('NFC').toLowerCase()
  visibleItems = []
  for (let i = 0; i < items.English.questions.length; i++) {
    const responses = langs.map((lang) => items[lang].results[i])
    const diffs = responses.map(shift)
    const match = {
      all: true,
      focusedLoss: diffs[selectedLang] === -1,
      focusedGain: diffs[selectedLang] === 1,
      duplicates:
        mode === 'duplicates' &&
        duplicateOptions(items[langs[selectedLang]].questions[i].slice(4)),
      loss: diffs.includes(-1),
      gain: diffs.includes(1),
      mixed: diffs.includes(-1) && diffs.includes(1),
      english: diffs[0] === 1 && diffs.includes(-1),
      wrong: responses.some(([k, a, b]) => a !== b && a !== k && b !== k),
    }
    if (!match[mode]) continue
    if (
      search &&
      !questionId(i).toLowerCase().includes(search) &&
      !langs.some((lang) =>
        items[lang].questions[i]
          .slice(3)
          .join(' ')
          .normalize('NFC')
          .toLowerCase()
          .includes(search),
      )
    )
      continue
    visibleItems.push(i)
  }
  pageStart =
    Math.floor(Math.max(0, visibleItems.indexOf(selectedItem)) / pageLength()) *
    pageLength()
  drawRows()
  put(
    'qCount',
    n(visibleItems.length) + ' / ' + n(items.English.questions.length),
  )
  $('qNav').hidden = !visibleItems.length
  if (visibleItems.length)
    selectItem(
      visibleItems.includes(selectedItem) ? selectedItem : visibleItems[0],
      selectedLang,
    )
  else {
    put('qDetail', t('noResults'))
    if (wideStudy()) {
      showRankRows(result.audit.study)
      put('templateCsv', '↓ ' + languageName(langs[selectedLang]) + ' · CSV')
    }
    remember()
  }
}
function drawRows() {
  const body = $('qRows')
  body.replaceChildren()
  const to = Math.min(pageStart + pageLength(), visibleItems.length)
  $('qPager').hidden = visibleItems.length <= pageLength()
  $('qPgPrev').disabled = pageStart === 0
  $('qPgNext').disabled = to === visibleItems.length
  put('qRange', n(pageStart + 1) + '–' + n(to) + ' / ' + n(visibleItems.length))
  for (const i of visibleItems.slice(pageStart, to)) {
    const responses = langs.map((lang) => studyItems()[lang].results[i])
    const tr = el(body, 'tr')
    const idCell = el(tr, 'th', questionId(i))
    idCell.onclick = () => selectItem(i, selectedLang, true)
    responses.forEach((res, l) => {
      const td = el(tr, 'td', '', shiftClass(res))
      const b = el(td, 'button', symbol(res))
      b.title =
        questionId(i) +
        ' · ' +
        languageName(langs[l]) +
        ' · ' +
        t('expected') +
        ' ' +
        res[0] +
        ' · A ' +
        res[1] +
        ' → B ' +
        res[2]
      b.setAttribute('aria-label', b.title)
      b.tabIndex = -1
      b.onclick = () => {
        if (
          l !== selectedLang &&
          ['focusedLoss', 'focusedGain'].includes($('qMode').value)
        ) {
          $('qMode').value = 'all'
          selectedLang = l
          selectedItem = i
          filterQuestions()
        } else selectItem(i, l, true)
      }
    })
  }
  $('qList').scrollTop = 0
}
$('qPgNext').onclick = () =>
  selectItem(visibleItems[pageStart + pageLength()], selectedLang, true)
$('qPgPrev').onclick = () =>
  selectItem(visibleItems[pageStart - pageLength()], selectedLang, true)
$('qList').onkeydown = (e) => {
  const dir = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  }[e.key]
  if (!dir || e.ctrlKey || e.altKey || !visibleItems.length) return
  e.preventDefault()
  const pos = visibleItems.indexOf(selectedItem)
  if (dir[1] && ['focusedLoss', 'focusedGain'].includes($('qMode').value)) {
    const next = selectedLang + dir[1]
    if (langs[next]) {
      selectLanguage(next)
      $('qRows').querySelector('[tabindex="0"]')?.focus()
    }
    return
  }
  selectItem(
    visibleItems[pos + dir[0]],
    Math.max(0, Math.min(langs.length - 1, selectedLang + dir[1])),
    true,
  )
}
$('qBack').onclick = () =>
  selectItem(visibleItems[visibleItems.indexOf(selectedItem) - 1], selectedLang)
$('qNext').onclick = () =>
  selectItem(visibleItems[visibleItems.indexOf(selectedItem) + 1], selectedLang)
$('qMode').onchange = filterQuestions
$('qSearch').oninput = filterQuestions
$('qClear').onclick = () => {
  $('qSearch').value = ''
  $('qMode').value = 'all'
  filterQuestions()
}
$('qHelp').onclick = () => {
  $('studyHelp').open = true
  popup('about')
  $('studyHelp').querySelector('summary').focus()
}

const sheetGrip = $('sheetSash')
function sizeSheet(pixels) {
  const max = Math.min(540, Math.max(255, $('questions').clientWidth - 586))
  const width = Math.round(Math.max(255, Math.min(pixels, max)))
  $('questions').style.setProperty('--sheet', width + 'px')
  sheetGrip.setAttribute('aria-valuenow', String(width))
}
sheetGrip.onpointerdown = (e) => {
  sheetGrip.setPointerCapture(e.pointerId)
  e.preventDefault()
}
sheetGrip.onpointermove = (e) => {
  if (!sheetGrip.hasPointerCapture(e.pointerId)) return
  const rect = $('questions').getBoundingClientRect()
  sizeSheet(locale === 'ar' ? rect.right - e.clientX : e.clientX - rect.left)
}
sheetGrip.onkeydown = (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
  e.preventDefault()
  sizeSheet(
    sheetGrip.previousElementSibling.offsetWidth +
      (locale === 'ar' ? -1 : 1) * (e.key === 'ArrowRight' ? 16 : -16),
  )
}
sheetGrip.ondblclick = () => {
  $('questions').style.removeProperty('--sheet')
  sheetGrip.removeAttribute('aria-valuenow')
}

function showPositions(stats) {
  const area = $('positionBody')
  area.replaceChildren()
  const table = el(area, 'table')
  const header = el(el(table, 'thead'), 'tr')
  for (const name of [
    t('language'),
    t('model'),
    'A · 1',
    'B · 2',
    'C · 3',
    'D · 4',
  ])
    el(header, 'th', name)
  const body = el(table, 'tbody')
  for (const lang of langs) {
    const rows = studyItems()[lang].results
    for (const [col, name] of [
      t('expected'),
      stats.reference,
      stats.candidate,
    ].entries()) {
      const tr = el(body, 'tr', '', col === 0 ? 'newLang' : '')
      el(tr, 'th', col === 0 ? languageName(lang) : '')
      el(tr, 'td', name)
      for (let option = 1; option <= 4; option++) {
        const count = rows.filter((r) => r[col] === option).length
        const part = count / rows.length
        const td = el(tr, 'td', n(count))
        td.title =
          n(count) +
          ' / ' +
          n(rows.length) +
          ' · ' +
          n(Math.round(part * 1000) / 10) +
          '%'
        td.style.setProperty('--extent', part * 100 + '%')
      }
    }
  }
}
