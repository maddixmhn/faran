import {createUniversity} from '../campus/sim.mjs'
import {createRoom} from '../campus/room.mjs'
import {GROUPS,WORK} from '../campus/university.mjs'
import {createScene} from '../campus/scene.mjs'
import {inspect} from './bridge.mjs'
import {nameOf} from './names.mjs'
import {examples,parse,runCase,compare} from './xray/run.mjs'

const $=s=>document.querySelector(s), article=$('article'), search=$('#search')
export function mount(campus=createUniversity()){
const room=createRoom()
let fa=false,page=0,view,report,selected,scene,limit=60,status
let draft=JSON.stringify(examples.inspect,null,2),runs=[]
const t=(en,ir)=>fa?ir:en
const names=()=>t('Overview|Units|Courses|Groups|Students|Requests|Late|Events|Agents|Tools|X-RAY|Runs|Reviews',
'نمای کلی|واحدها|درس‌ها|گروه‌ها|دانشجویان|درخواست‌ها|دیرکرد|رویدادها|عامل‌ها|ابزارها|X-RAY|اجراها|بازبینی').split('|')
function add(tag,text,action,parent=article){
  const el=document.createElement(tag)
  el.textContent=text
  if(action)el.onclick=action
  parent.append(el)
  return el
}
const line=text=>add('p',text)
const button=(text,action)=>add('button',text,action)
function go(i,item){
  page=i; selected=item; limit=60; search.value=''; render(); window.scrollTo(0,0)
}
function advance(days){
  campus.advance(days*1440)
  view=campus.overview()
  report=inspect(view,campus.events)
  render()
}
const coursesEN=[
  'Programming fundamentals|Data structures|Databases|Operating systems|Computer networks|Software engineering|Performance evaluation|Artificial intelligence',
  'Management principles|Organizational behavior|Marketing|Financial management|Operations research|Project management|Strategic management|Entrepreneurship',
  'Introduction to law|Civil law|Criminal law|Commercial law|Procedure|Public international law|Constitutional law|Legal texts',
  'Microeconomics|Macroeconomics|Accounting principles|Auditing|Statistics|Econometrics|Cost accounting|Public finance',
  'Reading comprehension|Grammar and writing|Translation principles|Linguistics|Teaching methods|Text translation|Test design|English literature',
  'Social work fundamentals|General psychology|Sociology|Individual social work|Group social work|Social pathology|Research methods|Social policy'
].flatMap(row=>row.split('|'))
const deskName=d=>nameOf(d,fa)
const late=e=>e.wait_ms+e.duration_ms>e.allowed_ms
const deskOf=e=>view.agents.find(a=>a.id===e.agent_id)?.desk
function rows(i){
  switch(i){
    case 1:return view.desks.map(d=>{
      return [deskName(d)+' · '+t('Waiting ','در صف ')+d.waiting+' · '+t('Late ','دیرکرد ')+d.late,()=>go(10,{desk:d.desk})]
    })
    case 2:return campus.courses.map((c,index)=>[c.id+' · '+t(coursesEN[index],c.fa)+' · '+t('Students ','دانشجویان ')+c.students])
    case 3:return GROUPS.map(g=>[t(g.en,g.fa)+' · '+g.id+' · '+t('Programs ','رشته‌ها ')+g.programs.length])
    case 4:return campus.people.map(s=>[s.id+' · '+s.program+' · '+s.courses.join(', ')+' · '+t('Late ','دیرکرد ')+s.late])
    case 8:return view.agents.map(a=>[a.id+' · '+t(a.en,a.fa)+' · '+deskName(a.desk)+' · '+t('Done ','انجام‌شده ')+a.done+' · '+t('Failed ','ناموفق ')+a.failed])
    default:return campus.events.filter(e=>i!==6||late(e)).reverse().map(e=>[
      (i===7?e.event_id+' · '+e.occurred_at:e.task_id)+' · '+WORK[e.kind][fa?1:2]+' · '+e.agent_id+' · '+t(e.status,e.status==='failed'?'ناموفق':'انجام‌شده')+' · '+Math.round((e.wait_ms+e.duration_ms)/60000)+' / '+Math.round(e.allowed_ms/60000)+t(' min',' دقیقه')+' → X-RAY',()=>go(10,{desk:deskOf(e),event:e})])
  }
}
function list(){
  const q=search.value.trim().toLowerCase()
  const items=(q?[1,2,3,4,5,7,8]:[page]).flatMap(rows).filter(([text])=>text.toLowerCase().includes(q))
  if(!items.length)line(t('No results','نتیجه‌ای نیست'))
  for(const [text,action] of items.slice(0,limit))action?button(text,action).className='row':line(text)
  if(items.length>limit)button(t('Show more','بیشتر'),()=>{limit+=60;render()})
}
function download(data){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.download='xray.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function findings(){
  const {score,desks,agents,audit}=report
  add('h1',t('Score ','امتیاز ')+score.value+' / 100')
  if(selected){
    const d=view.desks.find(d=>d.desk===selected.desk)
    line((selected.event?.task_id||'')+' · '+deskName(d)+' · '+t('Late ','دیرکرد ')+d.late+' / '+d.ended+' · '+(desks.some(x=>x.desk===d.desk)?t('Bottleneck','گلوگاه'):t('No desk alert','بدون هشدار واحد')))
    button(t('Back to late requests','بازگشت به دیرکردها'),()=>go(6))
  }
  line(t('On time · Correct · Flow · Mood','به‌موقع · درست · گردش کار · رضایت')+' — '+Object.values(score.parts).map(v=>Math.round(v*100)+'%').join(' · '))
  add('h2',t('Bottlenecks','گلوگاه‌ها'))
  desks.forEach(d=>line(deskName(d)+' · '+t('Late ','دیرکرد ')+Math.round(d.share*100)+'% · '+t('Staff needed ','نیروی موردنیاز ')+(d.need??'—')))
  add('h2',t('Staff to review','کارکنان نیازمند بررسی'))
  if(!agents.length)line(t('No alerts','هشداری نیست'))
  agents.forEach(a=>line(a.id+' · '+t(a.en,a.fa)+' · '+(a.how==='slow'?t('Slow','کند'):t('Errors','خطا'))+' × '+a.times.toFixed(2)))
  line(t('Events / repeated tasks','رویدادها / کارهای تکراری')+' '+audit.evidenceCount+' / '+audit.duplicateExecutions)
  button(t('Download report','دریافت گزارش'),()=>download(report))
}
function trials(){
  line(t('Paste synthetic JSON or JSONL. The local agents solve arithmetic only.','دادهٔ ساختگی JSON یا JSONL وارد کنید. عامل‌های محلی فقط حساب می‌کنند.'))
  for(const format of Object.keys(examples))button(format,()=>{draft=JSON.stringify(examples[format],null,2);render()})
  const box=add('textarea','')
  box.dir='ltr';box.value=draft;box.setAttribute('aria-label',t('Cases','آزمون‌ها'));box.oninput=()=>draft=box.value
  for(const agent of ['basic','full'])button(agent==='basic'?t('Run + and −','اجرای جمع و تفریق'):t('Run all operations','اجرای چهار عمل'),async()=>{
    try{
      const {cases}=parse(draft)
      const rows=await Promise.all(cases.map(c=>runCase(c,agent)))
      runs=[...runs.slice(-1),{agent,rows,suite:JSON.stringify(cases)}];render()
    }catch{add('p',t('Unsupported cases','قالب آزمون پشتیبانی نمی‌شود')).role='alert'}
  })
  const last=runs.at(-1)
  if(!last)return
  if(runs.length===2)line(last.suite===runs[0].suite?t('Regressions by case · ','شمارهٔ موارد افت · ')+(compare(last.rows,runs[0]).join(', ')||'—'):t('Different suites','آزمون‌ها متفاوت‌اند'))
  for(const run of runs){
    add('h2',(run.agent==='full'?t('Full','کامل'):t('Basic','ساده'))+' · '+run.rows.filter(r=>r.pass).length+' / '+run.rows.length)
    for(const r of run.rows){
      line(r.input+' → '+(r.output??'—')+' · '+(r.pass?t('Pass','قبول'):t('Fail','رد')))
      for(const value of [true,false])button(value?t('Accept','تأیید'):t('Reject','رد'),()=>{r.human=value;render()}).setAttribute('aria-pressed',String(r.human===value))
    }
  }
  button(t('Export runs','دریافت اجراها'),()=>download(runs))
}
function tools(){
  for(const [url,en,ir] of [['../','Control room','اتاق کنترل'],['../campus/console.html','Campus simulator','شبیه‌ساز'],['../dashboard.html','Workflow','گردش کار'],['../portal.html','Portal','درگاه'],['lab.html','Data lab (Persian)','آزمایشگاه داده'],['capacity.html','Queue model (Persian)','مدل صف']])add('a',t(en,ir)).href=url
  line(t('Run one local server at a time','هر بار یک سرور محلی اجرا کنید'))
  for(const cmd of ['node room.mjs','bash campus/campus.sh','campus/campus.ps1','node campus/server.mjs','http://127.0.0.1:4600/api/university','http://127.0.0.1:4600/api/university/events','http://127.0.0.1:4600/mcp'])line(cmd).dir='ltr'
  add('h2',t('Archived project status','وضعیت بایگانی‌شدهٔ پروژه'))
  if(status)line(status.recordedAt+' · '+t('Run ','اجرا ')+status.run)
  add('a',t('Status JSON','فایل وضعیت')).href='../docs/project-status.json'
}
function render(){
  document.documentElement.lang=t('en','fa');document.documentElement.dir=t('ltr','rtl')
  document.body.classList.toggle('dark',page>=10)
  $('#lang').textContent=t('فارسی','English')
  $('#demo').textContent=t('Demo · Week ','نمونه · هفتهٔ ')+view.week
  search.placeholder=t('Search campus  /','جست‌وجوی دانشگاه  /')
  $('nav').replaceChildren()
  names().forEach((name,i)=>add('button',name,()=>go(i),$('nav')).setAttribute('aria-current',String(page===i)))
  article.replaceChildren()
  const show=page===0&&!search.value.trim()
  $('#picture').hidden=!show
  if(!show){if(scene){scene.stop();$('canvas').replaceWith(document.createElement('canvas'));scene=null}}
  if(search.value.trim())return list()
  if(show){
    const side=$('aside');side.replaceChildren()
    add('h1',t('Campus','دانشگاه'),null,side)
    add('p',view.students+t(' students · ',' دانشجو · ')+view.total.asked+t(' requests',' درخواست'),null,side)
    add('button',view.total.late+t(' late →',' دیرکرد ←'),()=>go(6),side)
    if(!view.over)add('button',t('Advance one day','روز بعد'),()=>advance(1),side)
    if(!scene)scene=createScene($('canvas'),{label:deskName,onPick:desk=>go(10,{desk})})
    scene.update(view)
  }else if(page===9)tools()
  else if(page===10)findings()
  else if(page===11)trials()
  else if(page===12){
    button(t('Review next teaching day','بازبینی روز آموزشی بعد'),()=>{room.review();render()})
    const r=room.state.report
    if(r)line(t('Day / need support / average','روز / نیازمند پشتیبانی / میانگین')+' · '+[r.day,r.support,r.average].join(' / '))
    line(t('Human marks','نظر انسانی')+' · '+runs.flatMap(r=>r.rows).filter(r=>r.human!==undefined).length)
  }else list()
}
$('#lang').onclick=()=>{fa=!fa;render()}
search.oninput=()=>{limit=60;render()}
document.onkeydown=e=>{
  if(e.key==='Escape')go(0)
  if(e.key==='/'&&!e.target.matches('input,textarea')){e.preventDefault();search.focus()}
}
advance(15)
fetch('../docs/project-status.json').then(r=>r.json()).then(data=>{status=data;if(page===9)render()}).catch(()=>{})
}
