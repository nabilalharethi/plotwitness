// PlotWitness Desktop. One view implementation for the lab and exported reports.
;(function () {
  /*DRAFT_STORE*/
  const storage = draftStore()
  const $ = (id) => document.getElementById(id)
  const all = (q) => [...document.querySelectorAll(q)]
  const put = (id, t) => {
    $(id).textContent = t
  }
  function el(p, type, text = '', cls = '') {
    const e = document.createElement(type)
    e.className = cls
    e.textContent = text
    p.append(e)
    return e
  }
  const props = JSON.parse($('samples').textContent)
  const { samples, report, locales } = props
  const lab = !!samples
  // Keep the text of each translated question in one place across studies.
  if (samples?.world)
    for (const key of ['qa', 'belebele'])
      for (const [lang, rows] of Object.entries(samples[key].evidence)) {
        const { questions, links, passages } = samples.world.evidence[lang]
        Object.assign(rows, { questions, links, passages })
      }
  if (lab) $('samples').textContent = ''
  const base = lab ? document.documentElement.cloneNode(true) : null
  if (base) {
    base.querySelector('#bundle').remove()
    base.querySelector('#samples').textContent = ''
    base
      .querySelectorAll(
        'meta[property],link[rel=canonical],meta[name=twitter\\:card],#about a:not([href*="palmerpenguins"]):not(#studyHelp a)',
      )
      .forEach((n) => n.remove())
  }
  for (const [id, html] of [
    ['runHistory', props?.historyViewer],
    ['facts', props?.factsViewer],
    ['atlas', props?.atlasViewer],
    ['studio', props?.studioViewer],
  ]) {
    if (lab && html) {
      $(id).onclick = () => {
        const dialog = el(document.body, 'dialog')
        dialog.id = 'runViewer'
        dialog.setAttribute('aria-label', $(id).textContent)
        const frame = el(dialog, 'iframe')
        frame.title = 'PlotWitness · ' + $(id).textContent
        frame.setAttribute('sandbox', 'allow-scripts allow-downloads')
        let unsaved = false
        const protect = (e) => {
          if (unsaved) {
            e.preventDefault()
            e.returnValue = true
          }
        }
        const receive = async (e) => {
          if (e.source !== frame.contentWindow) return
          if (e.data === 'pw-close-history') return dialog.close()
          if (e.data?.type === 'pw-dirty') unsaved = e.data.value === true
          if (id !== 'facts') return
          if (e.data?.type !== 'pw-draft' || !e.ports[0]) return
          const reply = e.ports[0]
          try {
            reply.postMessage({ result: await storage(e.data.request) })
          } catch {
            reply.postMessage({ error: 'Local drafts unavailable' })
          } finally {
            reply.close()
          }
        }
        // Escape and Close must use the same guard, including the sandbox.
        if (id === 'facts' || id === 'studio')
          dialog.oncancel = (e) => {
            e.preventDefault()
            frame.contentWindow.postMessage('pw-request-close', '*')
          }
        window.addEventListener('message', receive)
        window.addEventListener('beforeunload', protect)
        dialog.onclose = () => {
          window.removeEventListener('message', receive)
          window.removeEventListener('beforeunload', protect)
          dialog.remove()
          $(id).focus()
        }
        frame.srcdoc = html
        dialog.showModal()
      }
    } else $(id).hidden = true
  }
  const key = 'plotwitness.language'
  let preference
  try {
    preference = localStorage.getItem(key)
  } catch {}
  const langCode = (s) => (s || '').toLowerCase().split('-')[0]
  let locale = [
    props.language,
    preference,
    langCode(navigator.language),
    'en',
  ].find((k) => Object.hasOwn(locales, k))
  const t = (k) => locales[locale].dict[k] ?? k
  const numericLocale = () => (locale === 'ar' ? 'ar-EG' : locale)
  const n = (x) => Number(x).toLocaleString(numericLocale())
  const glyph = (node, id) => {
    node.replaceChildren()
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 16 16')
    svg.setAttribute('aria-hidden', 'true')
    const use = document.createElementNS(svg.namespaceURI, 'use')
    use.setAttribute('href', '#i-' + id)
    svg.append(use)
    node.append(svg)
  }
  const icon = (p, id) => glyph(el(p, 'i'), id)
  const pressed = (e, on) => e.setAttribute('aria-pressed', String(on))
  const title = (s) => s[0].toUpperCase() + s.slice(1).replaceAll('_', ' ')
  const val = (x) => (typeof x === 'string' ? x : JSON.stringify(x))
  const memory = new Map()
  function localGraphic(svg) {
    if (!sample || locale === 'en') return svg
    // Change only known example captions. Never rewrite a supplied chart or its test data.
    const labels = {
      Model: 'model',
      'Pass rate': 'pass',
      Species: 'species',
      Penguins: 'birdsAxis',
      Reading: 'reading',
      North: 'North',
      South: 'South',
      West: 'West',
    }
    return svg.replace(
      />(Model|Pass rate|Species|Penguins|Reading|North|South|West)<\/text>/g,
      (_, label) => '>' + t(labels[label]) + '</text>',
    )
  }
  function image(s) {
    if (memory.has(s)) return memory.get(s)
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)
    memory.set(s, url)
    return url
  }
  function convert(svg) {
    const data = encodeURIComponent(svg).replace(/%([0-9A-F]{2})/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    )
    return 'data:image/svg+xml;base64,' + btoa(data)
  }
  const left = $('left'),
    right = $('right'),
    imgA = $('imageA'),
    imgB = $('imageB'),
    start = $('start'),
    first = $('failure'),
    visit = $('chooser')
  if (!lab) {
    document.body.classList.add('replay')
    left.id = 'valueA'
    right.id = 'valueB'
    imgA.id = 'left'
    imgB.id = 'right'
    start.id = 'opening'
    first.id = 'first'
    visit.id = 'visit'
  }
  let result,
    sample,
    texts,
    names,
    idx = 0,
    selected = 0,
    last = 'evals',
    active = 'graph',
    menus = [],
    lookup,
    buttons = [],
    menu = null,
    focusBefore = null,
    task = null,
    token = 0,
    read = [0, 0]
  let viewValues = {},
    offsets = []
  function offsetsFor(rec) {
    if (!result.audit || rec.diff.length) return null
    const relevant = result.audit.groups.filter(
      (g) =>
        (rec.values.language === 'All' || rec.values.language === g.language) &&
        (rec.values.task === 'All' || rec.values.task === g.task),
    )
    const losses = relevant.reduce((s, g) => s + g.losses, 0)
    const gains = relevant.reduce((s, g) => s + g.gains, 0)
    return losses && losses === gains ? { losses, gains } : null
  }

  const hasDiff = (i) => !!result.records[i]?.diff.length
  // The evaluation language is a data value. Only translate captions for our demo.
  const languageCodes = props.languageCodes || {}
  const formatters = new Map()
  function languageName(key) {
    if (!Object.hasOwn(languageCodes, key) || locale === 'en') return key
    try {
      if (!formatters.has(locale))
        formatters.set(
          locale,
          new Intl.DisplayNames([locale], {
            type: 'language',
            fallback: 'none',
          }),
        )
      return formatters.get(locale).of(languageCodes[key]) || key
    } catch {
      return key
    }
  }
  const local = (key, kind) => {
    if (!sample) return val(key)
    if (
      ['language', 'task', 'island', 'sex'].includes(kind) &&
      [
        'All',
        'Classification',
        'Support',
        'Search',
        'English',
        'Swedish',
        'female',
        'male',
      ].includes(key)
    )
      return t(key)
    if (kind === 'language') return languageName(key)
    return val(key)
  }
  const label = (s) =>
    result.controls.map((c) => local(s.values[c.name], c.name)).join(' / ') ||
    t('opening')
  const hash = (values) =>
    JSON.stringify(result.controls.map((c) => values[c.name]))
  /*QUESTIONS*/
  const shareable = () =>
    lab && !!sample && idx != null && /^https?:$/.test(location.protocol)
  function scoreLink(values) {
    const code = languageCodes[values.language] || 'all'
    return '#evals/' + code + '/' + values.task.toLowerCase()
  }
  function viewLink() {
    if (!sample || idx == null) return ''
    if (sample === 'world' && active === 'orderPanel')
      return (
        '#order/' +
        (orderId || 'all') +
        '/' +
        languageCodes[orderLang] +
        ($('orderWave').value === 'all' ? '' : '/' + $('orderWave').value)
      )
    if (hasItems() && active === 'questions' && !visibleItems.length)
      return '#' + sample
    if (
      hasItems() &&
      active === 'questions' &&
      visibleItems.includes(selectedItem)
    )
      return (
        '#' +
        sample +
        '/' +
        questionId(selectedItem) +
        '/' +
        languageCodes[langs[selectedLang]]
      )
    return sample === 'evals'
      ? scoreLink(result.records[idx].values)
      : '#' + sample + '/' + idx
  }
  function remember() {
    if (!lab || !/^https?:$/.test(location.protocol)) return
    const link = viewLink()
    if (location.hash !== link)
      try {
        history.replaceState(
          null,
          '',
          location.pathname + location.search + link,
        )
      } catch {}
  }
  function choose(index, keepTab = false) {
    if (
      (active === 'audit' ||
        active === 'questions' ||
        active === 'orderPanel') &&
      !keepTab
    )
      tab('graph')
    if (!keepTab && result.audit && idx !== index) chosenGroup = null
    const rec = result.records[index]
    idx = rec ? index : undefined
    const changed = hasDiff(idx)
    if (rec) {
      viewValues = rec.values
      menus.forEach(
        (s, i) =>
          (s.selectedIndex = result.controls[i].domain.indexOf(
            rec.values[result.controls[i].name],
          )),
      )
    }
    visit.selectedIndex = idx ?? -1
    pressed(start, idx === 0)
    pressed(first, idx != null && idx === result.first)
    const box = $('matrix')
    let current
    for (const [b, index] of buttons) {
      const on = index != null && index === idx
      pressed(b, on)
      b.tabIndex = on || (idx == null && index === 0) ? 0 : -1
      if (on) current = b
    }
    // Move only the inner grid. Switching views must not scroll the entire page.
    if (current && box.clientHeight) {
      const visible = box.getBoundingClientRect()
      const cell = current.getBoundingClientRect()
      const top =
        visible.top + (box.querySelector('thead')?.offsetHeight || 0) + 4
      if (cell.top < top) box.scrollTop += cell.top - top
      if (cell.bottom > visible.top + box.clientHeight)
        box.scrollTop += cell.bottom - visible.top - box.clientHeight + 3
    }
    $('share').hidden = !shareable()
    put('active', rec ? label(rec) : t('unknown'))
    put('state', t(!rec ? 'unknown' : changed ? 'different' : 'same'))
    $('state').parentElement.className =
      'state ' + (!rec ? '' : changed ? 'bad' : 'good')
    glyph($('verdictIcon'), !rec ? 'help' : changed ? 'no' : 'yes')
    glyph($('stamp'), !rec ? 'help' : changed ? 'warn' : 'yes')
    for (const [im, col, target, which] of [
      [imgA, 'left', left, 'A'],
      [imgB, 'right', right, 'B'],
    ]) {
      const values = rec?.[col] || []
      im.hidden = !rec
      if (rec) {
        const svg = localGraphic(
          rec[which === 'A' ? 'referenceSVG' : 'candidateSVG'],
        )
        im.src = lab ? image(svg) : convert(svg)
        im.alt =
          t(which === 'A' ? 'reference' : 'candidate') +
          ' · ' +
          values.slice(0, 5).join('. ')
      } else im.removeAttribute('src')
      const rows = values.slice(0, 250).map((line) => line)
      if (rows.length < values.length)
        rows.push('… ' + n(values.length - rows.length))
      target.textContent = rows.join('\n\n') || t(rec ? 'empty' : 'unknown')
      let caption = t('marks') + '  ' + n(values.length)
      const rates = values.map((line) =>
        /^Model: (.+?); Pass rate: (\d+(?:\.\d+)?)%;/.exec(line),
      )
      if (
        (rates.length === 2 || (result.audit && rates.length === 1)) &&
        rates.every(Boolean) &&
        result.fields.length === 0
      ) {
        caption = rates
          .map((parts) => parts[1] + ' ' + n(parts[2]) + '%')
          .join('  ·  ')
      } else if (sample === 'penguins' && !result.fields.length) {
        caption =
          t('birds') +
          '  ' +
          n(
            values.reduce(
              (sum, line) =>
                sum + Number(/Penguins: (\d+)/.exec(line)?.[1] || 0),
              0,
            ),
          )
      } else if (sample === 'precision')
        caption = t('North') + '   ' + n(which === 'A' ? 41.16 : 41.28)
      else if (sample === 'axis')
        caption =
          'Y   ' + (which === 'A' ? [0, 80] : [80, 0]).map(n).join(' … ')
      put('metric' + which, rec ? caption : '')
    }
    let line = t(
      !rec
        ? 'unknown'
        : changed
          ? 'differentNote'
          : !rec.left.length
            ? 'empty'
            : 'agree',
    )
    if (rec && sample === 'evals' && !result.fields.length) {
      const readReed = (side) =>
        side
          .map((v) => /Model: Reed; Pass rate: (\d+)%/.exec(v))
          .find(Boolean)?.[1]
      if (readReed(rec.left) && readReed(rec.right))
        line = changed
          ? t('flip')
              .replace('{a}', n(readReed(rec.left)))
              .replace('{b}', n(readReed(rec.right)))
          : Number(readReed(rec.left)) < 80
            ? t('matched')
            : t('agree')
    } else if (changed && sample === 'penguins') line = t('both')
    else if (changed && sample === 'axis') line = t('reverse')
    else if (changed && sample === 'precision') line = t('rounded')
    if (offsets[idx]) {
      const { losses, gains } = offsets[idx]
      line =
        t('masked') +
        ' ' +
        t('losses') +
        ' ' +
        n(losses) +
        '  ·  ' +
        t('gains') +
        ' ' +
        n(gains)
      glyph($('stamp'), 'warn')
      glyph($('verdictIcon'), 'warn')
      $('state').parentElement.className = 'state auditNote'
    }
    put('outcome', line)
    put(
      'current',
      t('view') +
        '  ' +
        (idx == null ? '–' : n(idx + 1)) +
        ' / ' +
        n(result.checked),
    )
    remember()
  }
  function grid() {
    const ct = result.controls,
      box = $('matrix')
    lookup = new Map(result.records.map((s, i) => [hash(s.values), i]))
    menus = []
    buttons = []
    box.replaceChildren()
    $('menus').replaceChildren()
    visit.replaceChildren()
    result.records.forEach((s, i) => {
      const a = el(
        visit,
        'option',
        n(i + 1) + ' · ' + label(s) + (hasDiff(i) ? '   ≠' : '   ='),
      )
      a.value = i
    })
    for (const c of ct) {
      const heading = sample ? t(c.name) : title(c.name)
      const showCount = c.name === 'language' && c.domain[0] === 'All'
      const wrap = el(
        $('menus'),
        'label',
        heading + (showCount ? ' (' + n(c.domain.length - 1) + ')' : ''),
      )
      const s = el(wrap, 'select')
      s.id = 'param-' + c.name
      const dup = new Set(c.domain.map(val)).size !== c.domain.length
      c.domain.forEach((v, i) => {
        el(s, 'option', dup ? JSON.stringify(v) : local(v, c.name)).value = i
      })
      s.onchange = () => {
        viewValues = Object.fromEntries(
          ct.map((control, i) => [
            control.name,
            control.domain[menus[i].selectedIndex],
          ]),
        )
        choose(lookup.get(hash(viewValues)))
      }
      menus.push(s)
    }
    function cell(host, i) {
      const b = el(host, 'button', '', 'raised')
      b.disabled = i == null
      if (b.disabled) b.textContent = '·'
      else icon(b, hasDiff(i) ? 'no' : offsets[i] ? 'warn' : 'yes')
      b.title =
        i == null
          ? t('unknown')
          : label(result.records[i]) +
            ' · ' +
            t(hasDiff(i) ? 'different' : 'same')
      if (offsets[i]) b.title += ' · ' + t('masked')
      b.setAttribute('aria-label', b.title)
      b.onclick = () => choose(i)
      buttons.push([b, i])
    }
    const tableMode =
      ct.length === 2 && ct[0].domain.length <= 128 && ct[1].domain.length <= 8
    box.classList.toggle('many', tableMode && ct[0].domain.length > 5)
    box.scrollTop = 0
    if (tableMode) {
      const [a, b] = ct,
        table = el(box, 'table'),
        head = el(el(table, 'thead'), 'tr')
      el(head, 'th', sample === 'evals' ? t('language') : '')
      function heading(row, text, scope) {
        const th = el(row, 'th')
        th.scope = scope
        el(th, 'span', text).title = text
      }
      b.domain.forEach((v) => heading(head, local(v, b.name), 'col'))
      const body = el(table, 'tbody')
      a.domain.forEach((v) => {
        const tr = el(body, 'tr')
        heading(tr, local(v, a.name), 'row')
        b.domain.forEach((w) =>
          cell(el(tr, 'td'), lookup.get(JSON.stringify([v, w]))),
        )
      })
    } else {
      const pad = el(box, 'div', '', 'pad')
      result.records.forEach((s, i) => cell(pad, i))
    }
    const columns = box.querySelector('table') ? ct[1].domain.length : 4
    box.onkeydown = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      const dir = locale === 'ar' ? -1 : 1
      const delta = {
        ArrowDown: columns,
        ArrowUp: -columns,
        ArrowLeft: -dir,
        ArrowRight: dir,
      }[e.key]
      if (!delta) return
      const start = buttons.findIndex(([btn]) => btn === e.target)
      if (start < 0) return
      e.preventDefault()
      for (
        let pos = start + delta;
        pos >= 0 && pos < buttons.length;
        pos += delta
      ) {
        if (
          (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
          Math.floor(pos / columns) !== Math.floor(start / columns)
        )
          return
        const [button, index] = buttons[pos]
        if (button.disabled) continue
        button.focus()
        choose(index)
        break
      }
    }
    first.disabled = result.first < 0
    for (const id of ['next', 'prev']) $(id).disabled = result.first < 0
    put(
      'coverage',
      n(result.checked) +
        ' / ' +
        BigInt(result.total).toLocaleString(numericLocale()),
    )
    put('differences', n(result.different))
    put('totalRows', n(result.originalRows))
    $('meter').replaceChildren()
    for (let i = 0; i < 20; i++)
      el(
        $('meter'),
        'span',
        '',
        i * Number(result.total) < result.checked * 20 ? 'done' : '',
      )
    put(
      'warning',
      !result.complete ? t('incomplete') : !result.nonempty ? t('empty') : '',
    )
    put(
      'mode',
      result.fields.length
        ? t('fields') + ' ' + result.fields.join(', ')
        : t(result.strict ? 'strict' : 'labels'),
    )
  }
  function diagnostics() {
    const changes = $('changes')
    changes.replaceChildren()
    const edits = result.diagnosis?.trials || []
    $('check').hidden = !edits.length
    if (!edits.length) return
    const rows = []
    function select(i) {
      selected = i
      rows.forEach((r, j) => r.classList.toggle('selected', j === i))
      put(
        'finding',
        edits[i].remaining === 0
          ? t('restored')
          : edits.some((x) => x.remaining === 0)
            ? t('remaining') +
              '  ' +
              (edits[i].remaining == null ? '–' : n(edits[i].remaining))
            : t('unfixed'),
      )
      $('edit').disabled = edits[i].remaining === null
    }
    edits.forEach((edit, i) => {
      const tr = el(changes, 'tr')
      tr.tabIndex = 0
      for (const v of [
        edit.path.join('.'),
        JSON.stringify(edit.candidate),
        JSON.stringify(edit.reference),
        edit.remaining === null ? '–' : n(edit.remaining),
      ]) {
        const td = el(tr, 'td', v)
        td.dir = 'ltr'
        td.title = v
      }
      tr.onclick = () => select(i)
      tr.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          select(i)
        }
      }
      rows.push(tr)
    })
    select(selected < edits.length ? selected : 0)
  }
  function tree() {
    const tree = $('tree')
    tree.replaceChildren()
    const root = el(tree, 'button', '', 'root')
    icon(root, 'folder')
    el(root, 'strong', t(lab ? 'examples' : 'report'))
    const branches = el(tree, 'div', '', 'branch')
    const list = lab ? Object.keys(samples) : ['report']
    for (const name of list) {
      const b = el(branches, 'button')
      icon(b, ['world', 'qa', 'belebele'].includes(name) ? 'world' : 'chart')
      el(b, 'span', t(lab ? name : sample || 'custom'))
      pressed(b, !lab || sample === name)
      if (lab) {
        b.dataset.example = name
        b.onclick = () => openSample(name)
      } else b.onclick = () => choose(Math.max(0, result.first))
    }
    if (lab) {
      const local = el(tree, 'button', '', 'root')
      icon(local, 'folder')
      el(local, 'strong', t('private'))
      const b = el(el(tree, 'div', '', 'branch'), 'button')
      icon(b, sample ? 'open' : 'chart')
      el(b, 'span', t(sample ? 'open' : 'custom'))
      pressed(b, !sample)
      b.onclick = () => edit()
    }
    for (const h of tree.querySelectorAll('.root')) {
      h.setAttribute('aria-expanded', 'true')
      h.onclick = () => {
        const branch = h.nextElementSibling
        branch.hidden = !branch.hidden
        h.setAttribute('aria-expanded', String(!branch.hidden))
      }
    }
  }
  // Only aggregated groups belong to result.audit. Imported strings stay
  // in the current editor session and are never copied into report HTML.
  let pendingCsv = null,
    details = [],
    chosenGroup = null
  const toGroup = (row, g) =>
    row.language === g.language && row.task === g.task && row.model === g.model
  const captionFor = (g) =>
    [local(g.language, 'language'), local(g.task, 'task'), g.model].join(' / ')
  function resetAudit() {
    $('auditSearch').value = ''
    $('auditFilter').value = 'all'
    $('auditOrder').value = 'drop'
    chosenGroup = null
    $('auditBody').replaceChildren()
    $('auditInfo').replaceChildren()
  }
  function showGroup(g) {
    chosenGroup = g
    const info = $('auditInfo')
    info.replaceChildren()
    $('auditGo').disabled = !g
    if (!g) return
    const head = el(info, 'div', '', 'caseHeading')
    el(head, 'strong', captionFor(g))
    const rates =
      'A ' +
      n(g.passesA) +
      '/' +
      n(g.n) +
      '   ·   B ' +
      n(g.passesB) +
      '/' +
      n(g.n)
    el(head, 'span', rates).dir = 'ltr'
    if (result.audit.benchmark) {
      const meta = result.audit.benchmark
      el(
        info,
        'p',
        t('yourRun') +
          ' · ' +
          n(result.audit.tests) +
          ' / ' +
          n(meta.submitted) +
          ' · ' +
          t('gradeHint'),
        'gradeNote',
      )
    }
    const study = result.audit.study
    if (study) {
      const stats = study.languages[g.language]
      el(
        head,
        'span',
        t('qCI') + '  [' + stats.ci95.map(n).join(' … ') + ']',
      ).dir = 'ltr'
      if (!lab) {
        const note = el(info, 'div', '', 'studySummary')
        for (const [text, value] of [
          ['qMixed', study.opposite],
          ['qEnglish', study.englishGainOtherLoss],
        ])
          el(
            note,
            'p',
            t(text === 'qEnglish' && study.order ? 'worldEnglish' : text) +
              '  ·  ' +
              n(value) +
              ' / ' +
              n(study.questions),
          )
        el(
          note,
          'p',
          t('All') +
            ' · ' +
            t('delta') +
            ' ' +
            n(study.overall.delta) +
            ' · ' +
            t('qCI') +
            ' [' +
            study.overall.ci95.map(n).join(' … ') +
            ']',
        )
        const isReading = study.reference === 'mT0-small'
        el(note, 'p', t(isReading ? 'qaExplain' : 'qExplain'))
        if (isReading) el(note, 'p', t('qaOverlap'))
      }
    }
    if (g.losses && g.gains === g.losses)
      el(head, 'span', t('masked'), 'auditNote')
    if (!lab) {
      el(info, 'p', t('summaryOnly'))
      return
    }
    const rows = details.filter((row) => toGroup(row, g))
    if (!rows.length) {
      el(info, 'p', t('agree'))
      return
    }
    const exact = result.audit.format === 'answers'
    el(info, 'div', t('changesOnly') + '  ·  ' + n(rows.length), 'localCases')
    const table = el(info, 'table'),
      tr = el(el(table, 'thead'), 'tr')
    for (const text of [
      'ID',
      ...(exact ? [t('expected'), t('before'), t('after')] : ['A', 'B']),
      t('stateLabel'),
    ])
      el(tr, 'th', text)
    const body = el(table, 'tbody')
    for (const r of rows) {
      const row = el(body, 'tr')
      const values = exact
        ? [r.id, r.expected, r.before, r.after]
        : [r.id, r.final, r.draft]
      for (const [col, value] of values.entries()) {
        const td = el(row, 'td', value === '' ? '∅' : value)
        td.dir = 'auto'
        if (hasItems() && col === 0) {
          td.replaceChildren()
          const button = el(td, 'button', r.id, 'itemLink')
          button.onclick = () => {
            selectedItem = Number(r.id.slice(1)) - 1
            selectedLang = langs.indexOf(r.language)
            $('qMode').value = 'all'
            $('qSearch').value = ''
            tab('questions')
            $('qRows')
              .querySelector('[tabindex="0"]')
              ?.focus({ preventScroll: true })
          }
        }
      }
      el(
        row,
        'td',
        t(r.final > r.draft ? 'losses' : 'gains'),
        r.final > r.draft ? 'down' : 'up',
      )
    }
    info.scrollTop = 0
  }
  function renderAudit() {
    if (!result.audit) return
    const a = result.audit
    const exact = a.format === 'answers'
    put(
      'auditA',
      'A · ' +
        (a.study?.reference ||
          a.benchmark?.reference ||
          t(exact ? 'before' : 'final')),
    )
    put(
      'auditB',
      'B · ' +
        (a.study?.candidate ||
          (a.benchmark ? t('yourRun') : null) ||
          t(exact ? 'after' : 'draft')),
    )
    const mode = $('auditFilter').value,
      order = $('auditOrder').value
    const fold = (s) => s.normalize('NFC').toLocaleLowerCase(locale)
    const query = fold($('auditSearch').value.trim())
    const groups = a.groups.filter((g) => {
      const text = captionFor(g) + ' ' + g.language + ' ' + g.task
      if (!fold(text).includes(query)) return false
      if (mode === 'loss') return g.losses > 0
      if (mode === 'gain') return g.gains > 0
      if (mode === 'balanced') return g.losses > 0 && g.losses === g.gains
      return true
    })
    if (order === 'lang')
      groups.sort((a, b) => captionFor(a).localeCompare(captionFor(b), locale))
    if (order === 'gain')
      groups.sort((a, b) => b.deltaPP - a.deltaPP || b.gains - a.gains)
    const body = $('auditBody')
    body.replaceChildren()
    $('noRows').hidden = !!groups.length
    put('auditCount', n(groups.length) + ' / ' + n(a.groups.length))
    const losses = groups.reduce((sum, g) => sum + g.losses, 0),
      gains = groups.reduce((sum, g) => sum + g.gains, 0)
    put(
      'auditTotals',
      t('losses') + ' ' + n(losses) + '   ·   ' + t('gains') + ' ' + n(gains),
    )
    const fmt = new Intl.NumberFormat(numericLocale(), {
      maximumFractionDigits: 2,
    })
    const pct = (v) => fmt.format(v) + '%'
    const selected = groups.includes(chosenGroup) ? chosenGroup : groups[0]
    const buttons = []
    function pick(i, focus = false) {
      buttons.forEach((b, j) => {
        b.tabIndex = i === j ? 0 : -1
        b.closest('tr').classList.toggle('picked', i === j)
        pressed(b, i === j)
      })
      showGroup(groups[i])
      if (focus && buttons[i]) {
        buttons[i].focus()
        const g = groups[i]
        const index = result.records.findIndex(
          (r) => r.values.language === g.language && r.values.task === g.task,
        )
        if (index >= 0) choose(index, true)
      }
    }
    groups.forEach((g, i) => {
      const row = el(body, 'tr')
      const b = el(el(row, 'td'), 'button', local(g.language, 'language'))
      b.title = captionFor(g)
      b.setAttribute('aria-label', b.title)
      buttons.push(b)
      el(row, 'td', local(g.task, 'task'))
      el(row, 'td', g.model).dir = 'auto'
      for (const count of [g.passesA, g.passesB]) {
        const cell = el(row, 'td', pct((100 * count) / g.n))
        cell.title = n(count) + ' / ' + n(g.n)
        cell.dir = 'ltr'
      }
      const d = el(row, 'td', '', 'movement')
      const scale = el(d, 'span', '', 'changeTrack')
      const bar = el(scale, 'span', '', g.deltaPP < 0 ? 'negative' : 'positive')
      bar.style.width = Math.abs(g.deltaPP) / 2 + '%'
      el(d, 'strong', (g.deltaPP > 0 ? '+' : '') + fmt.format(g.deltaPP)).dir =
        'ltr'
      if (g.losses && g.gains === g.losses) {
        d.classList.add('balance')
        d.title = t('masked')
      }
      el(row, 'td', n(g.losses), g.losses ? 'down' : '')
      el(row, 'td', n(g.gains), g.gains ? 'up' : '')
      row.onclick = () => pick(i, true)
      b.onkeydown = (e) => {
        const target = {
          ArrowUp: i - 1,
          ArrowDown: i + 1,
          Home: 0,
          End: groups.length - 1,
        }[e.key]
        if (target != null) {
          e.preventDefault()
          pick(Math.min(groups.length - 1, Math.max(0, target)), true)
        }
      }
    })
    pick(selected ? groups.indexOf(selected) : -1)
    const list = body.closest('.auditList')
    list.scrollTop = 0
    const mark = body.querySelector('tr.picked')
    if (mark && mark.offsetTop > list.clientHeight - 32)
      list.scrollTop = Math.max(0, mark.offsetTop - 45)
  }
  $('auditSearch').oninput = renderAudit
  $('auditFilter').onchange = $('auditOrder').onchange = () => {
    chosenGroup = null
    renderAudit()
  }
  $('auditReset').onclick = () => {
    resetAudit()
    renderAudit()
  }
  $('auditGo').onclick = () => {
    if (!chosenGroup) return
    const i = result.records.findIndex(
      (r) =>
        r.values.language === chosenGroup.language &&
        r.values.task === chosenGroup.task,
    )
    if (i >= 0) {
      choose(i)
      document.querySelector('[data-panel="graph"]').focus()
    }
  }

  function tab(name) {
    if (name === 'orderPanel' && !result.audit?.study?.order) name = 'graph'
    if (name === 'questions' && !hasItems()) name = 'graph'
    if (name === 'audit' && !result.audit) name = 'graph'
    document.body.classList.toggle(
      'auditing',
      name === 'audit' || name === 'questions' || name === 'orderPanel',
    )
    if (name === 'audit') {
      if (!chosenGroup && result.records[idx]) {
        const v = result.records[idx].values
        const hits = result.audit.groups.filter(
          (g) => g.language === v.language && g.task === v.task,
        )
        chosenGroup = hits.sort(
          (a, b) => b.gains + b.losses - (a.gains + a.losses),
        )[0]
      }
      renderAudit()
    } else $('auditInfo').replaceChildren()

    if ((name === 'source' && !lab) || (name === 'subset' && !result.reduction))
      name = 'graph'
    active = name
    if (name !== 'questions' && lab) {
      $('qDetail').replaceChildren()
      $('qRows').replaceChildren()
      $('qLang').replaceChildren()
    }
    for (const btn of all('[data-panel]')) {
      const open = btn.dataset.panel === name
      btn.setAttribute('aria-selected', String(open))
      $(btn.dataset.panel).hidden = !open
    }
    document.body.classList.toggle(
      'studying',
      name === 'questions' || name === 'orderPanel',
    )
    if (name === 'orderPanel') {
      renderOrder()
      $('orderPanel').querySelector('.outputScroll').scrollTop = 0
    } else if (lab) $('orderContent').replaceChildren()
    if (name === 'questions') renderStudy()
    if (hasItems()) remember()
    if (name === 'source') {
      put('src0', texts[0])
      put('src1', texts[1])
    } else {
      put('src0', '')
      put('src1', '')
    }
    if (name === 'subset') {
      const red = result.reduction
      put(
        'replayInfo',
        t('rows') +
          '   ' +
          n(red.rows.length) +
          ' / ' +
          n(result.originalRows) +
          ' · ' +
          t(red.verified ? 'validated' : 'budget'),
      )
      const root = $('rowData')
      root.replaceChildren()
      const table = el(root, 'table'),
        head = el(el(table, 'thead'), 'tr'),
        keys = [...new Set(red.rows.flatMap(Object.keys))]
      for (const k of ['#', ...keys]) el(head, 'th', k)
      const body = el(table, 'tbody')
      red.rows.forEach((row, i) => {
        const tr = el(body, 'tr')
        el(tr, 'td', red.rowIndices[i])
        for (const k of keys)
          el(tr, 'td', Object.hasOwn(row, k) ? val(row[k]) : '')
      })
    }
  }
  function refresh() {
    const rtl = locale === 'ar'
    document.documentElement.lang = locale
    document.documentElement.dir = rtl ? 'rtl' : 'ltr'
    $('lang').value = locale
    $('lang').setAttribute('aria-label', t('uiLocale'))
    put(
      'dataTag',
      sample
        ? sample === 'penguins'
          ? 'Palmer Penguins · CC0'
          : ['world', 'belebele', 'qa'].includes(sample)
            ? 'Belebele · CC BY-SA 4.0'
            : t('synthetic')
        : t('chartPair'),
    )
    put(
      'sizeLimits',
      '1 MB · ' +
        n(5000) +
        ' ' +
        t('rows') +
        ' · ' +
        t('view') +
        ' ≤ ' +
        n(128),
    )
    for (const item of all('[data-l]')) item.textContent = t(item.dataset.l)
    $('fold').dataset.tip = $('diagnosis').hidden ? 'restore' : 'hide'
    for (const target of all('[data-tip]')) {
      target.title = t(target.dataset.tip)
      target.setAttribute('aria-label', target.title)
    }
    const title = t(sample || (lab ? 'custom' : 'report'))
    put('projectName', title)
    document.title = 'PlotWitness — ' + title
    put(
      'story',
      result.status === 'match'
        ? t('allAgree')
        : result.status === 'inconclusive'
          ? t(result.nonempty ? 'incomplete' : 'empty')
          : t('different') +
            '   ' +
            n(result.different) +
            ' / ' +
            n(result.checked),
    )
    const audit = result.audit
    put('runLimits', t('qPair') + ' · 2 MB × 2 · ' + n(20000) + ' ' + t('rows'))
    $('questionTab').hidden = !hasItems()
    $('orderTab').hidden = !result.audit?.study?.order
    $('gradeTools').hidden = !lab || sample !== 'world'
    $('auditTab').hidden = !audit
    put('lossBadge', audit?.losses ? '↓ ' + n(audit.losses) : '')
    $('lossBadge').title = audit ? t('losses') + ' ' + n(audit.losses) : ''
    put(
      'refName',
      audit
        ? audit.study?.reference ||
            audit.benchmark?.reference ||
            t(audit.format === 'answers' ? 'before' : 'final')
        : names?.[0] || '',
    )
    put(
      'nextName',
      audit
        ? audit.study?.candidate ||
            (audit.benchmark ? t('yourRun') : null) ||
            t(audit.format === 'answers' ? 'after' : 'draft')
        : names?.[1] || '',
    )
    if (audit && result.status === 'match' && audit.losses)
      put('story', t('masked'))
    $('rowTab').hidden = !result.reduction
    if (lab) {
      const available = $('datasets')
      available.replaceChildren()
      if (!sample) el(available, 'option', t('custom')).value = ''
      for (const key of Object.keys(samples))
        el(
          available,
          'option',
          key === 'belebele' ? 'Belebele · MiniLM / E5' : t(key),
        ).value = key
      available.value = sample || ''
    }
    translateMenus()
    tree()
    grid()
    diagnostics()
    tab(active)
    if (idx == null)
      menus.forEach((s, i) => {
        const c = result.controls[i]
        s.selectedIndex = c.domain.indexOf(viewValues[c.name])
      })
    choose(idx, true)
  }
  function show(data, kind, sources, index, fn, evidence = []) {
    resetAudit()
    details = evidence
    result = data
    offsets = result.records.map(offsetsFor)
    $('offsetLegend').hidden = !offsets.some(Boolean)
    sample = kind
    langs = hasItems() ? Object.keys(studyItems()) : []
    if (!langs[selectedLang]) selectedLang = 0
    $('questions').classList.toggle('worldStudy', sample === 'world')
    if (sample === 'world') {
      orderLang = langs[selectedLang]
      rotation = 0
    }
    texts = sources
    names = fn
    if (sample) last = sample
    idx = result.records[index] ? index : Math.max(result.first, 0)
    selected = Math.max(
      0,
      result.diagnosis?.trials.findIndex((x) => x.remaining === 0) ?? 0,
    )
    active =
      result.audit &&
      (lab
        ? kind === 'answers' || !kind
        : (props.auditOpen ?? result.audit.format === 'answers'))
        ? 'audit'
        : 'graph'
    if (hasItems()) active = 'questions'
    if (!lab && props.orderOpen && result.audit?.study?.order) {
      active = 'orderPanel'
      orderLang = props.orderLanguage || 'English'
      $('orderWave').value = props.orderWave || 'all'
    }
    if (!lab && props.auditIndex != null)
      chosenGroup = result.audit?.groups[props.auditIndex]
    memory.clear()
    if (lab) {
      $('panes').classList.toggle('single', hasItems())
      pressed($('find'), !hasItems())
    }
    $('diagnosis').hidden = false
    put('fold', '−')
    refresh()
  }
  function openSample(kind, index, q = -1, lang = 0) {
    selectedItem = q
    rankExpanded = false
    pageStart = 0
    $('positions').open = false
    $('gradeTools').open = false
    $('questions').querySelector('.outputScroll').scrollTop = 0
    $('qList').scrollTop = 0
    $('qList').scrollLeft = 0
    $('orderFilter').value = 'all'
    $('orderWave').value = 'all'
    orderId = ''
    selectedLang = lang
    $('qMode').value = q >= 0 ? 'all' : 'mixed'
    $('qSearch').value = ''
    if (!Object.hasOwn(samples, kind)) kind = 'evals'
    closeDialog()
    const obj = samples[kind]
    show(obj.result, kind, obj.sources, index, undefined, obj.details)
  }
  function route() {
    if (!lab) return
    const own = location.hash === '#own'
    const specific =
      /^#(world|belebele|qa|order)\/(B[0-9]{3}|all)\/([a-z]{2})(?:\/(pilot|replication))?$/.exec(
        location.hash,
      )
    if (specific) {
      const [, path, id, code] = specific
      const kind = path === 'order' ? 'world' : path
      const lang = Object.keys(samples[kind].evidence).findIndex(
        (l) => languageCodes[l] === code,
      )
      const index = Number(id.slice(1)) - 1
      if (
        lang >= 0 &&
        ((index >= 0 && index < 900) || (path === 'order' && id === 'all'))
      ) {
        openSample(kind, 0, id === 'all' ? -1 : index, lang)
        if (path === 'order') {
          $('orderWave').value = specific[4] || 'all'
          if (samples.world.order.ids.includes(id)) orderId = id
          tab('orderPanel')
        }
        return
      }
    }
    if (location.hash === '#order') {
      openSample('world')
      tab('orderPanel')
      return
    }
    const m =
      /^#(world|qa|belebele|evals|answers|penguins|axis|precision)(?:\/(\d+))?$/.exec(
        location.hash,
      )
    if (/^#evals\/[a-z]+\/(all|support|search)$/.test(location.hash)) {
      const index = samples.evals.result.records.findIndex(
        (r) => scoreLink(r.values) === location.hash,
      )
      openSample('evals', index)
    } else if (['world', 'qa', 'belebele'].includes(m?.[1]) && m[2] != null) {
      openSample(m[1], Number(m[2]))
      tab('graph')
    } else if (m) {
      let i = m[2] == null ? undefined : Number(m[2])
      // Version 0.3 shared nine numbered views. Resolve these against the expanded grid.
      if (m[1] === 'evals' && i <= 8) {
        const legacy = [
          'all/all',
          'sv/all',
          'en/all',
          'all/support',
          'all/search',
          'sv/support',
          'sv/search',
          'en/support',
          'en/search',
        ]
        i = samples.evals.result.records.findIndex(
          (r) => scoreLink(r.values) === '#evals/' + legacy[i],
        )
      }
      openSample(m[1], i)
    } else if (!result) openSample('world')
    if (own) edit()
  }
  function step(d) {
    for (let k = 1; k <= result.checked; k++) {
      const i =
        ((idx ?? (d === 1 ? -1 : 0)) + d * k + result.checked) % result.checked
      if (hasDiff(i)) {
        choose(i)
        return
      }
    }
  }
  function popup(id) {
    closeMenu()
    if ($('shade').hidden) focusBefore = document.activeElement
    $('shade').hidden = false
    $('window').inert = true
    $('about').hidden = id !== 'about'
    $('editor').hidden = id !== 'editor'
    put('modalName', t(id === 'editor' ? 'open' : 'help'))
    const ctl = $(id === 'editor' ? 'pick0' : 'ok')
    ctl.focus()
  }
  function closeDialog() {
    stop()
    put('error', '')
    $('shade').hidden = true
    $('window').inert = false
    $('about').hidden = true
    $('editor').hidden = true
    focusBefore?.focus?.()
    focusBefore = null
  }
  function edit(inputs) {
    $('error').classList.remove('info')
    stop()
    put('error', '')
    if (inputs) {
      pendingCsv = null
      clearPair()
    }
    if (inputs)
      inputs.forEach((s, i) => {
        read[i]++
        $('raw' + i).value = s
        $('file' + i).value = ''
        put('name' + i, '')
      })
    popup('editor')
  }
  function stop() {
    token++
    if (task) {
      task.worker?.terminate()
      clearTimeout(task.timer)
      URL.revokeObjectURL(task.url)
      task = null
    }
    put('runText', t('run'))
  }
  async function loadCsv() {
    const picker = $('csvFile')
    const file = picker.files?.[0]
    picker.value = ''
    if (!file) return
    stop()
    const seq = token
    $('error').classList.remove('info')
    if (file.size > 1000000) {
      put('error', t('large'))
      return
    }
    try {
      const data = await file.text()
      if (seq === token) run(data)
    } catch {
      if (seq === token) put('error', t('loadFail'))
    }
  }
  function downloadExample(asLabels = false) {
    const rows = JSON.parse(samples.evals.sources[0]).datasets.sample
    const csv = asLabels
      ? samples.answers.exampleCsv
      : [
          'language,task,model,final,draft',
          ...rows.map((r) =>
            [r.language, r.task, r.model, r.final, r.draft].join(','),
          ),
        ].join('\n') + '\n'
    const link = el(document.body, 'a')
    link.href = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    )
    link.download = asLabels
      ? 'PlotWitness-answers.csv'
      : 'PlotWitness-scores.csv'
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 20000)
  }
  function clearPair() {
    for (const side of ['A', 'B']) $('input' + side).value = ''
    $('pairImport').disabled = true
    put('pairNames', '')
  }
  function runFiles() {
    return ['A', 'B'].map((side) => $('input' + side).files?.[0])
  }
  function updatePair() {
    stop()
    // A replacement file must never let a stale import reach Compare.
    if (runFiles().some(Boolean)) {
      pendingCsv = null
      for (let i = 0; i < 2; i++) {
        read[i]++
        $('raw' + i).value = ''
        put('name' + i, '')
      }
    }
    const files = runFiles()
    put(
      'pairNames',
      files
        .map((f, i) => ['A', 'B'][i] + ' · ' + (f?.name || '…'))
        .join('  /  '),
    )
    $('pairImport').disabled = !files.every(Boolean)
    put('error', '')
  }
  async function importRuns() {
    stop()
    const seq = token,
      files = runFiles()
    if (!files.every(Boolean)) return
    if (files.some((f) => f.size > 2000000)) {
      put('error', t('qPair') + ' · 2 MB × 2')
      return
    }
    try {
      const data = await Promise.all(files.map((f) => f.text()))
      if (seq === token) run(data)
    } catch {
      if (seq === token) put('error', t('loadFail'))
    }
  }
  function downloadRun(i, kind = 'belebele') {
    const link = el(document.body, 'a')
    link.href = URL.createObjectURL(
      new Blob(
        [
          kind === 'order'
            ? samples.world.order.runs[i]
            : samples[kind].runs[i],
        ],
        { type: 'text/csv;charset=utf-8' },
      ),
    )
    link.download = (
      kind === 'world'
        ? ['world-mini.csv', 'world-e5.csv']
        : kind === 'order'
          ? ['order-mt0-small.csv', 'order-mt0-base.csv']
          : kind === 'qa'
            ? ['mt0-small.csv', 'mt0-base.csv']
            : ['mini.csv', 'e5.csv']
    )[i]
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 20000)
  }
  function run(csv) {
    const importing =
      typeof csv === 'string' || Array.isArray(csv) || csv?.grading === true
    $('error').classList.remove('info')
    if (task) {
      stop()
      put('error', '')
      return
    }
    const input = [$('raw0').value, $('raw1').value]
    const csvContext =
      !importing && pendingCsv?.sources.every((s, i) => s === input[i])
        ? pendingCsv
        : null
    if (!importing && input.some((s) => !s.trim())) {
      put('error', t('invalid'))
      return
    }
    put('error', t('working'))
    const id = ++token
    function fail(msg) {
      if (id !== token) return
      stop()
      put('error', msg)
    }
    try {
      const url = URL.createObjectURL(
        new Blob([JSON.parse($('bundle').textContent)], {
          type: 'text/javascript',
        }),
      )
      task = { url }
      const worker = (task.worker = new Worker(url))
      put('runText', t('cancel'))
      task.timer = setTimeout(() => fail(t('timeout')), 30000)
      worker.onerror = () => fail(t('worker'))
      worker.onmessage = ({ data }) => {
        if (id !== token) return
        if (csv?.grading && data.result) {
          closeDialog()
          show(
            data.result,
            null,
            data.sources,
            undefined,
            ['E5-small', t('yourRun')],
            data.details,
          )
          return
        }
        if (importing && data.sources) {
          edit(data.sources)
          pendingCsv = data
          $('strict').checked = true
          put('name0', t(data.audit.format === 'answers' ? 'before' : 'final'))
          put('name1', t(data.audit.format === 'answers' ? 'after' : 'draft'))
          $('error').classList.add('info')
          put('error', t('readyCsv'))
          $('run').focus()
          return
        }
        if (data.error) {
          const err = data.error
          fail(
            /valid JSON/.test(err)
              ? t('invalid')
              : /1 MB|5,000/.test(err)
                ? t('large')
                : t('cannotCompare') + '\n' + err,
          )
          return
        }
        closeDialog()
        if (csvContext) data.result.audit = csvContext.audit
        show(
          data.result,
          null,
          input,
          undefined,
          [$('name0').textContent, $('name1').textContent],
          csvContext?.details,
        )
      }
      worker.postMessage(
        importing
          ? { csv }
          : {
              sources: input,
              strict: $('strict').checked,
              evaluation: !!csvContext,
            },
      )
    } catch {
      fail(t('worker'))
    }
  }
  function save() {
    if (!lab) return
    const root = base.cloneNode(true)
    root.lang = locale
    root.dir = locale === 'ar' ? 'rtl' : 'ltr'
    root.querySelector('#samples').textContent = JSON.stringify({
      locales,
      language: locale,
      languageCodes,
      report: result,
      demo: sample,
      names,
      startAt: idx,
      orderOpen: active === 'orderPanel',
      auditOpen: active === 'audit' || active === 'questions',
      orderWave: active === 'orderPanel' ? $('orderWave').value : undefined,
      orderLanguage: active === 'orderPanel' ? orderLang : undefined,
      auditIndex:
        active === 'audit'
          ? result.audit?.groups.indexOf(chosenGroup)
          : undefined,
    }).replaceAll('<', '\\u003c')
    const url = URL.createObjectURL(
      new Blob(['<!doctype html>\n', root.outerHTML], {
        type: 'text/html;charset=utf-8',
      }),
    )
    const a = el(document.body, 'a')
    a.href = url
    a.download = 'PlotWitness-' + (sample || 'local') + '-report.html'
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 20000)
    put('story', t('saved'))
  }

  function closeMenu() {
    if (menu) {
      menu.hidden = true
      menu.previousElementSibling.setAttribute('aria-expanded', 'false')
      menu = null
    }
  }
  function toggleMenu(box) {
    const wasOpen = menu === box
    closeMenu()
    if (wasOpen) return
    menu = box
    box.previousElementSibling.setAttribute('aria-expanded', 'true')
    box.hidden = false
  }
  function hideWindow() {
    closeDialog()
    closeMenu()
    $('window').hidden = true
    $('restore').hidden = false
    $('restore').focus()
  }
  function maximize() {
    document.body.classList.toggle('full')
    $('max').dataset.tip = document.body.classList.contains('full')
      ? 'restore'
      : 'maximize'
    $('max').title = t($('max').dataset.tip)
    $('max').setAttribute('aria-label', $('max').title)
  }
  function sidebar() {
    const hidden = $('panes').classList.toggle('single')
    pressed($('find'), !hidden)
  }
  const commands = {
    open: () => edit(),
    csv: () => {
      edit()
      $('csvFile').click()
    },
    save,
    print: () => window.print(),
    close: hideWindow,
    explorer: sidebar,
    plots: () => tab('graph'),
    audit: () => tab('audit'),
    values: () => tab('values'),
    json: () => tab('source'),
    opening: () => choose(0),
    first: () => choose(result.first),
    prev: () => step(-1),
    next: () => step(1),
    help: () => popup('about'),
    locale: () => $('lang').focus(),
    share: async () => {
      if (!shareable()) return
      const url = location.origin + location.pathname + viewLink()
      try {
        await navigator.clipboard.writeText(url)
        put('story', t('copied'))
      } catch {
        window.prompt(t('share'), url)
      }
    },
  }
  const keys = {
    open: 'Ctrl+O',
    save: 'Ctrl+S',
    print: 'Ctrl+P',
    first: 'F4',
    prev: 'Shift+F3',
    next: 'F3',
    explorer: 'F6',
    help: 'F1',
  }
  function translateMenus() {
    closeMenu()
    const holder = $('menuItems')
    holder.replaceChildren()
    const groups = {
      file: lab
        ? ['open', 'csv', 'save', 'print', 'close']
        : ['print', 'close'],
      view: lab
        ? ['explorer', 'plots', 'values', 'json', 'locale']
        : ['explorer', 'plots', 'values', 'locale'],
      compare: ['opening', 'first', 'prev', 'next'],
      help: ['help'],
    }
    if (result.audit) groups.view.splice(2, 0, 'audit')
    for (const [name, items] of Object.entries(groups)) {
      const wrap = el(holder, 'div', '', 'menu')
      const toggle = el(wrap, 'button', t(name))
      toggle.setAttribute('aria-expanded', 'false')
      const box = el(wrap, 'div', '', 'dropdown raised')
      box.hidden = true
      toggle.onclick = () => toggleMenu(box)
      toggle.onkeydown = (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          if (menu !== box) toggleMenu(box)
          box.querySelector('button').focus()
        }
      }
      for (const action of items) {
        const btn = el(box, 'button', action === 'json' ? 'JSON' : t(action))
        if (keys[action]) el(btn, 'small', keys[action])
        if (['first', 'next', 'prev'].includes(action))
          btn.disabled = result.first < 0
        btn.onclick = () => {
          closeMenu()
          toggle.focus()
          commands[action]()
        }
      }
      box.onkeydown = (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          const btns = [...box.querySelectorAll('button:not(:disabled)')]
          btns[
            (btns.indexOf(document.activeElement) +
              (e.key === 'ArrowUp' ? -1 : 1) +
              btns.length) %
              btns.length
          ].focus()
        }
      }
    }
    const sh = $('shortcuts')
    sh.replaceChildren()
    for (const [name, k] of Object.entries(keys)) {
      if (!lab && (name === 'save' || name === 'open')) continue
      el(sh, 'kbd', k)
      el(sh, 'div', t(name))
    }
  }
  for (const [id, action] of Object.entries({
    own: 'open',
    scores: 'csv',
    export: 'save',
    share: 'share',
    prev: 'prev',
    next: 'next',
    print: 'print',
    find: 'explorer',
    hide: 'explorer',
    help: 'help',
  })) {
    $(id).onclick = () => commands[action]()
  }
  start.onclick = commands.opening
  first.onclick = commands.first
  $('max').onclick = maximize
  $('min').onclick = hideWindow
  $('closeWindow').onclick = hideWindow
  $('restore').onclick = () => {
    $('window').hidden = false
    $('restore').hidden = true
    $('lang').focus()
  }
  $('caption').ondblclick = (e) => {
    if (!e.target.closest('button')) maximize()
  }
  $('datasets').onchange = () => {
    const kind = $('datasets').value
    if (!kind) return
    if (hasItems() && ['world', 'qa', 'belebele'].includes(kind)) {
      const fromOrder = active === 'orderPanel' && orderId
      openSample(
        kind,
        0,
        fromOrder ? Number(orderId.slice(1)) - 1 : selectedItem,
        fromOrder ? langs.indexOf(orderLang) : selectedLang,
      )
    } else openSample(kind)
  }
  $('fold').onclick = () => {
    const hide = ($('diagnosis').hidden = !$('diagnosis').hidden)
    put('fold', hide ? '+' : '−')
    $('fold').title = t(hide ? 'restore' : 'hide')
    $('fold').setAttribute('aria-label', $('fold').title)
  }
  $('dismiss').onclick = closeDialog
  $('ok').onclick = closeDialog
  $('shade').onclick = (e) => {
    if (e.target === $('shade')) closeDialog()
  }
  $('run').onclick = () => run()
  for (const side of ['A', 'B']) {
    $('run' + side).onclick = () => $('input' + side).click()
    $('input' + side).onchange = updatePair
  }
  $('pairImport').onclick = importRuns
  $('templateCsv').onclick = () => {
    const language = langs[selectedLang]
    const rows = [
      'id,language,prediction',
      ...studyItems()[language].questions.map(
        (_, i) => questionId(i) + ',' + languageCodes[language] + ',',
      ),
    ]
    const link = el(document.body, 'a')
    link.href = URL.createObjectURL(
      new Blob([rows.join('\n') + '\n'], { type: 'text/csv;charset=utf-8' }),
    )
    link.download = 'Belebele-' + languageCodes[language] + '.csv'
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 20000)
  }
  $('gradeOpen').onclick = () => $('gradeInput').click()
  $('gradeInput').onchange = async () => {
    const picker = $('gradeInput'),
      file = picker.files?.[0]
    picker.value = ''
    if (!file) return
    edit(['', ''])
    const seq = token
    if (file.size > 1000000) {
      put('error', t('large'))
      return
    }
    try {
      const text = await file.text()
      if (seq === token)
        run({
          grading: true,
          text,
          reference: samples.world.runs[1],
          languageCodes,
        })
    } catch {
      if (seq === token) put('error', t('loadFail'))
    }
  }
  $('worldA').onclick = () => downloadRun(0, 'world')
  $('worldB').onclick = () => downloadRun(1, 'world')
  $('ordA').onclick = () => downloadRun(0, 'order')
  $('ordB').onclick = () => downloadRun(1, 'order')
  $('qaA').onclick = () => downloadRun(0, 'qa')
  $('qaB').onclick = () => downloadRun(1, 'qa')
  $('miniCsv').onclick = () => downloadRun(0)
  $('e5Csv').onclick = () => downloadRun(1)
  $('csvFile').onchange = loadCsv
  $('getCsv').onclick = () => downloadExample(false)
  $('getAnswers').onclick = () => downloadExample(true)
  $('pickCsv').onclick = () => $('csvFile').click()
  $('fill').onclick = () => edit(samples[last].sources)
  $('clear').onclick = () => {
    edit(['', ''])
  }
  $('edit').onclick = () => {
    if (!lab) return
    const best = result.diagnosis.trials[selected]
    const copy = JSON.parse(texts[1])
    const parent = best.path.slice(0, -1).reduce((obj, k) => obj[k], copy)
    parent[best.path.at(-1)] = best.reference
    edit([texts[0], JSON.stringify(copy, null, 2)])
    $('strict').checked = result.strict
    $('error').classList.add('info')
    put('error', t('editHint'))
  }
  // The pane decides which side a file belongs to, even in a mirrored window.
  if (lab) {
    const filesDrag = (e) =>
      Array.from(e.dataTransfer?.types || []).includes('Files')
    for (const type of ['dragover', 'drop'])
      document.addEventListener(type, (e) => {
        if (filesDrag(e)) e.preventDefault()
      })
    for (const i of [0, 1]) {
      const picker = $('file' + i)
      const zone = picker.closest('fieldset')
      $('pick' + i).onclick = () => picker.click()
      async function receive(files) {
        if (!files?.length) return
        pendingCsv = null
        stop()
        const current = ++read[i]
        $('error').classList.remove('info')
        if (files.length !== 1) {
          put('error', t('drop'))
          return
        }
        const f = files[0]
        if (f.size > 1000000) {
          put('error', t('large'))
          return
        }
        put('error', '')
        $('raw' + i).value = ''
        put('name' + i, f.name)
        try {
          const source = await f.text()
          if (current === read[i]) $('raw' + i).value = source
        } catch {
          if (current === read[i]) put('error', t('loadFail'))
        }
      }
      picker.onchange = () => {
        const job = receive(picker.files)
        picker.value = ''
        return job
      }
      zone.ondragover = (e) => {
        if (!filesDrag(e)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        zone.classList.add('receiving')
      }
      zone.ondragleave = (e) => {
        if (!zone.contains(e.relatedTarget)) zone.classList.remove('receiving')
      }
      zone.ondrop = (e) => {
        zone.classList.remove('receiving')
        if (!filesDrag(e)) return
        e.preventDefault()
        return receive(e.dataTransfer.files)
      }
      $('raw' + i).oninput = () => {
        clearPair()
        pendingCsv = null
        read[i]++
        stop()
        picker.value = ''
        put('name' + i, '')
        put('error', '')
      }
    }
  }
  $('strict').onchange = () => {
    stop()
    put('error', '')
  }
  visit.onchange = () => choose(visit.selectedIndex)
  for (const b of all('[data-panel]'))
    b.onclick = () => {
      if (
        b.dataset.panel === 'questions' &&
        active === 'orderPanel' &&
        hasItems() &&
        orderId
      ) {
        selectedItem = Number(orderId.slice(1)) - 1
        selectedLang = langs.indexOf(orderLang)
        $('qMode').value = 'all'
        $('qSearch').value = ''
      }
      if (
        b.dataset.panel === 'orderPanel' &&
        active === 'questions' &&
        hasItems()
      ) {
        orderLang = langs[selectedLang]
        const id = questionId(selectedItem)
        if (samples.world.order.ids.includes(id)) {
          const wave = samples.world.order.memberships[$('orderWave').value]
          if (wave && !wave.includes(id)) $('orderWave').value = 'all'
          orderId = id
        }
        $('orderFilter').value = 'all'
      }
      tab(b.dataset.panel)
    }
  for (const b of all('[data-icon]')) glyph(b, b.dataset.icon)
  for (const [code, { name }] of Object.entries(locales)) {
    const op = el($('lang'), 'option', name)
    op.value = code
    op.lang = code
  }
  $('lang').onchange = () => {
    locale = $('lang').value
    try {
      localStorage.setItem(key, locale)
    } catch {}
    refresh()
  }
  put(
    'credits',
    props.credits || 'PlotWitness / Vega-Lite · Palmer Penguins (CC0)',
  )
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.menu')) closeMenu()
  })
  document.addEventListener('keydown', (e) => {
    if ($('window').hidden) return
    if (e.key === 'Escape') {
      if (menu) {
        const target = menu.previousElementSibling
        closeMenu()
        target.focus()
      } else closeDialog()
      return
    }
    if (!$('shade').hidden) {
      if (e.key === 'Tab') {
        const tabbable = [
          ...$('dialog').querySelectorAll(
            'button:not([disabled]),textarea,input:not([hidden]),a,summary',
          ),
        ].filter((n) => !n.closest('[hidden]'))
        if (e.shiftKey && document.activeElement === tabbable[0]) {
          e.preventDefault()
          tabbable.at(-1).focus()
        } else if (!e.shiftKey && document.activeElement === tabbable.at(-1)) {
          e.preventDefault()
          tabbable[0].focus()
        }
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key === 'Enter' &&
        !$('editor').hidden
      ) {
        e.preventDefault()
        run()
      }
      return
    }
    const k = e.key.toLowerCase()
    let action = {
      f1: 'help',
      f3: e.shiftKey ? 'prev' : 'next',
      f4: 'first',
      f6: 'explorer',
    }[k]
    if (lab && (e.ctrlKey || e.metaKey)) action = { o: 'open', s: 'save' }[k]
    if (
      action &&
      !e.altKey &&
      !(result.first < 0 && ['prev', 'next', 'first'].includes(action))
    ) {
      e.preventDefault()
      closeMenu()
      commands[action]()
    }
  })
  const sash = $('sash')
  const resize = (pixels) => {
    const x = Math.round(
      Math.max(215, Math.min(pixels, 440, $('panes').clientWidth * 0.41)),
    )
    $('panes').style.setProperty('--left', x + 'px')
    sash.setAttribute('aria-valuenow', x)
  }
  sash.onpointerdown = (e) => {
    sash.setPointerCapture(e.pointerId)
    e.preventDefault()
  }
  sash.onpointermove = (e) => {
    if (!sash.hasPointerCapture(e.pointerId)) return
    const b = $('panes').getBoundingClientRect()
    resize(locale === 'ar' ? b.right - e.clientX : e.clientX - b.left)
  }
  sash.onkeydown = (e) => {
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault()
      resize(
        $('explorer').clientWidth +
          (e.key === 'ArrowRight' ? 12 : -12) * (locale === 'ar' ? -1 : 1),
      )
    }
  }
  sash.ondblclick = () => $('panes').style.removeProperty('--left')
  window.addEventListener('hashchange', route)
  if (lab) route()
  else show(report, props.demo, null, props.startAt, props.names)
})()
