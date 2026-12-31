import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { onlineStudio } from '../scripts/online-studio.js'
import { plannerPayload, checkedPlan } from '../research/studio/local.js'

test('Only the hosted copy allows a same-origin planner', () => {
  const page = readFileSync('site/studio.html', 'utf8')
  const online = onlineStudio(page)
  assert.match(page, /connect-src 'none'/)
  assert.doesNotMatch(page, /data-planner="deepseek"/)
  assert.match(online, /data-planner="deepseek"/)
  assert.equal(online.split("connect-src 'self'").length, 2)
  assert.match(online, /connect-src 'none'/) // Embedded share keeps its own policy.
  assert.doesNotMatch(online, /ORCAROUTER_API_KEY|api\.orcarouter\.ai/)
  assert.throws(() => onlineStudio(online))
})

test('A proposal discloses only labels, question and previous operation', () => {
  const input = {
    question:'Vilket språk ökade mest?', rows:['Swedish','French'],
    columns:['Layout 2','Layout 4'], previous:'gain',
  }
  const payload = plannerPayload({...input, model:'ignore', cells:[93], history:['private'], title:'private'})
  assert.deepEqual(payload,{...input,task:'plotwitness'})
  const project = {columns:input.columns,rows:input.rows.map(name=>({name}))}
  const answer = {op:'gain',columns:input.columns,rows:[]}
  assert.deepEqual(checkedPlan(project,answer),{op:'gain',rows:[],cols:[0,1]})
  assert.throws(()=>checkedPlan(project,{...answer,answer:93}))
})
