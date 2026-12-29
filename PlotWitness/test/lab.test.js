import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as file } from 'node:fs'
import { JSDOM, VirtualConsole } from 'jsdom'
import vm from 'node:vm'
import { compare } from '../src/index.js'
const read = (p) => file(new URL('../' + p, import.meta.url), 'utf8')
// Large inline datasets are shared as text between test instances. Set the same
// textContent immediately before startup to avoid re-tokenizing 20 MB of JSON
// in the jsdom HTML parser for every test. Real browser checks use the file as-is.
const completeHtml = read('site/index.html')
const block =
  /(<script id="samples" type="application\/json">)([\s\S]*?)(<\/script>)/
const payload = block.exec(completeHtml)[2]
const pageHtml = completeHtml.replace(
  block,
  (_, open, data, close) =>
    open +
    close +
    '<script>document.getElementById("samples").textContent=window.__fixture; delete window.__fixture; document.currentScript.remove()</script>',
)

const pair = (id) =>
  ['reference', 'candidate'].map((t) =>
    JSON.parse(read('examples/' + id + '/' + t + '.vl.json')),
  )

test('strict mode handles the nested marks in rounded bars and sub-label precision', async () => {
  for (const id of ['axis', 'precision']) {
    const charts = pair(id)
    const base = await compare(...charts, { shrink: false })
    const enhanced = await compare(...charts, { strict: true, maxProbes: 20 })
    assert.equal(base.status, 'match')
    assert.equal(enhanced.first, 0)
    assert.equal(enhanced.diagnosis.trials[0].remaining, 0)
    assert.ok(enhanced.reduction.verified)
    assert.match(
      enhanced.records[0].right[0],
      id === 'axis' ? /higher down/ : /41.28/,
    )
  }
})
test('numeric checks ignore floating noise and canvas resizing', async () => {
  const charts = pair('evals')
  charts[1].height = 290
  charts[1].width = 537
  const r = await compare(...charts, { strict: true, shrink: false })
  assert.equal(r.different, 48)
  assert.equal(r.first, 35)
  assert.equal(r.diagnosis.trials[0].remaining, 0)
  await assert.rejects(
    compare(...charts, { strict: true, fields: ['model'] }),
    /separately/,
  )
})
test('strict checks detect dynamic horizontal scale direction and ignore offset', async () => {
  const a = {
    data: { values: [{ v: 2 }, { v: 5 }] },
    mark: 'point',
    encoding: {
      x: { field: 'v', type: 'quantitative', scale: { domain: [0, 10] } },
    },
  }
  const b = structuredClone(a)
  b.encoding.x.scale.domain = [10, 0]
  const r = await compare(a, b, { strict: true, shrink: false })
  assert.match(r.records[0].right[0], /higher left/)
  b.encoding.x.scale.domain = [-20, 20]
  assert.equal((await compare(a, b, { strict: true })).status, 'match')
})
function mount(t, hash, base = 'https://demo.invalid/plotwitness/') {
  const errors = [],
    vc = new VirtualConsole(),
    blobs = new Map(),
    files = []
  vc.on('jsdomError', (e) => errors.push(e.message))
  let ids = 0
  const dom = new JSDOM(pageHtml, {
    runScripts: 'dangerously',
    url: base + hash,
    virtualConsole: vc,
    beforeParse(w) {
      w.__fixture = payload
      w.TextEncoder = TextEncoder
      w.Blob = Blob
      w.URL.createObjectURL = (b) => {
        const id = 'blob:test-' + ++ids
        blobs.set(id, b)
        return id
      }
      w.URL.revokeObjectURL = (id) => blobs.delete(id)
      w.HTMLAnchorElement.prototype.click = function () {
        files.push(blobs.get(this.href))
      }
      // Use the real embedded worker bundle in a fresh JS context. The shim only
      // models message passing and blob loading. It does not emulate rendering.
      w.Worker = class {
        constructor(url) {
          this.code = blobs.get(url).text()
        }
        terminate() {
          this.done = true
        }
        postMessage(data) {
          this.finished = this.code
            .then(async (source) => {
              const ctx = {
                URL,
                console,
                structuredClone,
                setInterval,
                clearInterval,
                setTimeout,
                clearTimeout,
                TextEncoder,
                TextDecoder,
                performance,
                postMessage: (value) => {
                  if (!this.done)
                    this.onmessage({ data: structuredClone(value) })
                },
              }
              ctx.self = ctx
              vm.runInNewContext(source, ctx, {
                contextCodeGeneration: { strings: false, wasm: false },
              })
              await ctx.onmessage({ data: structuredClone(data) })
            })
            .catch((e) => {
              errors.push(e.message)
              this.onerror?.(e)
            })
          w.lastWorker = this
        }
      }
    },
  })
  t.after(() => {
    dom.window.close()
    assert.deepEqual(errors, [])
  })
  const doc = dom.window.document
  const $ = (id) => doc.getElementById(id)
  return {
    dom,
    doc,
    $,
    files,
    async run() {
      $('run').click()
      await dom.window.lastWorker.finished
    },
  }
}
test('example deep links, first failure and exported offline report', async (t) => {
  const { dom, doc, $, files } = mount(t, '#evals/0')
  assert.equal($('metricB').textContent, 'Cedar 80%  ·  Reed 75%')
  $('failure').click()
  assert.equal(dom.window.location.hash, '#evals/sv/support')
  assert.match($('outcome').textContent, /90% to 60%/)
  $('next').click()
  assert.equal(dom.window.location.hash, '#evals/sv/search')
  doc.querySelector('[data-example="axis"]').click()
  assert.match($('right').textContent, /higher down/)
  $('export').click()
  const content = await files[0].text()
  const saved = new JSDOM(content, { runScripts: 'dangerously' })
  assert.match(
    saved.window.document.getElementById('state').textContent,
    /Different/,
  )
  saved.window.close()
  assert.equal(doc.querySelectorAll('script[src]').length, 0)
  assert.match(pageHtml, /connect-src 'none'/)
})
test('a bundled worker runs all four repair examples and can recheck a repair', async (t) => {
  const { dom, doc, $, run } = mount(t, '#own')
  assert.equal($('editor').hidden, false)
  for (const name of ['axis', 'precision', 'penguins', 'evals']) {
    doc.querySelector('[data-example="' + name + '"]').click()
    $('own').click()
    $('fill').click()
    await run()
    assert.equal($('error').textContent, '')
    assert.equal($('share').hidden, true)
    assert.equal(dom.window.location.hash, '')
    assert.equal($('check').hidden, false)
    $('edit').click()
    await run()
    assert.equal($('story').textContent, 'All checked views agree.')
  }
})
test('bad files are rejected and local views never put private data into links', async (t) => {
  const { dom, $, run } = mount(t, '#evals/0', 'file:///tmp/local-test.html')
  assert.equal($('share').hidden, true)
  $('own').click()
  $('raw0').value = 'invalid'
  $('raw1').value = '{}'
  await run()
  assert.match($('error').textContent, /valid JSON/)
  const a = {
    mark: 'point',
    data: { values: [{ x: '<em>private</em>' }] },
    encoding: { x: { field: 'x', type: 'nominal' } },
  }
  $('raw0').value = $('raw1').value = JSON.stringify(a)
  await run()
  assert.ok(!dom.window.location.href.includes('private'))
  assert.ok(!$('left').querySelector('em'))
  assert.match($('left').textContent, /private/)
  assert.equal($('share').hidden, true)
})
test('all seven example pairs match the code and saved results', async (t) => {
  const { $ } = mount(t, '#penguins/6')
  for (const [name, x] of Object.entries(JSON.parse(payload).samples)) {
    assert.deepEqual(
      x.sources.map((s) => JSON.parse(s)),
      pair(name),
    )
    const r = await compare(...pair(name), { strict: true, shrink: false })
    assert.deepEqual(
      r.records,
      x.result.records.map(({ referenceSVG, candidateSVG, ...s }) => s),
    )
  }
})

test('all 16 interface translations cover the same labels and preserve selected views', (t) => {
  const { dom, doc, $ } = mount(t, '#evals/5')
  const { locales } = JSON.parse(payload)
  const codes = [
    'en',
    'sv',
    'ar',
    'es',
    'fr',
    'de',
    'pt',
    'zh',
    'hi',
    'bn',
    'ru',
    'ja',
    'ko',
    'id',
    'tr',
    'it',
  ]
  assert.equal($('lang').options.length, codes.length)
  for (const code of codes) {
    const { dict } = locales[code]
    assert.deepEqual(Object.keys(dict), Object.keys(locales.en.dict))
    assert.ok(Object.values(dict).every((s) => s.trim().length))
    $('lang').value = code
    $('lang').dispatchEvent(new dom.window.Event('change'))
    assert.equal(doc.documentElement.lang, code)
    assert.equal(doc.documentElement.dir, code === 'ar' ? 'rtl' : 'ltr')
    assert.equal($('param-language').selectedIndex, 1)
    assert.equal($('param-task').selectedIndex, 1)
    assert.equal($('chooser').selectedIndex, 35)
    assert.equal($('state').textContent, dict.different)
    assert.ok(!$('outcome').textContent.includes('{a}'))
    assert.equal($('lang').getAttribute('aria-label'), dict.uiLocale)
    assert.equal(dom.window.localStorage.getItem('plotwitness.language'), code)
    for (const node of doc.querySelectorAll('[data-l]'))
      assert.equal(node.textContent, dict[node.dataset.l])
    const svg = decodeURIComponent(
      $('imageA').src.split(',').slice(1).join(','),
    )
    assert.ok(svg.includes('>' + dict.model + '</text>'), code)
    $('start').click()
    assert.equal($('state').textContent, dict.same)
    $('failure').click()
  }
})
test('export opens at the chosen language and combination without retaining source editors or the worker', async (t) => {
  const { dom, $, files } = mount(t, '#evals/7')
  $('own').click()
  $('raw0').value = 'DO_NOT_EXPORT_THIS_DRAFT'
  $('dismiss').click()
  $('lang').value = 'ar'
  $('lang').dispatchEvent(new dom.window.Event('change'))
  $('export').click()
  const content = await files[0].text()
  assert.ok(!content.includes('DO_NOT_EXPORT_THIS_DRAFT'))
  const saved = new JSDOM(content, { runScripts: 'dangerously' })
  const d = saved.window.document
  assert.equal(d.getElementById('bundle'), null)
  assert.equal(d.documentElement.dir, 'rtl')
  assert.equal(d.getElementById('visit').selectedIndex, 37)
  assert.ok(
    d.getElementById('left').src.startsWith('data:image/svg+xml;base64,'),
  )
  assert.equal(d.getElementById('lang').value, 'ar')
  d.getElementById('lang').value = 'sv'
  d.getElementById('lang').dispatchEvent(new saved.window.Event('change'))
  assert.equal(d.getElementById('visit').selectedIndex, 37)
  assert.equal(d.getElementById('active').textContent, 'Engelska / Support')
  assert.equal(d.documentElement.dir, 'ltr')
  saved.window.close()
})
test('menus, shortcuts, folders, window controls and inspector tabs are functional', (t) => {
  const { dom, doc, $ } = mount(t, '#evals/5')
  const key = (name, opts = {}) =>
    doc.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: name, ...opts }),
    )
  key('F3')
  assert.equal($('chooser').selectedIndex, 36)
  key('F3', { shiftKey: true })
  assert.equal($('chooser').selectedIndex, 35)
  key('F6')
  assert.ok($('panes').classList.contains('single'))
  key('F6')
  assert.ok(!$('panes').classList.contains('single'))
  key('F1')
  assert.ok(!$('about').hidden)
  key('Escape')
  assert.ok($('shade').hidden)
  $('min').click()
  assert.ok($('window').hidden)
  $('restore').click()
  assert.ok(!$('window').hidden)
  $('max').click()
  assert.ok(doc.body.classList.contains('full'))
  doc.querySelector('.root').click()
  assert.ok(doc.querySelector('.branch').hidden)
  doc.querySelector('.root').click()
  assert.ok(!doc.querySelector('.branch').hidden)
  doc.querySelector('[data-panel="source"]').click()
  assert.equal(JSON.parse($('src1').textContent).datasets.sample.length, 1280)
  doc.querySelector('[data-panel="graph"]').click()
  assert.equal($('src1').textContent, '')
  doc.querySelector('.menu>button').click()
  assert.ok(!doc.querySelector('.dropdown').hidden)
  key('Escape')
  assert.ok(doc.querySelector('.dropdown').hidden)
})
test('changing the UI language leaves custom chart data and control names intact', async (t) => {
  const { dom, $, run } = mount(t, '#own')
  const spec = {
    mark: 'point',
    data: { values: [{ x: 'North' }] },
    params: [
      {
        name: 'language',
        bind: { input: 'select', options: ['Swedish', 'English'] },
        value: 'Swedish',
      },
    ],
    encoding: { x: { field: 'x', type: 'nominal', title: 'Model' } },
  }
  $('raw0').value = $('raw1').value = JSON.stringify(spec)
  await run()
  const original = $('imageA').src
  $('lang').value = 'zh'
  $('lang').dispatchEvent(new dom.window.Event('change'))
  assert.equal($('imageA').src, original)
  assert.equal($('param-language').options[0].textContent, 'Swedish')
  assert.equal($('state').textContent, '一致')
})

test('pasted Unicode data uses the byte limit and distinguishes unsupported pairs from malformed JSON', async (t) => {
  const { dom, $, run } = mount(t, '#evals/5')
  $('lang').value = 'es'
  $('lang').dispatchEvent(new dom.window.Event('change'))
  $('own').click()
  $('raw0').value = JSON.stringify({ value: '測'.repeat(340000) })
  $('raw1').value = '{}'
  await run()
  assert.match($('error').textContent, /1 MB/)
  $('raw0').value = '{}'
  await run()
  assert.match($('error').textContent, /No se pudieron comparar/)
})
test('the filter grid follows arrow keys in both directions and stops at edges', (t) => {
  const { dom, doc, $ } = mount(t, '#evals/0')
  for (const lang of ['en', 'ar']) {
    $('start').click()
    $('lang').value = lang
    $('lang').dispatchEvent(new dom.window.Event('change'))
    const grid = $('matrix')
    const key = (k) =>
      doc.activeElement.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', {
          key: k,
          bubbles: true,
          cancelable: true,
        }),
      )
    grid.querySelector('button').focus()
    key(lang === 'ar' ? 'ArrowRight' : 'ArrowLeft')
    assert.equal($('chooser').selectedIndex, 0)
    key('ArrowDown')
    key(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight')
    assert.equal($('chooser').selectedIndex, 35)
    assert.equal(doc.activeElement, grid.querySelector('[aria-pressed=true]'))
  }
})
test('drop targets keep reference and candidate separate, handle overlapping reads and run the actual comparison', async (t) => {
  const { dom, $, run } = mount(t, '#evals/0')
  $('lang').value = 'sv'
  $('lang').dispatchEvent(new dom.window.Event('change'))
  $('own').click()
  const drop = (i, ...files) =>
    $('file' + i)
      .closest('fieldset')
      .ondrop({
        dataTransfer: { types: ['Files'], files },
        preventDefault() {},
      })
  const sources = pair('axis').map((data, i) => ({
    name: 'å' + i + '.json',
    text: async () => JSON.stringify(data),
    size: 600,
  }))
  await drop(0, ...sources)
  assert.match($('error').textContent, /JSON-fil/)
  let resolve
  const old = drop(0, {
    name: 'old.json',
    text: () => new Promise((r) => (resolve = r)),
    size: 100,
  })
  await drop(0, sources[0])
  resolve('outdated')
  await old
  await drop(1, sources[1])
  assert.equal($('name0').textContent, 'å0.json')
  assert.equal($('name1').textContent, 'å1.json')
  await run()
  assert.equal($('error').textContent, '')
  assert.equal($('state').textContent, 'Olika')
  assert.match($('right').textContent, /higher down/)
})

test('all 32 evaluation languages have independent Support and Search views, including in an offline replay', async (t) => {
  const { dom, doc, $, files } = mount(t, '#evals/ar/support')
  const codes = JSON.parse(read('src/evaluation-languages.json'))
  const tasks = $('param-task'),
    langs = $('param-language')
  assert.equal(langs.options.length, 33)
  assert.equal($('chooser').options.length, 99)
  assert.equal(doc.querySelectorAll('#matrix tbody tr').length, 33)
  assert.equal($('active').textContent, 'Arabic / Support')
  assert.match($('outcome').textContent, /100% to 50%/)
  const set = (select, index) => {
    select.selectedIndex = index
    select.dispatchEvent(new dom.window.Event('change'))
  }
  for (const [i, [language, code]] of Object.entries(codes).entries()) {
    set(langs, i + 1)
    for (const [j, task] of ['Support', 'Search'].entries()) {
      set(tasks, j + 1)
      assert.equal($('active').textContent, language + ' / ' + task)
      assert.equal(
        dom.window.location.hash,
        '#evals/' + code + '/' + task.toLowerCase(),
      )
      assert.equal(
        $('matrix')
          .querySelector('[aria-pressed=true]')
          .closest('tr')
          .querySelector('th').textContent,
        language,
      )
    }
  }
  assert.equal($('active').textContent, 'Punjabi / Search')
  set(langs, 3)
  set(tasks, 1)
  $('lang').value = 'sv'
  $('lang').dispatchEvent(new dom.window.Event('change'))
  assert.match($('active').textContent, /arabiska/i)
  assert.equal(dom.window.location.hash, '#evals/ar/support')
  $('export').click()
  const saved = new JSDOM(await files[0].text(), { runScripts: 'dangerously' })
  const doc2 = saved.window.document
  assert.equal(
    doc2.getElementById('active').textContent,
    $('active').textContent,
  )
  assert.equal(doc2.getElementById('param-language').options.length, 33)
  assert.equal(doc2.getElementById('param-language').selectedIndex, 3)
  saved.window.close()
})
test('CSV import compares other languages with original scripts and does not add a share link', async (t) => {
  const { dom, $, files, run } = mount(t, '#evals/0')
  $('own').click()
  $('getCsv').click()
  assert.equal(await files[0].text(), read('examples/evals/scores.csv'))
  const csv =
    'language,task,model,final,draft\nአማርኛ,QA,One,1,1\nአማርኛ,QA,Two,0,1\nગુજરાતી,QA,One,1,1\nગુજરાતી,QA,Two,1,0'
  Object.defineProperty($('csvFile'), 'files', {
    value: [{ size: csv.length, text: async () => csv }],
  })
  await $('csvFile').onchange()
  await dom.window.lastWorker.finished
  assert.match($('error').textContent, /Both charts are ready/)
  assert.equal(JSON.parse($('raw1').value).datasets.sample.length, 4)
  await run()
  assert.equal($('error').textContent, '')
  assert.equal($('active').textContent, 'አማርኛ / All')
  assert.equal($('param-language').options[2].textContent, 'ગુજરાતી')
  assert.equal($('coverage').textContent, '6 / 6')
  assert.equal($('state').textContent, 'Different')
  assert.equal($('share').hidden, true)
  assert.equal(dom.window.location.hash, '')
})

test('language audit sorts, filters, clears, navigates to a chart and handles an empty result', (t) => {
  const { dom, doc, $ } = mount(t, '#evals/all/all')
  const change = (id, value, event = 'change') => {
    $(id).value = value
    $(id).dispatchEvent(new dom.window.Event(event))
  }
  $('auditTab').click()
  assert.equal($('auditBody').rows.length, 128)
  assert.match($('auditInfo').textContent, /Arabic.*Support.*Reed/)
  assert.match($('auditInfo').textContent, /10\/10.*5\/10/)
  change('auditOrder', 'gain')
  assert.equal($('auditBody').rows[0].cells[5].textContent, '+50')
  change('auditSearch', 'Spanish', 'input')
  assert.equal($('auditBody').rows.length, 4)
  change('auditFilter', 'loss')
  assert.equal($('auditBody').rows.length, 1)
  $('auditGo').click()
  assert.equal($('active').textContent, 'Spanish / Search')
  assert.equal($('graph').hidden, false)
  $('auditTab').click()
  change('auditSearch', 'no-such-language', 'input')
  assert.equal($('auditGo').disabled, true)
  assert.equal($('noRows').hidden, false)
  $('auditReset').click()
  assert.equal($('auditBody').rows.length, 128)
  doc.querySelector('[data-example="penguins"]').click()
  assert.equal($('auditTab').hidden, true)
  assert.equal($('auditBody').rows.length, 0)
})
test('the answer example reveals offsetting Arabic changes and preserves the audit in a saved replay', async (t) => {
  const { dom, doc, $, files } = mount(t, '#answers/0')
  assert.equal($('audit').hidden, false)
  assert.match($('story').textContent, /Equal rates/)
  assert.equal($('offsetLegend').hidden, false)
  assert.equal(
    $('matrix').querySelectorAll('button[title*="Equal rates"]').length,
    18,
  )
  assert.equal($('matrix').querySelectorAll('use[href="#i-warn"]').length, 18)
  $('auditFilter').value = 'balanced'
  $('auditFilter').dispatchEvent(new dom.window.Event('change'))
  assert.equal($('auditBody').rows.length, 8)
  const row = Array.from($('auditBody').rows).find(
    (r) => r.cells[0].textContent === 'Arabic',
  )
  row.click()
  assert.match($('auditInfo').textContent, /Ara-1/)
  assert.match($('auditInfo').textContent, /نعم/)
  assert.match($('auditInfo').textContent, /لا/)
  $('lang').value = 'ar'
  $('lang').dispatchEvent(new dom.window.Event('change'))
  assert.equal(doc.documentElement.dir, 'rtl')
  assert.match($('auditInfo').textContent, /العربية/)
  $('export').click()
  const content = await files[0].text()
  assert.ok(!content.includes('Ara-1'))
  const saved = new JSDOM(content, { runScripts: 'dangerously' })
  const d = saved.window.document
  assert.equal(d.getElementById('audit').hidden, false)
  assert.match(d.getElementById('auditInfo').textContent, /العربية/)
  assert.equal(d.querySelectorAll('#auditInfo tbody tr').length, 0)
  d.getElementById('auditGo').click()
  assert.equal(d.getElementById('param-language').selectedIndex, 3)
  assert.match(d.getElementById('outcome').textContent, /تساوي/)
  saved.window.close()
  $('own').click()
  $('getAnswers').click()
  assert.equal(await files[1].text(), read('examples/answers/labels.csv'))
})
test('grading a saved prediction CSV runs offline and excludes trial IDs and text from reports', async (t) => {
  const { dom, $, files, run } = mount(t, '#own')
  const csv =
    'id,language,task,model,expected,before,after\nLOCAL_ID,Kiswahili,Test,K,LOCAL_EXPECTED,LOCAL_EXPECTED,<b>LOCAL_PREDICTED</b>\nLOCAL_ID2,Kiswahili,Test,K,Hapana,Ndiyo,Hapana'
  Object.defineProperty($('csvFile'), 'files', {
    value: [{ size: csv.length, text: async () => csv }],
  })
  await $('csvFile').onchange()
  await dom.window.lastWorker.finished
  assert.ok(!$('raw0').value.includes('LOCAL_EXPECTED'))
  await run()
  assert.equal($('auditTab').hidden, false)
  assert.equal($('share').hidden, true)
  assert.equal($('check').hidden, true)
  assert.match($('auditInfo').textContent, /LOCAL_PREDICTED/)
  assert.equal($('auditInfo').querySelector('b'), null)
  $('export').click()
  const content = await files[0].text()
  for (const raw of ['LOCAL_ID', 'LOCAL_EXPECTED', 'LOCAL_PREDICTED'])
    assert.equal(content.includes(raw), false)
  $('own').click()
  $('raw0').value += ' '
  $('raw0').dispatchEvent(new dom.window.Event('input'))
  await run()
  assert.equal($('auditTab').hidden, true)
})
test('the real study opens on cross-language reversals with aligned labels, keyboard navigation and deep links', (t) => {
  const { dom, doc, $ } = mount(t, '#belebele')
  assert.equal($('questions').hidden, false)
  assert.equal($('qRows').rows.length, 78)
  assert.equal($('qID').textContent, 'B001')
  assert.equal($('studyBody').rows.length, 4)
  assert.equal($('studyBody').rows[3].cells[5].textContent, '360')
  assert.equal($('qRows').rows[0].textContent, 'B001++−')
  $('qMode').value = 'english'
  $('qMode').dispatchEvent(new dom.window.Event('change'))
  assert.equal($('qRows').rows.length, 24)
  $('qLang').lastChild.click()
  assert.equal($('qDetail').querySelector('h3').dir, 'rtl')
  assert.equal($('qDetail').querySelector('h3').lang, 'ar')
  assert.equal(dom.window.location.hash, '#belebele/B001/ar')
  assert.equal($('qDetail').querySelectorAll('td.pickedScore').length, 2)
  assert.equal($('qDetail').querySelector('tr.gold td').textContent, '1 ✓')
  $('qList').dispatchEvent(
    new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown' }),
  )
  assert.equal($('qID').textContent, 'B049')
  $('qSearch').value = 'B151'
  $('qSearch').dispatchEvent(new dom.window.Event('input'))
  assert.equal($('qRows').rows.length, 1)
  assert.equal($('qID').textContent, 'B151')
  $('lang').value = 'sv'
  $('lang').dispatchEvent(new dom.window.Event('change'))
  assert.equal($('qID').textContent, 'B151')
  assert.equal($('qDetail').querySelector('h3').lang, 'ar')
  assert.equal($('questionTab').textContent, 'Frågor')
  $('qSearch').value = 'absent_label'
  $('qSearch').dispatchEvent(new dom.window.Event('input'))
  assert.equal($('qNav').hidden, true)
  $('qClear').click()
  assert.equal($('qRows').rows.length, 900)
  doc.querySelector('[data-example="evals"]').click()
  assert.equal($('questionTab').hidden, true)
  assert.equal($('qDetail').textContent, '')
})
test('a shared question opens in its translation and aggregate exports omit the benchmark text', async (t) => {
  const { dom, $, files } = mount(t, '#belebele/B151/ar')
  assert.equal($('qID').textContent, 'B151')
  assert.equal($('qDetail').querySelector('h3').dir, 'rtl')
  const original = $('qDetail').querySelector('h3').textContent
  $('export').click()
  const content = await files[0].text()
  assert.ok(!content.includes(original))
  const replay = new JSDOM(content, { runScripts: 'dangerously' })
  const d = replay.window.document
  assert.equal(d.getElementById('questionTab').hidden, true)
  assert.equal(d.getElementById('audit').hidden, false)
  assert.match(d.getElementById('auditB').textContent, /E5-small/)
  assert.match(d.getElementById('auditTotals').textContent, /360/)
  replay.window.close()
  $('own').click()
  $('miniCsv').click()
  $('e5Csv').click()
  assert.equal(await files[1].text(), read('examples/belebele/mini.csv'))
  assert.equal(await files[2].text(), read('examples/belebele/e5.csv'))
})
test('paired files import in their own slots without exposing IDs, selections or answers in reports', async (t) => {
  const { dom, $, run, files } = mount(t, '#own')
  for (const [side, line] of [
    ['B', 'TWO,sv,secret,secret\nONE,sv,secret,nej'],
    ['A', 'ONE,sv,secret,secret\nTWO,sv,secret,nej'],
  ]) {
    const value = 'id,language,expected,prediction\n' + line
    Object.defineProperty($('input' + side), 'files', {
      value: [
        {
          size: value.length,
          name: 'Private' + side + '.csv',
          text: async () => value,
        },
      ],
    })
    $('input' + side).onchange()
  }
  await $('pairImport').onclick()
  await dom.window.lastWorker.finished
  await run()
  assert.equal($('questionTab').hidden, true)
  assert.equal($('auditBody').rows.length, 1)
  assert.match($('auditInfo').textContent, /secret/)
  $('export').click()
  const content = await files[0].text()
  for (const s of ['PrivateA.csv', 'PrivateB.csv', 'secret', '>ONE<'])
    assert.ok(!content.includes(s))
})
test('a language summary links to the associated audit and then to a single translated question', (t) => {
  const { doc, $ } = mount(t, '#belebele')
  $('studyBody').rows[2].querySelector('button').click()
  assert.equal($('audit').hidden, false)
  assert.match($('auditInfo').textContent, /Arabic/)
  const link = $('auditInfo').querySelector('button')
  assert.equal(link.textContent, 'B001')
  link.click()
  assert.equal($('questions').hidden, false)
  assert.equal($('qID').textContent, 'B001')
  assert.equal($('qDetail').querySelector('h3').lang, 'ar')
  doc.querySelector('[data-panel="graph"]').click()
  assert.equal($('refName').textContent, 'MiniLM')
  assert.equal($('nextName').textContent, 'E5-small')
})
test('the mT0 study keeps the selected question and language across studies', (t) => {
  const { dom, $ } = mount(t, '#qa')
  const s = JSON.parse(read('examples/qa/study.json'))
  assert.equal($('datasets').value, 'qa')
  assert.equal($('qRows').rows.length, s.opposite)
  assert.equal($('studyA').textContent, 'mT0-small')
  assert.equal($('studyB').textContent, 'mT0-base')
  assert.equal(
    $('studyBody').rows[3].cells[5].textContent,
    String(s.overall.losses),
  )
  assert.match($('qDetail').textContent, /Option logits/)
  $('qLang').lastChild.click()
  const id = $('qID').textContent
  const prompt = $('qDetail').querySelector('h3').textContent
  for (const sample of ['belebele', 'qa']) {
    $('datasets').value = sample
    $('datasets').dispatchEvent(new dom.window.Event('change'))
    assert.equal($('qID').textContent, id)
    assert.equal($('qDetail').querySelector('h3').textContent, prompt)
    assert.equal($('qDetail').querySelector('h3').dir, 'rtl')
    assert.equal(dom.window.location.hash, '#' + sample + '/' + id + '/ar')
    assert.equal(
      $('studyA').textContent,
      sample === 'qa' ? 'mT0-small' : 'MiniLM',
    )
  }
})
test('answer position counts are computed from all 900 aligned questions per language', (t) => {
  const { dom, $ } = mount(t, '#qa/B001/en')
  const rows = [...$('positionBody').querySelectorAll('tbody tr')]
  assert.equal(rows.length, 9)
  const counts = (tr) =>
    [...tr.cells].slice(2).map((c) => Number(c.textContent))
  for (const tr of rows)
    assert.equal(
      counts(tr).reduce((a, b) => a + b),
      900,
    )
  assert.deepEqual(counts(rows[0]), counts(rows[6]))
  assert.equal(counts(rows[4])[1], 496)
  $('qMode').value = 'english'
  $('qMode').dispatchEvent(new dom.window.Event('change'))
  assert.equal(
    $('qRows').rows.length,
    JSON.parse(read('examples/qa/study.json')).englishGainOtherLoss,
  )
  assert.equal(counts(rows[4])[1], 496)
})
test('mT0 CSV downloads preserve exact scores and the report omits benchmark questions', async (t) => {
  const { $, files } = mount(t, '#qa/B001/ar')
  const prompt = $('qDetail').querySelector('h3').textContent
  $('export').click()
  const html = await files[0].text()
  assert.ok(!html.includes(prompt))
  assert.match(html, /mT0-base/)
  const replay = new JSDOM(html, { runScripts: 'dangerously' })
  const note = replay.window.document.querySelector('.studySummary').textContent
  assert.match(note, /mT0 scores/)
  assert.match(note, /FLORES-200/)
  replay.window.close()
  $('own').click()
  $('qaA').click()
  $('qaB').click()
  assert.equal(await files[1].text(), read('examples/qa/mt0-small.csv'))
  assert.equal(await files[2].text(), read('examples/qa/mt0-base.csv'))
})
test('the world grid supports every translation, independent checking languages and focus filters', (t) => {
  const { dom, $ } = mount(t, '')
  const change = (id, key) => {
    $(id).value = key
    $(id).dispatchEvent(new dom.window.Event('change'))
  }
  const languages = Object.values(JSON.parse(read('integrations/world.json')))
  const study = JSON.parse(read('examples/world/study.json'))
  assert.equal($('datasets').value, 'world')
  assert.equal($('qLocale').options.length, 16)
  assert.equal($('qRows').rows[0].cells.length, 17)
  assert.equal($('qRows').rows.length, 50)
  assert.ok($('qCount').textContent.startsWith(String(study.opposite)))
  $('qExpand').click()
  assert.equal($('studyBody').rows.length, 17)
  const first = $('qID').textContent
  for (const { language, tag } of languages) {
    change('qLocale', language)
    assert.equal($('qID').textContent, first)
    assert.equal(
      $('qDetail').querySelector('h3').lang,
      tag === 'zh' ? 'zh-Hans' : tag,
    )
    assert.equal(dom.window.location.hash, '#world/' + first + '/' + tag)
  }
  change('qLocale', 'Spanish')
  change('qMode', 'focusedLoss')
  assert.equal(
    $('qCount').textContent,
    study.languages.Spanish.losses + ' / 900',
  )
  change('lang', 'sv')
  assert.equal($('qLocale').value, 'Spanish')
  assert.equal($('qDetail').querySelector('h3').lang, 'es')
  change('qMode', 'all')
  $('qRows').rows[0].querySelector('button').click()
  $('qPgNext').click()
  assert.equal($('qID').textContent, 'B051')
  $('qList').dispatchEvent(
    new dom.window.KeyboardEvent('keydown', { key: 'ArrowUp' }),
  )
  assert.equal($('qID').textContent, 'B050')
  change('qMode', 'duplicates')
  assert.equal($('qRows').rows.length, 2)
  assert.equal($('qID').textContent, 'B402')
  assert.ok($('qDetail').querySelector('.dupNote'))
})
test('order links, rotations and aggregate-only reports preserve the selected language', async (t) => {
  const { dom, $, files } = mount(t, '#order/B006/ja')
  assert.equal($('orderPanel').hidden, false)
  assert.equal($('orderLanguage').value, 'Japanese')
  assert.equal($('orderQuestion').value, 'B006')
  assert.equal($('orderList').querySelectorAll('tbody tr').length, 16)
  const initial = $('orderContent').querySelector(
    '.orderChoices tbody tr:nth-child(2) td:nth-child(3)',
  ).textContent
  $('orderContent').querySelectorAll('.layoutStrip button')[1].click()
  assert.equal(
    $('orderContent').querySelector(
      '.orderChoices tbody tr:first-child td:nth-child(3)',
    ).textContent,
    initial,
  )
  assert.equal($('orderContent').querySelectorAll('.pickedScore').length, 2)
  assert.equal(dom.window.location.hash, '#order/B006/ja')
  $('export').click()
  const content = await files[0].text()
  assert.ok(!content.includes(initial))
  assert.ok(!content.includes('scoreA,scoreB,scoreC,scoreD'))
  const replay = new JSDOM(content, { runScripts: 'dangerously' })
  const d = replay.window.document
  assert.equal(d.getElementById('orderPanel').hidden, false)
  assert.equal(d.getElementById('orderLanguage').value, 'Japanese')
  assert.equal(d.getElementById('orderEvidence').hidden, true)
  assert.equal(d.getElementById('orderFiles').hidden, true)
  replay.window.close()
  $('ordA').click()
  assert.equal(await files[1].text(), read('examples/order/mt0-small.csv'))
  $('orderContent').querySelector('.itemLink').click()
  assert.equal($('qID').textContent, 'B006')
  assert.equal($('qLocale').value, 'Japanese')
})
test('single-file grading uses published keys, exports only counts and leaves the UI language alone', async (t) => {
  const { dom, $, files } = mount(t, '#world/B001/es')
  $('templateCsv').click()
  const template = await files[0].text()
  assert.equal(template.trim().split('\n').length, 901)
  assert.ok(template.includes('B900,es,'))
  const text = 'id,language,prediction\nB001,es,A\nB828,ar,3\nB005,fr,'
  Object.defineProperty($('gradeInput'), 'files', {
    value: [
      { size: text.length, name: 'LocalPrivate.csv', text: async () => text },
    ],
  })
  await $('gradeInput').onchange()
  await dom.window.lastWorker.finished
  assert.equal($('audit').hidden, false)
  assert.equal($('auditBody').rows.length, 2)
  assert.ok($('auditInfo').textContent.includes('2 / 3'))
  assert.match($('auditA').textContent, /E5-small/)
  assert.match($('auditB').textContent, /Your run/)
  assert.equal($('orderTab').hidden, true)
  assert.equal($('share').hidden, true)
  assert.equal($('lang').value, 'en')
  $('export').click()
  const content = await files[1].text()
  assert.ok(!content.includes('LocalPrivate') && !content.includes('B828'))
})

test('pilot, replication, p-values and saved views agree across the desktop', async (t) => {
  const { dom, $, files } = mount(t, '#world/B012/es')
  $('qExpand').click()
  const stats = JSON.parse(read('examples/world/paired.json'))
  const rows = [...$('studyBody').rows]
  assert.equal(rows.length, 17)
  assert.equal(rows.at(-1).cells[7].textContent, '<0.0001')
  assert.equal(
    rows.find((r) => r.cells[0].textContent === 'Spanish').cells[7].textContent,
    stats.slices.find((s) => s.language === 'Spanish').p_holm.toFixed(4),
  )
  $('orderTab').click()
  assert.equal($('orderQuestion').value, 'B012')
  assert.equal($('orderQuestion').options.length, 64)
  const wave = (key) => {
    $('orderWave').value = key
    $('orderWave').dispatchEvent(new dom.window.Event('change'))
  }
  wave('pilot')
  assert.equal($('orderQuestion').options.length, 32)
  const pilot = new Set([...$('orderQuestion').options].map((x) => x.value))
  wave('replication')
  assert.equal($('orderQuestion').options.length, 32)
  assert.ok([...$('orderQuestion').options].every((x) => !pilot.has(x.value)))
  assert.equal(dom.window.location.hash, '#order/B012/es/replication')
  $('export').click()
  const html = await files[0].text()
  assert.ok(!html.includes('"ids":["B006"'))
  const replay = new JSDOM(html, { runScripts: 'dangerously' })
  const d = replay.window.document
  assert.equal(d.getElementById('orderWave').value, 'replication')
  assert.equal(
    d.getElementById('orderSummary').textContent,
    $('orderSummary').textContent,
  )
  replay.window.close()
})

test('links reopen the replication sample without mixing the pilot', (t) => {
  const { $ } = mount(t, '#order/B090/tr/replication')
  assert.equal($('orderWave').value, 'replication')
  assert.equal($('orderQuestion').value, 'B090')
  assert.equal($('orderLanguage').value, 'Turkish')
})
