// An aggregate report can come from the offline SQLite importer or the built-in replay.
const fields = ['both', 'gain', 'loss', 'neither']
const $ = (id) => document.getElementById(id)
const count = (n) => n.toLocaleString('en-US')
const percent = (v) => (v * 100).toFixed(1) + '%'
const delta = (r) => (r.gain - r.loss) / r.n
const change = (r) =>
  (delta(r) > 0 ? '+' : '') + (delta(r) * 100).toFixed(1) + ' pp'
const switches = (r) => (r.gain + r.loss) / r.n
const text = (s) =>
  typeof s === 'string' &&
  s.trim() === s &&
  s.length > 0 &&
  Array.from(s).length <= 120 &&
  !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(s)
const blank = (label) => ({ label, both: 0, gain: 0, loss: 0, neither: 0 })

export function validateReport(data) {
  const fail = () => {
    throw Error(
      'Open a valid PlotWitness Data JSON report with unique segment names and non-negative counts.',
    )
  }
  if (
    data?.schema !== 'plotwitness-pairs-1' ||
    !text(data.name) ||
    !Array.isArray(data.groups) ||
    !data.groups.length ||
    data.groups.length > 10000
  )
    fail()
  const labels = new Set()
  const total = blank('All segments')
  total.n = 0
  const groups = data.groups.map((row) => {
    if (!text(row?.label) || labels.has(row.label)) fail()
    labels.add(row.label)
    const result = blank(row.label)
    result.n = 0
    for (const field of fields) {
      if (!Number.isSafeInteger(row[field]) || row[field] < 0) fail()
      result[field] = row[field]
      result.n += row[field]
      total[field] += row[field]
    }
    if (!result.n) fail()
    total.n += result.n
    return result
  })
  if (
    !Number.isSafeInteger(total.n) ||
    !Number.isSafeInteger(data.questions) ||
    data.questions < 1 ||
    data.questions > total.n
  )
    fail()
  return { name: data.name, questions: data.questions, groups, total }
}

export function recordedReport(rows) {
  const groups = new Map(),
    questions = new Set()
  for (const [label, id, key, a, , , b] of rows) {
    const row = groups.get(label) || blank(label)
    row[
      a === key ? (b === key ? 'both' : 'loss') : b === key ? 'gain' : 'neither'
    ]++
    groups.set(label, row)
    questions.add(id)
  }
  return validateReport({
    schema: 'plotwitness-pairs-1',
    name: 'mT0-small · Layout 1 vs 4',
    questions: questions.size,
    groups: [...groups.values()],
  })
}

export function database(rows, saveAs) {
  const example = recordedReport(rows)
  let report = example,
    current,
    page = 0,
    ticket = 0
  const size = 16
  function select(r) {
    current = r
    $('dbName').textContent = r.label
    $('dbN').textContent = count(r.n) + ' cases'
    $('dbDetail').innerHTML = [
      ['Before', percent((r.both + r.loss) / r.n)],
      ['After', percent((r.both + r.gain) / r.n)],
      ['Change', change(r)],
      ['Switched', percent(switches(r))],
      ['Right twice', count(r.both)],
      ['Gained', count(r.gain)],
      ['Lost', count(r.loss)],
      ['Wrong twice', count(r.neither)],
    ]
      .map(([label, v]) => `<div><dt>${label}</dt><dd>${v}</dd></div>`)
      .join('')
    for (const btn of $('dbList').children)
      btn.setAttribute('aria-pressed', btn.rowData === current)
    $('dbAll').setAttribute('aria-pressed', r === report.total)
  }

  function render() {
    const q = $('dbQuery').value.trim().toLowerCase()
    const score = {
      switches,
      loss: (r) => r.loss / r.n,
      gain: (r) => r.gain / r.n,
      delta,
      n: (r) => r.n,
    }[$('dbSort').value]
    const rows = report.groups
      .filter((r) => r.label.toLowerCase().includes(q))
      .sort((a, b) => score(b) - score(a) || a.label.localeCompare(b.label))
    const start = page * size
    const visible = rows.slice(start, start + size)
    $('dbList').replaceChildren()
    for (const r of visible) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.rowData = r
      btn.className = 'dbRow'
      btn.innerHTML = `<b></b><span>${count(r.n)}</span>
        <span class="dbDiverge"><i style="width:${(50 * r.loss) / r.n}%"></i><i style="width:${(50 * r.gain) / r.n}%"></i></span>
        <span>${percent(switches(r))}</span><span>${change(r)}</span>`
      btn.firstChild.textContent = r.label
      btn.title =
        r.label + ' · ' + count(r.loss) + ' lost · ' + count(r.gain) + ' gained'
      btn.onclick = () => select(r)
      $('dbList').append(btn)
    }
    $('dbPage').textContent = rows.length
      ? `${start + 1}–${start + visible.length} of ${count(rows.length)}`
      : 'No matching segments'
    $('dbPrev').disabled = page === 0
    $('dbNext').disabled = start + size >= rows.length
    select(visible.includes(current) ? current : report.total)
  }

  function open(data) {
    report = data
    const t = report.total
    $('dbSource').textContent =
      (report === example ? 'Recorded example · ' : 'Imported summary · ') +
      report.name
    $('dbOverview').textContent =
      count(t.n) +
      ' cases across ' +
      count(report.questions) +
      ' source questions. ' +
      count(t.loss) +
      ' lost and ' +
      count(t.gain) +
      ' gained. ' +
      percent(switches(t)) +
      ' switched correctness.'
    $('dbAlert').textContent = ''
    $('dbQuery').value = ''
    $('dbSort').value = 'switches'
    page = 0
    current = null
    render()
  }
  $('dbFile').onchange = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    const task = ++ticket
    try {
      if (file.size > 8000000) throw Error()
      const data = validateReport(JSON.parse(await file.text()))
      if (task === ticket) open(data)
    } catch {
      if (task === ticket)
        $('dbAlert').textContent =
          'Could not open this report. Use a valid Data JSON up to 8 MB. The displayed data is unchanged.'
    }
  }
  $('dbOpen').onclick = () => $('dbFile').click()
  $('dbReset').onclick = () => {
    ticket++
    open(example)
  }
  $('dbSort').onchange = $('dbQuery').oninput = () => {
    page = 0
    render()
  }
  $('dbPrev').onclick = () => {
    page--
    render()
  }
  $('dbNext').onclick = () => {
    page++
    render()
  }
  $('dbAll').onclick = () => select(report.total)
  $('dbExport').onclick = () =>
    saveAs(
      'PlotWitness-segments.json',
      JSON.stringify({
        schema: 'plotwitness-pairs-1',
        name: report.name,
        questions: report.questions,
        groups: report.groups.map(({ n, ...g }) => g),
      }),
      'application/json',
    )
  open(example)
}
