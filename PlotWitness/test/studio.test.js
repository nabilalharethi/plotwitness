import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import {
  csv,
  mapTable,
  clean,
  fromCounts,
  example,
  ranks,
  highlights,
  kinds,
  styles,
} from '../research/studio/data.js'
import { figure } from '../research/studio/figure.js'
import {
  design,
  normalize,
  taskTemplate,
  readTasks,
  version,
  publicView,
  planOrder,
  analyze,
} from '../research/studio/protocol.js'
const html = readFileSync(
  new URL('../site/studio.html', import.meta.url),
  'utf8',
)
const data = JSON.parse(
  html.match(
    /<script id="data" type="application\/json">([\s\S]*?)<\/script>/,
  )[1],
)
const plan = normalize(design(data.bank))
test('Studio derives its default figure from recorded counts and labels simulated imports', () => {
  const p = example(data.models['mT0-small'], 'mT0-small')
  assert.equal(p.rows.length, 16)
  assert.deepEqual(p.rows.find((r) => r.name === 'English').v, [17, 16, 20, 19])
  assert.deepEqual(p.rows.find((r) => r.name === 'Arabic').v, [17, 17, 16, 23])
  const sim = fromCounts(data.counts)
  assert.match(figure({ ...sim, source: '' }).svg, /SIMULATED/)
  const broken = structuredClone(data.counts)
  broken.totals.Plain.correct++
  assert.throws(() => fromCounts(broken), /totals/)
  broken.items.A1.Plain = [0, 0]
  assert.throws(() => fromCounts(broken), /both conditions/)
})
test('Import handles Unicode, CRLF, quoted separators, exact headers, repeated groups and blanks', () => {
  const t = csv(
    '\ufeffLabel,X,Y\r\n"A, ""east""",1,-2\r\n北,0,1.5e1\r\n北,2,9\r\n',
  )
  assert.throws(() => mapTable(t, 0, [1, 2], false), /Repeated/)
  assert.deepEqual(mapTable(t, 0, [1, 2], true).rows, [
    { name: 'A, "east"', v: [1, -2] },
    { name: '北', v: [1, 12] },
  ])
  assert.throws(
    () => mapTable(csv('X\tY\tZ\nv\t\t1'), 0, [1, 2]),
    /needs a number/,
  )
  assert.throws(() => mapTable(t, 0, [1, 1]), /different/)
  assert.throws(() => csv('X,X,Y\na,0,1'), /unique/)
  assert.throws(() => csv('X,Y,Z\na,1'), /field count/)
  assert.throws(() => csv('X,Y,Z\n"open,2,3'), /Unclosed/)
  assert.throws(
    () =>
      mapTable(
        csv(
          'X,Y,Z\n' +
            Array.from({ length: 41 }, (_, i) => 'n' + i + ',1,2').join('\n'),
        ),
        0,
        [1, 2],
      ),
    /40/,
  )
})
test('Rank is shared for ties. Layout order breaks ties by label. The input stays in source order.', () => {
  const p = mapTable(csv('id,before,after\nZ,4,0\nB,4,-2\nC,3,2'), 0, [1, 2])
  const m = ranks(p.rows, 0)
  assert.deepEqual(
    [...m.values()].map((row) => row.rank),
    [1, 1, 3],
  )
  assert.equal(m.get('B').index, 0)
  assert.equal(ranks(p.rows, 0, true).get('C').rank, 1)
  assert.equal(p.rows[0].name, 'Z')
  assert.throws(() => clean({ ...p, style: 'anything' }))
  assert.throws(() => clean({ ...p, rows: [{ name: 'X', v: [null, 1] }] }))
})
test('Every theme and chart produces valid, escaped SVG with finite geometry on flat and signed data', () => {
  const bad = '</script><script>window.injected=true</script>'
  for (const sample of ['0,0\nB,0,0', '-200,1.2e8\nC,1,2']) {
    const p = mapTable(csv('City,Dawn,Dusk\nA & B,' + sample), 0, [1, 2])
    for (const kind of kinds)
      for (const style of styles) {
        const { svg } = figure(
          clean({ ...p, kind, style, title: bad, focus: 'A & B' }),
        )
        assert.doesNotMatch(svg, /NaN|Infinity|undefined/)
        const dom = new JSDOM(svg, { contentType: 'image/svg+xml' })
        const doc = dom.window.document
        assert.equal(doc.querySelector('title').textContent, bad)
        assert.equal(doc.querySelector('script'), null)
        assert.ok(doc.querySelectorAll('g[data-row]').length >= 2)
        dom.window.close()
      }
  }
})
test('Design templates round-trip and participant views omit scoring fields and private labels', async () => {
  const d = structuredClone(plan)
  d.tasks[1].first = 'Hej,\n"Växjö"'
  assert.deepEqual(readTasks(taskTemplate(d), plan), d)
  const revision = await version(d)
  assert.notEqual(await version(plan), revision)
  const pub = publicView(d, revision)
  assert.equal('arms' in pub, false)
  assert.ok(pub.tasks.every((t) => !('correct' in t)))
  assert.throws(
    () => normalize({ ...plan, tasks: plan.tasks.slice(1) }),
    /4–24/,
  )
  assert.throws(
    () => normalize({ ...plan, arms: [plan.arms[0], plan.arms[0]] }),
    /different/,
  )
})
test('Every task appears in both conditions in both block positions across four groups', () => {
  for (let n = 4; n <= 24; n += 2) {
    const seen = Array.from({ length: n }, () => new Set())
    for (let group = 1; group <= 4; group++) {
      const order = planOrder(n, group)
      assert.equal(new Set(order.map((t) => t.task)).size, n)
      assert.equal(order.filter((t) => t.arm === 0).length, n / 2)
      order.forEach(({ task, arm }, i) =>
        seen[task].add(arm * 2 + Number(i >= n / 2)),
      )
    }
    assert.ok(seen.every((s) => s.size === 4))
  }
})
test('Trial denominators and group counts survive aggregation. Reject repeats, revised designs and invalid orders.', async () => {
  const revision = await version(plan)
  const sessions = [1, 2, 3, 4].map((group) => ({
    format: 'plotwitness/response-1',
    revision,
    id: String(group).repeat(32),
    group,
    trials: planOrder(plan.tasks.length, group).map(({ task, arm }) => {
      const correct = plan.tasks[task].correct
      return {
        task,
        arm,
        decision:
          arm === 0 ? correct : correct === 'Accept' ? 'Reject' : 'Accept',
        confidence: arm ? 'High' : 'Low',
        ms: 123,
        interrupted: task === 0,
      }
    }),
  }))
  const fig = analyze(plan, revision, sessions)
  assert.deepEqual(
    fig.rows.map((r) => r.v),
    [
      [100, 0],
      [0, 100],
      [0, 100],
      [12.5, 12.5],
    ],
  )
  assert.match(fig.info, /Groups 1\/1\/1\/1/)
  assert.ok(!JSON.stringify(fig).includes(sessions[0].id))
  assert.throws(
    () => analyze(plan, revision, [...sessions, sessions[0]]),
    /Duplicate/,
  )
  assert.throws(() => analyze(plan, 'other', sessions), /different design/)
  sessions[0].trials.reverse()
  assert.throws(() => analyze(plan, revision, sessions), /order/)
  sessions[0].trials.pop()
  assert.throws(() => analyze(plan, revision, sessions), /incomplete/)
})

test('Highlights identify ties and the range includes intermediate columns', () => {
  const p = mapTable(
    csv('group,jan,feb,mar\nOne,1,1,2\nTwo,3,3,4\nThree,1,8,1'),
    0,
    [1, 2, 3],
  )
  assert.deepEqual(highlights(p.rows), [
    { label: 'Largest increase', row: 'One', count: 2 },
    { label: 'Widest range', row: 'Three', count: 1 },
  ])
  assert.match(
    figure({ ...p, kind: 'rank', focus: 'One' }).svg,
    /joint rank 2 in jan to rank 2 in mar/,
  )
  assert.deepEqual(highlights([{ name: 'No change', v: [3, 3] }]), [])
})
