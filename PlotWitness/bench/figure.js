// Produce an accurate, dependency-free README figure from the saved model demo.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const input = JSON.parse(
  readFileSync(new URL('../reports/evals/result.json', import.meta.url)),
)
const example = input.records[input.first]
const ink = '#1c213a',
  quiet = '#59617a',
  plum = '#6253cd',
  teal = '#087d74',
  melon = '#b73e1a'
const parts = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="584" viewBox="0 0 1200 584" role="img"><title>PlotWitness model comparison</title><desc>Both versions agree in the opening view. For Swedish support tasks Reed changes from 90 to 60 percent. Cedar stays at 80 percent.</desc>',
]
function box(x, y, w, h, fill, round = 0) {
  parts.push(
    '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      round +
      '" fill="' +
      fill +
      '"/>',
  )
}
function text(x, y, t, size, fill = ink, weight = 400, anchor = 'start') {
  parts.push(
    '<text x="' +
      x +
      '" y="' +
      y +
      '" font-family="Inter, Arial, sans-serif" font-size="' +
      size +
      '" fill="' +
      fill +
      '" font-weight="' +
      weight +
      '" text-anchor="' +
      anchor +
      '">' +
      t +
      '</text>',
  )
}
function rates(lines) {
  return lines.map((t) => Number(/Pass rate: (\d+)%/.exec(t)[1]))
}
assert.deepEqual(example.values, { language: 'Swedish', task: 'Support' })
assert.deepEqual(rates(example.left), [80, 90])
assert.deepEqual(rates(example.right), [80, 60])
assert.deepEqual(rates(input.records[0].left), [80, 75])
assert.deepEqual(input.records[0].left, input.records[0].right)
box(0, 0, 1200, 584, '#f1f1f6', 24)
box(0, 0, 1200, 149, ink, 23)
box(0, 115, 1200, 34, ink)
box(42, 34, 6, 16, 'white', 1)
box(53, 26, 6, 24, 'white', 1)
box(64, 40, 6, 10, 'white', 1)
box(64, 24, 9, 9, '#fe9266', 4.5)
text(86, 48, 'PlotWitness', 25, '#ffffff', 700)
text(
  1156,
  47,
  'MODEL PASS RATES    /    SYNTHETIC EXAMPLE',
  16,
  '#c6c7f5',
  600,
  'end',
)
text(42, 111, 'Two filters flip the winner.', 46, 'white', 700)
text(
  1156,
  105,
  input.different + ' of ' + input.checked + ' views differ',
  23,
  '#ffd3c2',
  600,
  'end',
)
for (const [i, state, title] of [
  [0, input.records[0], 'All languages  /  All tasks'],
  [1, example, 'Swedish  /  Support'],
]) {
  const x = 28 + 580 * i
  box(x, 175, 564, 325, 'white', 18)
  text(x + 24, 218, title, 25, ink, 700)
  box(x + 430, 192, 109, 35, i ? '#ffede6' : '#e0f6f1', 9)
  text(
    x + 484,
    216,
    i ? 'Different' : 'Agree',
    18,
    i ? melon : teal,
    700,
    'middle',
  )
  text(x + 204, 266, 'Cedar', 19, plum, 700, 'middle')
  text(x + 426, 266, 'Reed', 19, teal, 700, 'middle')
  for (const [k, lines, name] of [
    [0, state.left, 'Reference'],
    [1, state.right, 'Candidate'],
  ]) {
    const scores = rates(lines)
    const y = 303 + k * 74
    text(x + 21, y + 12, name, 17, quiet, 600)
    for (const [p, score] of scores.entries()) {
      const start = x + 122 + p * 221
      box(start, y - 6, 145, 22, '#eeeff5', 5)
      box(start, y - 6, (145 * score) / 100, 22, p ? teal : plum, 5)
      text(start + 156, y + 12, score + '%', 19, ink, 700)
    }
  }
  box(x + 24, 424, 516, 1, '#e1e2ea')
  text(
    x + 24,
    467,
    i ? 'The lead shifts from Reed to Cedar.' : 'Cedar leads in both versions.',
    20,
    i ? melon : teal,
    600,
  )
}
text(43, 552, 'Replay data', 19, quiet, 500)
text(
  181,
  552,
  input.originalRows.toLocaleString('en-US') +
    ' rows → ' +
    input.reduction.rows.length +
    ' rows',
  20,
  ink,
  700,
)
text(
  1155,
  552,
  input.checked + ' views agree after restoring the final score field.',
  18,
  quiet,
  500,
  'end',
)
parts.push('</svg>')
writeFileSync(
  new URL('../docs/example.svg', import.meta.url),
  parts.join('\n') + '\n',
)
