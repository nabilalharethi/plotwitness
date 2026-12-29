import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM, VirtualConsole } from 'jsdom'
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { compare, html } from '../src/index.js'
const root = fileURLToPath(new URL('../', import.meta.url))
const pair = ['reference', 'candidate'].map((t) =>
  join(root, 'examples', 'evals', t + '.vl.json'),
)
const specs = pair.map((p) => JSON.parse(readFileSync(p, 'utf8')))
function page(markup, t) {
  const errors = []
  const vc = new VirtualConsole()
  vc.on('jsdomError', (e) => errors.push(e.message))
  const dom = new JSDOM(markup, {
    runScripts: 'dangerously',
    virtualConsole: vc,
  })
  t.after(() => {
    dom.window.close()
    assert.deepEqual(errors, [])
  })
  return dom.window.document
}
test('report clicks, matrix, SVG, dropdowns and state descriptions', async (t) => {
  const r = await compare(...specs, { visuals: true, shrink: false })
  const doc = page(html(r, { demo: 'evals' }), t)
  const at = (id) => doc.getElementById(id)
  assert.match(at('insight').textContent, /90% to 60%/)
  assert.equal(doc.querySelectorAll('#matrix button').length, 99)
  assert.match(at('left').src, /^data:image\/svg\+xml;base64,/)
  const svg = Buffer.from(at('left').src.split(',')[1], 'base64').toString()
  assert.match(svg, /Reed; Pass rate: 90%/)
  assert.equal(doc.querySelectorAll('script[src]').length, 0)
  at('opening').click()
  assert.match(at('state').textContent, /Agree/)
  // Vega's incremental mean can vary by ~1e-13 px when row order changes.
  // Compare the entire SVG, rounding only path coordinates to 10 decimals.
  function visual(id) {
    const src = Buffer.from(at(id).src.split(',')[1], 'base64').toString()
    return src.replace(/ d="[^"]+"/g, (path) =>
      path.replace(/-?\d+\.\d+/g, (number) =>
        String(+Number(number).toFixed(10)),
      ),
    )
  }
  assert.equal(visual('left'), visual('right'))
  at('param-language').selectedIndex = 1
  at('param-language').dispatchEvent(new doc.defaultView.Event('change'))
  assert.equal(at('active').textContent, 'Swedish / All')
  doc.querySelectorAll('#matrix button')[5].click()
  assert.equal(at('active').textContent, 'Swedish / Search')
  at('first').click()
  assert.equal(at('visit').selectedIndex, 35)
  assert.match(at('diagnosis').textContent, /datum.final/)
})
test('unvisited states clear both images', async (t) => {
  const r = await compare(...specs, {
    visuals: true,
    shrink: false,
    maxStates: 2,
  })
  const doc = page(html(r), t)
  const menu = doc.getElementById('param-task')
  menu.selectedIndex = 1
  menu.dispatchEvent(new doc.defaultView.Event('change'))
  assert.equal(doc.getElementById('state').textContent, 'Untested')
  assert.equal(doc.querySelectorAll('img[src]').length, 0)
})
test('user data and filenames stay text in the HTML', async (t) => {
  const title = '</script><em id="oops">surprise</em>'
  const spec = {
    mark: 'point',
    data: { values: [{ x: title }] },
    encoding: { x: { field: 'x', type: 'nominal' } },
  }
  const r = await compare(spec, spec, { visuals: true })
  const out = html(r, { names: [title, title] })
  assert.ok(!out.includes(title))
  const doc = page(out, t)
  assert.equal(doc.getElementById('refName').textContent, title)
  assert.equal(doc.querySelector('#oops'), null)
})
test('CLI return codes, JSON output, replays and refusal to overwrite', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'plotwitness-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const call = (...args) =>
    spawnSync(
      process.execPath,
      [join(root, 'bin', 'plotwitness.js'), ...args],
      { cwd: dir, encoding: 'utf8' },
    )
  const run = call(...pair, '--json', '--max-probes', '20', '--out', 'test')
  assert.equal(run.status, 1, run.stderr)
  assert.equal(JSON.parse(run.stdout).different, 48)
  for (const name of [
    'report.html',
    'result.json',
    'witness.json',
    'reference.min.vl.json',
    'candidate.min.vl.json',
  ])
    assert.ok(existsSync(join(dir, 'test', name)))
  assert.equal(
    call(
      'test/reference.min.vl.json',
      'test/candidate.min.vl.json',
      '--no-reduce',
    ).status,
    1,
  )
  assert.equal(call(pair[0], pair[0], '--out', 'test').status, 2)
  assert.equal(call(pair[0], pair[0]).status, 0)
  assert.equal(call(...pair, '--max-states', '1').status, 2)
  assert.equal(call('demo', 'penguins', '--no-reduce').status, 0)
  assert.equal(call(...pair, '--max-statse', '10').status, 2)
})

test('CLI reports pass-to-fail changes independently of chart differences, including in an automated gate', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'pw-audit-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const call = (...args) =>
    spawnSync(
      process.execPath,
      [join(root, 'bin', 'plotwitness.js'), ...args],
      { cwd: dir, encoding: 'utf8' },
    )
  const answers = join(root, 'examples', 'answers', 'labels.csv')
  const result = call(
    'scores',
    answers,
    '--fail-on-loss',
    '--json',
    '--out',
    'local',
  )
  assert.equal(result.status, 1, result.stderr)
  const r = JSON.parse(result.stdout)
  assert.equal(r.status, 'match')
  assert.equal(r.gate.failed, true)
  assert.equal(r.audit.losses, 8)
  assert.equal(call('scores', answers).status, 0)
  for (const f of ['audit.json', 'report.html', 'result.json']) {
    const text = readFileSync(join(dir, 'local', f), 'utf8')
    assert.ok(!text.includes('Swe-1'))
  }
  assert.equal(call('demo', 'answers', '--out', 'example').status, 0)
  assert.equal(call('scores', answers, '--max-states', '1').status, 2)
  assert.equal(call('demo', '--fail-on-loss').status, 2)
})
test('a gain alone passes the no-loss gate while ordinary comparison reports a chart change', async (t) => {
  const { writeFileSync } = await import('node:fs')
  const dir = mkdtempSync(join(tmpdir(), 'pw-gain-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const cli = join(root, 'bin', 'plotwitness.js')
  const run = (...opts) =>
    spawnSync(
      process.execPath,
      [cli, 'scores', 'gain.csv', '--json', ...opts],
      { cwd: dir, encoding: 'utf8' },
    )
  writeFileSync(
    join(dir, 'gain.csv'),
    'language,task,model,expected,before,after\nDeutsch,QA,One,Ja,Nein,Ja\n',
  )
  const graded = run('--fail-on-loss')
  assert.equal(graded.status, 0, graded.stderr)
  const data = JSON.parse(graded.stdout)
  assert.equal(data.audit.gains, 1)
  assert.equal(data.status, 'different')
  assert.equal(data.gate.failed, false)
  assert.equal(run().status, 1)
})
