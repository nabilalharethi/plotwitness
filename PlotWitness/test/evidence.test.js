import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const text = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8')
function open(t) {
  const d = new JSDOM(text('site/evidence.html'),{runScripts:'dangerously',url:'https://demo.invalid/'})
  t.after(()=>d.window.close())
  return d.window
}
test('evidence matrix agrees case for case with the Python scores', t=>{
  const w=open(t), ref=JSON.parse(text('examples/facts/audit.json'))
  const outcomes=JSON.parse(w.eval('JSON.stringify(rows.map(v=>({id:v.id,language:v.lang,before:v.a,after:v.b})))'))
  assert.deepEqual(outcomes,ref.outcomes)
  assert.equal(w.document.querySelectorAll('.pair').length,64)
  for(const [name,n] of Object.entries({citation:11,gain:1,unanswerable:16,loss:0,mismatch:36})){
    const f=w.document.getElementById('filter');f.value=name;f.onchange()
    assert.equal(w.document.querySelectorAll('.pair').length,n)
  }
})
test('reviewing a source preserves computed outcomes and isolates decisions',t=>{
  const w=open(t)
  w.document.querySelectorAll('.choice')[1].click()
  assert.equal(w.eval('reviews.get(chosen.key)'),'Follow up')
  assert.equal(w.eval('chosen.b'),'citation')
  assert.throws(()=>w.eval('load(sample)'),/Export/)
  assert.throws(()=>w.eval('validate([...sample,...sample])'),/Duplicate/)
})
test('untrusted case strings render only as text', t=>{
  const w=open(t)
  w.eval(`sample[0].question='<img src=x onerror=alert(0)>';load(sample)`)
  assert.equal(w.document.querySelector('.question').textContent,'<img src=x onerror=alert(0)>')
  assert.equal(w.document.querySelectorAll('img').length,0)
})
test('balanced study orders give four cases per condition and two misleading suggestions each',t=>{
  const w=open(t)
  w.document.getElementById('study').click()
  for(let n=0;n<4;n++){
    w.document.getElementById('group').value=String(n)
    w.document.getElementById('consent').click()
    w.document.querySelector('#trial .primary').click()
    const plan=JSON.parse(w.eval('JSON.stringify(plan)'))
    assert.equal(plan.length,8)
    assert.equal(new Set(plan.map(r=>r.item[0])).size,8)
    assert.equal(plan[0].mode,n%2?'Linked':'Plain')
    for(let mode of ['Plain','Linked']){
      const block=plan.filter(r=>r.mode===mode)
      assert.equal(block.length,4)
      assert.equal(block.filter(r=>(r.item[6]==='Accept')!==r.item[7]).length,2)
    }
    w.document.querySelector('#trial button').click()
  }
})
