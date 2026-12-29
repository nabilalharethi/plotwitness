import { test } from 'node:test'
import assert from 'node:assert/strict'
import { importScores } from '../src/scores.js'
import { compare } from '../src/engine.js'
import { readFileSync } from 'node:fs'

const header = 'language,task,model,final,draft\n'
const pair = (l) => l + ',Search,A,1,1\n' + l + ',Search,B,0,1\n'
test('CSV reads quotes, BOM and Unicode while enforcing full coverage and binary scores', () => {
  const source = importScores('\uFEFF' + header + pair('"中國, HK"'))
  const specs = source.map((t) => JSON.parse(t))
  assert.deepEqual(specs[0].params[0].bind.options, ['All', '中國, HK'])
  assert.deepEqual(specs[0].datasets, specs[1].datasets)
  assert.throws(() => importScores(header + pair('All')), /Reserve All/)
  assert.throws(
    () => importScores(header + pair('z') + 'y,Search,A,0,1'),
    /Missing scores/,
  )
  assert.throws(
    () => importScores(header + pair('z') + 'z,Search,C,0,1'),
    /exactly two/,
  )
  assert.throws(
    () => importScores(header + pair('z') + 'z,Search,A,0.2,1'),
    /0 or 1/,
  )
  assert.throws(
    () =>
      importScores(
        header + Array.from({ length: 64 }, (_, i) => pair('L' + i)).join(''),
      ),
    /130 views/,
  )
  assert.throws(() => importScores(''), /header/)
})
test('a round trip of the demo CSV checks all combinations using full precision', async () => {
  const src = readFileSync(
    new URL('../examples/evals/scores.csv', import.meta.url),
    'utf8',
  )
  const r = await compare(...importScores(src).map((s) => JSON.parse(s)), {
    strict: true,
    shrink: false,
  })
  assert.equal(r.checked, 99)
  assert.equal(r.different, 48)
  assert.equal(r.complete, true)
  assert.equal(r.diagnosis.trials[0].remaining, 0)
})

import { readEvaluation } from '../src/scores.js'
const answerHead = 'id,language,task,model,expected,before,after\n'
test('answer grading respects NFC, diacritics, spaces, case and empty predictions', () => {
  const evaluation = readEvaluation(
    answerHead +
      '1,Français,Label,K,café, cafe\u0301 ,cafe\n' +
      '2,Français,Label,K,Bon,bon,Bon\n' +
      '3,Français,Label,K,"a,b","a,b",\n' +
      '4,Français,Label,K,"a  b","a b","a  b"\n' +
      '5,Français,Label,K,oui,oui,oui',
  )
  const { audit, details, sources } = evaluation
  assert.equal(audit.losses, 2)
  assert.equal(audit.gains, 2)
  assert.equal(audit.balancedGroups, 1)
  assert.equal(audit.groups[0].passesA, 3)
  assert.equal(audit.groups[0].passesB, 3)
  assert.equal(audit.groups[0].deltaPP, 0)
  assert.equal(details.length, 4)
  assert.equal(details[0].before, ' cafe\u0301 ')
  assert.equal(details[2].after, '')
  assert.ok(!JSON.stringify({ audit, sources }).includes('café'))
  assert.deepEqual(
    JSON.parse(sources[0]).datasets.sample.map((x) => [x.final, x.draft]),
    [
      [1, 0],
      [0, 1],
      [1, 0],
      [0, 1],
      [1, 1],
    ],
  )
})
test('paired CSV rejects missing labels, duplicate IDs and missing coverage', () => {
  const row = 'ref1,فارسی,سلام,M,آ,آ,پ\n'
  assert.throws(() => readEvaluation(answerHead + row + row), /unique/)
  assert.throws(
    () => readEvaluation(answerHead + 'a,X,q,m, ,b,c'),
    /expected answer/,
  )
  assert.throws(
    () =>
      readEvaluation(
        answerHead + row + 'ref2,فارسی,سلام,N,آ,آ,پ\nref3,ไทย,سلام,N,ก,ก,ก',
      ),
    /Missing scores/,
  )
  const simple = readEvaluation(
    'language,task,model,expected,before,after\nالعربية,تصنيف,ن,نعم,نعم,لا',
  )
  assert.equal(simple.audit.losses, 1)
  assert.equal(simple.details[0].id, '2')
})
test('an unchanged rate across every chart still contains eight reversible losses', async () => {
  const csv = readFileSync(
    new URL('../examples/answers/labels.csv', import.meta.url),
    'utf8',
  )
  const { audit, sources, details } = readEvaluation(csv)
  const result = await compare(...sources.map((s) => JSON.parse(s)), {
    strict: true,
    shrink: false,
  })
  assert.equal(result.status, 'match')
  assert.equal(result.checked, 66)
  assert.equal(audit.tests, 128)
  assert.equal(audit.groups.length, 32)
  for (const group of audit.groups) {
    assert.equal(group.n, 4)
    assert.equal(group.passesA, 3)
    assert.equal(group.passesB, 3)
  }
  assert.equal(audit.losses, 8)
  assert.equal(audit.gains, 8)
  assert.equal(audit.balancedGroups, 8)
  assert.equal(details.length, 16)
})
