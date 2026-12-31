import {administration} from '../campus/administration.mjs'
import {createUniversity} from '../campus/sim.mjs'
import {createRoom} from '../campus/room.mjs'
import {GROUPS,WORK} from '../campus/university.mjs'
import {campusMap} from './map.mjs'
import {RULES} from './xray/room/evaluate.mjs'
import {inspect} from './bridge.mjs'
import {nameOf,timeOf} from './names.mjs'
import {records,connect,load} from './records.mjs'
import {examples,parse,runCase,compare} from './xray/run.mjs'

const $=s=>document.querySelector(s), article=$('article'), search=$('#search')
export function mount(campus=createUniversity()){
const room=createRoom()
let scope='all'
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,group=-1,menu=false,own=false,sort=0,filter='',back
let fa=globalThis.location?.search==='?fa',page=0,view,report,selected,scene,limit=60,status,old={}
let draft=JSON.stringify(examples.inspect,null,2),runs=[]
const t=(en,ir)=>fa?ir:en
const digits=value=>fa?String(value).replace(/\d/g,n=>'۰۱۲۳۴۵۶۷۸۹'[n]):String(value)
const names=()=>t('Overview|Units|Courses|Groups|Students|Requests|Late|Events|Agents|Tools|X-RAY|Runs|Reviews|Administration|Measurements|Connect',
'نمای کلی|واحدها|درس‌ها|گروه‌ها|دانشجویان|درخواست‌ها|دیرکرد|رویدادها|عامل‌ها|ابزارها|X-RAY|اجراها|بازبینی|ساختار اداری|اندازه‌گیری‌ها|اتصال').split('|')
function add(tag,text,action,parent=article){
  const el=document.createElement(tag)
  el.textContent=fa?String(text).replace(/(?:[a-zA-Z]+[a-zA-Z0-9:-]*|\d+)/g,m=>/^\d/.test(m)?digits(m):m):text
  if(action)el.onclick=action
  parent.append(el)
  return el
}
const line=text=>add('p',text)
const button=(text,action)=>add('button',text,action)
function go(i,item,quiet){
  if(!quiet&&i!==page)globalThis.history?.pushState?.({page:i,back:true},'')
  group=-1;menu=false;sort=0;filter=''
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
      return [deskName(d)+' · '+t('Waiting ','در صف ')+d.waiting+' · '+t('Late ','دیرکرد ')+d.late,()=>openDesk({desk:d.desk}),d.late]
    })
    case 2:return campus.courses.map((c,index)=>[c.id+' · '+t(coursesEN[index],c.fa)+' · '+t('Students ','دانشجویان ')+c.students])
    case 3:return GROUPS.map(g=>[t(g.en,g.fa)+' · '+g.id+' · '+t('Programs ','رشته‌ها ')+g.programs.length])
    case 4:return campus.people.map(s=>[s.id+' · '+s.program+' · '+s.courses.join(', ')+' · '+t('Late ','دیرکرد ')+s.late,null,s.late])
    case 8:return view.agents.map(a=>[a.id+' · '+t(a.en,a.fa)+' · '+deskName(a.desk)+' · '+t('Done ','انجام‌شده ')+a.done+' · '+t('Failed ','ناموفق ')+a.failed,null,a.done])
    default:return campus.events.filter(e=>i!==6||late(e)).reverse().map(e=>[
      (i===7?e.event_id+' · '+e.occurred_at:e.task_id)+' · '+WORK[e.kind][fa?1:2]+' · '+e.agent_id+' · '+t(e.status,e.status==='failed'?'ناموفق':'انجام‌شده')+' · '+Math.round((e.wait_ms+e.duration_ms)/60000)+' / '+Math.round(e.allowed_ms/60000)+t(' min',' دقیقه')+' → X-RAY',()=>openDesk({desk:deskOf(e),event:e}),Math.round((e.wait_ms+e.duration_ms)/60000)])
  }
}
function openDesk(item){
  if(page!==10||search.value||!back)back={page,limit,filter,sort,q:search.value,y:window.scrollY||0}
  go(10,item)
}
function restore(){
  if(!back)return go(6)
  ;({page,limit,filter,sort}=back)
  search.value=back.q;selected=null;render();window.scrollTo(0,back.y);back=null
}
const normalize=s=>s.toLowerCase().replace(/[۰-۹]/g,n=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(n))
function list(){
  const q=normalize(search.value.trim())
  const bar=$('#filters')
  const metric=({1:t('Late','دیرکرد'),4:t('Late','دیرکرد'),8:t('Done','انجام‌شده'),7:t('Minutes','دقیقه'),5:t('Minutes','دقیقه'),6:t('Minutes','دقیقه')})[page]
  add('h2',q?t('Search results','نتایج جست‌وجو'):names()[page],null,bar)
  if(!q&&metric){
    const field=add('input','',null,bar)
    field.placeholder=t('Filter','پالایش');field.setAttribute('aria-label',field.placeholder);field.value=filter
    field.oninput=()=>{filter=field.value;limit=60;paint()}
    const order=add('button','',()=>{sort=sort===1?-1:1;paint()},bar)
    function paint(){
      order.textContent=metric+(!sort?' ↕':sort===1?' ↓':' ↑')
      populate()
    }
    return paint()
  }
  populate()
  function populate(){
    article.replaceChildren()
    const items=(q?[1,2,3,4,5,7,8]:[page]).flatMap(rows).filter(([text])=>normalize(text).includes(q||normalize(filter)))
    if(sort&&!q)items.sort((a,b)=>sort*(b[2]-a[2]))
    if(!items.length)line(t('No results','نتیجه‌ای نیست'))
    for(const [text,action,value] of items.slice(0,limit)){
      const row=action?button(text,action):line(text)
      row.className='row'
      if(value!=null&&!q){
        const bits=text.split(' · ')
        row.textContent=bits[0]
        if(page===1||page===4)bits.pop()
        if(page===8)bits.splice(-2,1)
        add('small',bits.slice(1).join(' · '),null,row)
        add('strong',digits(value)+' '+metric,null,row)
      }
    }
    if(items.length>limit)button(t('Show more','بیشتر'),()=>{limit+=60;populate()})
  }
}
function download(data){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.download='xray.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function findings(){
  const {score,desks,agents,audit}=report
  const side=$('aside')
  const dial=add('h1',t('Score ','امتیاز ')+score.value+' / 100',null,side)
  dial.setAttribute('style','--score:'+score.value+'%')
  const parts=t('On time|Correct|Flow|Mood','به‌موقع|درست|گردش کار|رضایت').split('|')
  Object.values(score.parts).forEach((value,i)=>{
    const pct=Math.round(value*100)
    const bar=add('div',parts[i]+'  '+pct+t('%','٪'),null,side)
    bar.setAttribute('style','--part:'+pct+'%')
  })
  if(!selected&&desks.length)add('button',t('Inspect ','بررسی ')+deskName(desks[0]),()=>openDesk(desks[0]),side)
  if(selected){
    const d=view.desks.find(d=>d.desk===selected.desk)
    const event=selected.event
    const finding=desks.find(x=>x.desk===d.desk)
    const percent=value=>Number((value*100).toFixed(2))
    const reason=finding?[
      finding.share>RULES.late?t('Late share','سهم دیرکرد')+' '+percent(finding.share)+'% > '+100*RULES.late+'%':'',
      d.load>RULES.load?t('Load','بار')+' '+percent(d.load)+'% > '+100*RULES.load+'%':''
    ].filter(Boolean).join(' · '):t('No desk alert','بدون هشدار واحد')
    add('h2',deskName(d))
    if(event)line(event.task_id+' · '+t('Wait + service','انتظار + خدمت')+' '+[event.wait_ms,event.duration_ms].map(ms=>timeOf(ms,fa)).join(' + ')+t(' · Limit ',' · سقف ')+timeOf(event.allowed_ms,fa))
    line(reason+' · '+t('Late ','دیرکرد ')+d.late+' / '+d.ended+(finding?.need?t(' · Staff needed ',' · نیروی موردنیاز ')+finding.need:''))
    button(back?.page===6?t('Back to late requests','بازگشت به دیرکردها'):t('Back','بازگشت'),restore)
  }
  add('h2',t('Score evidence · Bottlenecks','شواهد امتیاز · گلوگاه‌ها'))
  desks.forEach(d=>line(deskName(d)+' · '+t('Late ','دیرکرد ')+Math.round(d.share*100)+'% · '+t('Staff needed ','نیروی موردنیاز ')+(d.need??'—')))
  add('h2',t('Staff to review','کارکنان نیازمند بررسی'))
  if(!agents.length)line(t('No alerts','هشداری نیست'))
  agents.forEach(a=>line(a.id+' · '+t(a.en,a.fa)+' · '+(a.how==='slow'?t('Slow','کند'):t('Errors','خطا'))+' × '+a.times.toFixed(2)))
  line(t('Events / repeated tasks','رویدادها / کارهای تکراری')+' '+audit.evidenceCount+' / '+audit.duplicateExecutions)
  button(t('Download report','دریافت گزارش'),()=>download(report))
}
function trials(){
  add('h1',names()[11])
  button(t('Own cases','آزمون‌های من'),()=>{own=!own;render()}).setAttribute('aria-expanded',String(own))
  const hint=line(t('Paste synthetic JSON or JSONL. The local agents solve arithmetic only.','دادهٔ ساختگی JSON یا JSONL وارد کنید. عامل‌های محلی فقط حساب می‌کنند.'))
  for(const format of Object.keys(examples))button(format,()=>{draft=JSON.stringify(examples[format],null,2);render()})
  const box=add('textarea','')
  box.hidden=hint.hidden=!own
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
    const track=add('div','')
    track.className='track'
    for(const [index,r] of run.rows.entries()){
      const point=add('span',r.pass?'✓':'×',null,track)
      point.setAttribute('aria-label',t('Case ','آزمون ')+digits(index+1)+' · '+(r.pass?t('Pass','قبول'):t('Fail','رد')))
      if(r.human!=null)point.setAttribute('data-mark',r.human?'✓':'×')
    }
    for(const [index,r] of run.rows.entries()){
      const step=line(digits(index+1)+' · '+r.input+' → '+(r.output??'—')+' · '+(r.pass?t('Pass','قبول'):t('Fail','رد')))
      step.className='step'
      add('b',r.human==null?t('Unmarked','بدون نظر'):r.human?t('Accepted','تأیید شد'):t('Rejected','رد شد'),null,step)
      for(const value of [true,false])button(value?t('Accept','تأیید'):t('Reject','رد'),()=>{r.human=value;render()}).setAttribute('aria-pressed',String(r.human===value))
    }
  }
  button(t('Export runs','دریافت اجراها'),()=>download(runs))
}
function tools(){
  for(const [url,en,ir] of [['../','Control room','اتاق کنترل'],['../campus/console.html','Campus simulator','شبیه‌ساز'],['../dashboard.html','Workflow','گردش کار'],['../portal.html','Portal','درگاه'],['lab.html','Data lab','آزمایشگاه داده'],['capacity.html','Queue model','مدل صف']])add('a',t(en,ir)).href=url+(fa&&!url.startsWith('..')?'?fa':'')
  line(t('Run one local server at a time','هر بار یک سرور محلی اجرا کنید'))
  for(const cmd of ['node room.mjs','bash campus/campus.sh','campus/campus.ps1','node campus/server.mjs','http://127.0.0.1:4600/api/university','http://127.0.0.1:4600/api/university/events','http://127.0.0.1:4600/mcp'])line(cmd).dir='ltr'
  add('h2',t('Archived project status','وضعیت بایگانی‌شدهٔ پروژه'))
  if(status)line(status.recordedAt+' · '+t('Run ','اجرا ')+status.run)
  add('a',t('Status JSON','فایل وضعیت')).href='../docs/project-status.json'
}
function chart(){
  add('h1',names()[13])
  const rows=administration(view).flatMap(f=>f.units)
  const name=u=>t(u.en,u.fa)
  const pct=value=>value===null?'—':Math.round(value*100)+'%'
  function branch(parent,container){
    const list=add('ul','',null,container)
    list.className='org'
    for(const u of rows.filter(row=>row.parent===(parent?.id??null))){
      const item=add('li','',null,list)
      const details=add('details','',null,item)
      details.id='unit-'+u.id
      add('summary',name(u),null,details)
      add('p',parent?t('Reports to ','زیر نظر ')+name(parent):t('Top of the chart','بالاترین جایگاه در نمودار'),null,details)
      add('p',[t('Staff ','کارکنان ')+u.staff,t('Mean staff load ','میانگین بار کاری ')+pct(u.load),
        t('Late share ','سهم دیرکرد ')+pct(u.share)].join(' · '),null,details)
      add('b',t('Usual time per request','زمان معمول هر درخواست'),null,details)
      for(const work of u.work)add('div',work[fa?1:2]+' · '+work[3]+t(' min',' دقیقه'),null,details)
      if(rows.some(row=>row.parent===u.id))branch(u,item)
    }
  }
  branch(null,article)
}
function render(){
  document.documentElement.lang=t('en','fa');document.documentElement.dir=t('ltr','rtl')
  document.body.classList.toggle('dark',page>=10&&page!==13&&page!==14)
  $('#lang').textContent=t('فارسی','English')
  $('#demo').textContent=t('Demo · Week ','نمونه · هفتهٔ ')+digits(view.week)
  search.placeholder=t('Search campus  /','جست‌وجوی دانشگاه  /')
  search.setAttribute('aria-label',search.placeholder)
  $('#library').textContent=t('Archive','بایگانی')
  $('nav').replaceChildren()
  const nav=$('nav')
  nav.classList.toggle('open',menu)
  $('#menu').textContent=t('Menu','فهرست')
  $('#menu').setAttribute('aria-expanded',String(menu))
  $('#menu').onclick=()=>{menu=!menu;group=-1;render()}
  const groups=[[0,1,8,13],[2,3,4],[5,6,7],[15,10,11,12,14,9]]
  const headings=t('Campus|Study|Activity|X-RAY','دانشگاه|آموزش|فعالیت|X-RAY').split('|')
  groups.forEach((ids,i)=>{
    const toggle=add('button',headings[i]+' ⌄',()=>{
      group=group===i?-1:i
      render()
      nav.children[group===i?4+groups.slice(0,i).flat().length:i].focus?.()
    },nav)
    toggle.setAttribute('aria-expanded',String(group===i))
    toggle.setAttribute('aria-current',String(ids.includes(page)))
  })
  groups.forEach((ids,g)=>ids.forEach(i=>{
    const link=add('button',names()[i],()=>{back=null;go(i)},nav)
    link.hidden=group!==g;link.setAttribute('aria-current',String(page===i))
  }))
  article.replaceChildren();$('#filters').replaceChildren()
  const show=(page===0||page===10)&&!search.value.trim()
  $('#picture').hidden=!show
  if(!show){if(scene){scene.stop();$('canvas').replaceWith(document.createElement('canvas'));scene=null}}
  if(search.value.trim())return list()
  if(page===13)return chart()
  if(page===14)return records({add,t,article,fa,data:old,title:names()[14]})
  if(page===15)return connect({add,t,title:names()[15]})
  if(show){
    const side=$('aside');side.replaceChildren()
    if(page===10)findings()
    else {
      add('h1',t('Campus','دانشگاه'),null,side)
      add('p',view.students+t(' students · ',' دانشجو · ')+view.total.asked+t(' requests',' درخواست'),null,side)
      add('button',view.total.late+t(' late →',' دیرکرد ←'),()=>go(6),side)
      for(const [key,title] of [['faculty',t('Faculties','دانشکده‌ها')],['admin',names()[13]],['all',t('All','همه')]]){
        add('button',title,()=>{scope=key;render()},side).setAttribute('aria-pressed',String(scope===key))
      }
      if(!view.over)add('button',t('Advance one day','روز بعد'),()=>advance(1),side)
    }
    add('button',paused?t('Resume','ادامه'):t('Pause','مکث'),()=>{paused=!paused;render()},side)
    const canvas=$('canvas')
    canvas.setAttribute('role','img')
    if(!scene)scene=campusMap(canvas,desk=>openDesk({desk}))
    const desks=page===10||scope==='all'?view.desks:view.desks.filter(d=>(d.unit==='academic-groups')===(scope==='faculty'))
    canvas.tabIndex=0
    canvas.setAttribute('aria-label',t('Filled rings mark late desks. Use arrow keys to explore desks. Enter opens a desk.','دایره‌های توپر نشان‌دهندهٔ دیرکردند. با کلیدهای جهت‌دار واحد را انتخاب کنید و با ورود آن را باز کنید.'))
    scene.update({view:{...view,desks},night:page===10,focus:selected?.desk,paused,fa,label:d=>deskName(d)+(d.late?' · '+digits(d.late)+t(' late',' دیرکرد'):'')})
  }else if(page===9)tools()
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
  if(e.key==='Escape'){
    if(group!==-1||menu){group=-1;menu=false;render()}
    else if(selected&&back)restore()
    else go(0)
  }
  if(e.key==='/'&&!e.target.matches('input,textarea')){e.preventDefault();search.focus()}
}
globalThis.addEventListener?.('popstate',e=>go(e.state?.page??0,null,true))
advance(15)
load().then(data=>{old=data;if(page===14)render()})
fetch('../docs/project-status.json').then(r=>r.json()).then(data=>{status=data;if(page===9)render()}).catch(()=>{})
}
