import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {verify} from '../scripts/sync-xray.mjs'
import {createUniversity} from '../campus/sim.mjs'
import {inspect} from '../desk/bridge.mjs'

test('X-RAY file set and bytes match the pinned snapshot',verify)

test('answer sheet stays outside reports, files, page and browser storage',async()=>{
  const marker=crypto.randomUUID()
  const u=createUniversity()
  u.advance(7200)
  const sheet=u.planted()
  assert.ok(sheet.length)
  sheet[0].id=marker
  u.planted=()=>sheet
  const view=u.overview()
  view.planted=u.planted()
  view.desks[0].private=marker
  u.events[0].private=marker
  const report=inspect(view,u.events)
  assert.ok(report.desks.length)
  assert.equal(report.audit.evidenceCount,u.events.length)
  assert.ok(!JSON.stringify(report).includes(marker))
  const dir=new URL('../desk/',import.meta.url)
  for(const f of readdirSync(dir,{recursive:true,withFileTypes:true})){
    if(f.isDirectory())continue
    const source=readFileSync(f.parentPath+'/'+f.name,'utf8')
    assert.ok(!source.includes(marker))
    if(['desk.mjs','bridge.mjs'].includes(f.name))
      assert.doesNotMatch(source,/\.planted\b|localStorage|sessionStorage|indexedDB/)
  }
})

class Element {
  children=[]
  value=''
  classList={toggle(){}}
  append(el){this.children.push(el)}
  replaceChildren(){this.children=[]}
  replaceWith(el){elements.canvas=el}
  setAttribute(k,v){this[k]=v}
  addEventListener(){}
  getContext(){return {setTransform(){}}}
  getBoundingClientRect(){return {width:700,height:500}}
  get text(){return [this.textContent,...this.children.map(c=>c.text)].join(' ')}
}
const elements={}
test('desk navigation, bilingual search, request evidence, case import, marks, comparison and reviews',async()=>{
  Object.assign(globalThis,{
    document:{querySelector:s=>elements[s]??=new Element(),createElement:()=>new Element(),body:new Element(),documentElement:{}},
    window:{scrollTo(){}},devicePixelRatio:1,matchMedia:()=>({matches:false}),
    ResizeObserver:class{observe(){}},requestAnimationFrame:()=>1,cancelAnimationFrame(){},
    fetch:async()=>({json:async()=>({run:'demo'})})
  })
  const {mount}=await import('../desk/desk.mjs')
  const campus=createUniversity(), marker=crypto.randomUUID()
  const answers=campus.planted()
  answers[0].id=marker
  let reads=0
  campus.planted=()=>{reads++;return answers}
  const writes=[]
  globalThis.localStorage=globalThis.sessionStorage={setItem:(k,v)=>writes.push([k,v])}
  mount(campus)
  const {nav,article,aside,'#search':search,'#lang':lang}=elements
  const click=(parent,label)=>parent.children.find(c=>c.textContent===label).onclick()
  click(aside,'Pause')
  click(aside,'Resume')
  assert.equal(nav.children.filter(c=>!c.hidden).length,4)
  click(nav,'Activity ⌄')
  assert.equal(nav.children.find(c=>c.textContent==='Late').hidden,false)
  click(aside,'Advance one day')
  click(nav,'Late')
  assert.ok(article.children.length)
  const id=article.children[0].textContent.split(' · ')[0]
  article.children[0].onclick()
  assert.ok(article.text.includes(id))
  assert.match(article.text,/Score/)
  assert.match(article.text,/Wait . service/)
  assert.match(article.text,/Late share|Load|No desk alert/)
  assert.equal(aside.children.filter(c=>c.style?.includes('--part:')).length,4)
  click(article,'Back to late requests')
  assert.equal(article.children[0].textContent,id)
  const controls=elements['#filters']
  const field=controls.children.find(c=>c.oninput)
  field.value=id;field.oninput()
  assert.ok(article.children.every(c=>c.text.includes(id)))
  field.value='';field.oninput()
  click(controls,'Minutes ↕')
  const minutes=()=>article.children.map(c=>parseInt(c.children.at(-1)?.text)).filter(Number.isFinite)
  assert.ok(minutes().length>1)
  assert.deepEqual(minutes(),minutes().sort((a,b)=>b-a))
  click(controls,'Minutes ↓')
  assert.deepEqual(minutes(),minutes().sort((a,b)=>a-b))
  lang.onclick()
  assert.match(elements['#demo'].text,/[۰-۹]/)
  assert.equal(document.documentElement.dir,'rtl')
  click(nav,'گروه‌ها')
  assert.match(article.text,/مهندسی/)
  search.value='student-0001';search.oninput()
  assert.match(article.text,/student-0001/)
  lang.onclick()
  for(const label of ['Units','Courses','Students','Events','Agents','Tools','Requests']){
    click(nav,label);assert.ok(article.children.length)
  }
  click(nav,'Runs')
  assert.equal(article.children.find(e=>e.oninput).hidden,true)
  click(article,'Own cases')
  assert.equal(article.children.find(e=>e.oninput).hidden,false)
  click(article,'promptfoo')
  await click(article,'Run all operations')
  await click(article,'Run + and −')
  assert.match(article.text,/Regressions by case · 2/)
  click(article,'Accept')
  assert.match(article.text,/Accepted/)
  assert.ok(article.children.some(c=>c.className==='track'&&c.children.length))
  click(nav,'Reviews')
  assert.match(article.text,/Human marks · 1/)
  click(article,'Review next teaching day')
  assert.match(article.text,/average/)
  click(nav,'Runs')
  click(article,'inspect')
  await click(article,'Run all operations')
  assert.match(article.text,/4 \/ 4/)
  const box=article.children.find(e=>e.oninput)
  box.value='bad';box.oninput()
  await click(article,'Run all operations')
  assert.match(article.text,/Unsupported cases/)
  assert.equal(reads,0)
  assert.ok(!JSON.stringify(writes).includes(marker))
  for(const el of Object.values(elements))assert.ok(!el.text.includes(marker))
})

test('desks are shown by name in both languages',async()=>{
  const {nameOf}=await import('../desk/names.mjs')
  assert.equal(nameOf('finance-office',false),'Administration and finance')
  assert.equal(nameOf({desk:'teacher:law'},false),'Lecturers, Law')
  assert.match(nameOf('teacher:law',true),/^استادان حقوق$/)
})

test('waiting is told in hours and minutes',async()=>{
  const {timeOf}=await import('../desk/names.mjs')
  assert.equal(timeOf(57554049,false),'15 h 59 min')
  assert.equal(timeOf(28800000,false),'8 h')
  assert.equal(timeOf(0,true),'0 دقیقه')
})
