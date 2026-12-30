import {createUniversity,STEP,TERM} from './campus/sim.mjs'
import {administration} from './campus/administration.mjs'
import {WORK} from './campus/university.mjs'
import {checkUpdate} from './updates.mjs'
const $=id=>document.getElementById(id)
let architecture,fa=false,id=0,local,data,os=0,busy=false
const t=(en,faText)=>fa?faText:en
const label=n=>n.label[+fa].replace(/\d+/g,v=>fa?num(Number(v)):v)
const num=n=>n.toLocaleString(fa?'fa-IR':'en-US')
const native=window.Capacitor?.isNativePlatform()
// The control room may run on a computer (room.mjs answers /state) or as plain files, on a phone or a web address. Then the same university runs inside the page.
const served=!native&&await fetch('/state',{headers:{'X-Room':'1','X-Scene':'1'}}).then(r=>r.ok&&/json/.test(r.headers.get('content-type'))).catch(()=>false)
if(!served){
  const simulation=await import('./campus/room.mjs')
  architecture=simulation.architecture
  local=simulation.createRoom()
  $('android').hidden=!native
}
function replace(area,html){
  const key=document.activeElement.dataset.key
  if(area.rendered===html)return
  area.rendered=html
  const restore=area.contains(document.activeElement)
  area.innerHTML=html
  if(restore&&key)area.querySelector('[data-key="'+key+'"]')?.focus({preventScroll:true})
}
import {film,rooms} from './film.mjs'
let parent=-1,previousDay,nightTimer
const back=()=>{if(parent>=0)refresh('state',parent)}
const scene=film(document.querySelector('canvas'),target=>target==='admin'?openOffices():refresh('state',target),back)
const queueHistory=new Map()
function plot(values,title){
  const max=Math.max(1,...values),min=Math.min(...values)
  const points=values.map((v,i)=>[4+i*292/Math.max(1,values.length-1),72-(v-min)*64/Math.max(1,max-min)])
  return '<figure><figcaption>'+title+'</figcaption>'+(points.length?
    '<svg role="img" aria-label="'+values.map(num).join('، ')+'" viewBox="0 0 300 80" preserveAspectRatio="none"><polyline fill="none" stroke="currentColor" stroke-width="2" points="'+points.join(' ')+'"/>'+points.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="currentColor"/>').join('')+'</svg>':
    t('The first night adds a grade.','اولین نمره پس از شب اول ثبت می‌شود.'))+'</figure>'
}
function render(){
  if($("offices").open)updateOffices()
  const all=data.buildings,n=data.items.find(x=>x.id===id),s=n.student
  $('admin').hidden=id!==0
  const path=[]
  for(let p=n;p;p=all[p.parent])path.unshift(p)
  if(path.length>4)path.splice(3,1)
  const level=path.length-1
  parent=path.at(-2)?.id??-1
  const children=level===2?rooms(all,id):data.items.filter(a=>a.parent===id)
  const title=a=>label(a)+(level===2&&a.parent!==-1?' · '+label(all[a.parent]):'')
  const act=a=>t(['A student enrolled.','A student asked a question.','The professor replied.','The professor assigned practice.','The professor scheduled tutoring.'],['دانشجویی ثبت‌نام کرد.','دانشجویی پرسشی مطرح کرد.','استاد پاسخ داد.','استاد تمرین تعیین کرد.','استاد جلسهٔ رفع اشکال گذاشت.'])[a.act]
  const wait=a=>a.done?num(Math.round(a.wait/a.done))+t(' min',' دقیقه'):'—'
  const queue=t('Waiting','در صف'),reply=t('Mean reply','میانگین زمان پاسخ'),done=t('Answered','پاسخ داده‌شده'),grade=t('Grade','نمره'),gap=t('Learning gap','فاصله تا تسلط')
  const habit=s?t(['Studies in the morning','Reviews at night','Studies with peers'],['صبح‌ها درس می‌خواند','شب‌ها مرور می‌کند','گروهی درس می‌خواند'])[s.habit]:''
  const facts=s?[[grade,s.grade===null?'—':num(s.grade)],[gap,num(s.gap)+'%'],[t('Attendance','حضور'),data.day?num(Math.round(100*s.present/data.day))+'%':'—']]:
    [[queue,num(n.queue)],[reply,wait(n)],[done,num(n.done)]]
  const series=queueHistory.get(id)||[]
  if(series.at(-1)?.minute!==data.minute)series.push({minute:data.minute,value:n.queue})
  if(series.length>30)series.shift()
  queueHistory.set(id,series)
  const heading=t(['University','Faculty','Department','Class','Student'],['دانشگاه','دانشکده','گروه آموزشی','کلاس','دانشجو'])
  replace(document.querySelector('nav'),path.map((a,i)=>i===level?'<span aria-current="location">'+label(a)+'</span>':'<button data-id="'+a.id+'" data-key="'+a.id+'">'+label(a)+'</button>').join(' / '))
  let story=''
  if(s){
    const h=s.history.at(-1),before=s.history.at(-2)
    story='<p>'+t('Today’s challenge','چالش امروز')+' · '+(h&&!h.attended?t('Missed class.','در کلاس غایب بود.'):s.gap?t('Close the remaining learning gap.','فاصله تا تسلط را کم کند.'):t('Keep up with practice.','تمرین را ادامه دهد.'))+'</p><p>'+
      (h?act({act:3+h.plan}):t('The professor has yet to review the work.','استاد هنوز کار دانشجو را بررسی نکرده است.'))+'</p>'+
      (before?'<p>'+t('After the previous plan, the grade went from ','پس از برنامهٔ قبلی، نمره از ')+num(before.grade)+t(' to ',' به ')+num(h.grade)+t('.',' رسید.')+'</p>':'')
  }
  replace($('tree'),'<small>'+heading[level]+' / '+t('Minute ','دقیقهٔ ')+num(data.minute)+(level===3?' · '+label(all[n.parent]):'')+'</small><h1 tabindex="-1">'+label(n)+'</h1>'+
    '<dl>'+facts.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl><p>'+act(n)+'</p>'+story+
    (s?plot(s.year,t('Grades this year','نمره‌های امسال')):plot(series.map(a=>a.value),t('Queue over time','تغییر طول صف'))))
  const plan=p=>t(['Practice','Tutoring'],['تمرین','رفع اشکال'])[p]
  const columns=s?[t('Day','روز'),grade,t('Plan','برنامه'),t('Gap reduced by prior plan','کاهش فاصله با برنامهٔ پیشین')]:[heading[level+1],queue,reply,done,t('Latest','آخرین رویداد')]
  const rows=s?s.history.slice().reverse().map(h=>[num(h.day)+' · '+(h.attended?t('Present','حاضر'):t('Absent','غایب')),num(h.grade),plan(h.plan),num(h.benefit)]):
    children.map(a=>['<button class="row" data-key="'+a.id+'" data-id="'+a.id+'">'+title(a)+'</button>',num(a.queue),wait(a),num(a.done),act(a)])
  replace($('rows'),'<h2 tabindex="-1">'+label(n)+'</h2>'+(s?'<p>'+habit+' · '+t('Study pace ','سرعت مطالعه ')+num(s.pace)+'% · '+t('Financial pressure ','فشار مالی ')+num(s.money)+'% · '+t('Family pressure ','فشار خانوادگی ')+num(s.family)+'%</p>':'')+
    '<table><thead><tr>'+columns.map(k=>'<th scope="col">'+k+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(!rows.length?t('No reviews yet.','هنوز ارزیابی نشده است.'):''))
  if(previousDay!==undefined&&previousDay<data.day){
    document.body.classList.add('dark')
    clearTimeout(nightTimer)
    nightTimer=setTimeout(()=>{document.body.classList.remove('dark');render()},2600)
  }
  previousDay=data.day
  const dark=document.body.classList.contains('dark'),r=data.report
  replace($('night'),'<button data-key="run">'+t('Show a night','نمایش یک شب')+'</button><label><input data-key="switch" type="checkbox" role="switch" '+(data.enabled?'checked':'')+'>'+t('Review at local midnight','ارزیابی در نیمه‌شب محلی')+'</label><small role="status">'+
    (dark?t('Professors are reviewing the day.','استادان در حال ارزیابی روز هستند.'):r?t('Morning report · Day ','گزارش صبح · روز ')+num(r.day)+t(' · Mean grade ',' · میانگین نمره ')+num(r.average)+t(' · Need tutoring ',' · نیازمند رفع اشکال ')+num(r.support):t('Each night advances one teaching day.','هر شب یک روز آموزشی را جلو می‌برد.'))+'</small>')
  $('hint').textContent=s?t('Escape or use the path to go back.','با کلید گریز یا مسیر بالا برگردید.'):t('Select a place or scroll to enter.','برای ورود انتخاب کنید یا پیمایش کنید.')
  scene({all,n,level,children,label,minute:data.minute,dark,habit,latest:s?.grade!=null?num(s.grade):""})
}
async function refresh(action='state',target=id){
  if(busy){if(action!=='state'||target!==id)setTimeout(()=>refresh(action,target),100);return}
  busy=true
  try{
    if(local){
      local.clock()
      if(action==='review')local.review()
      if(['on','off'].includes(action))local.state.enabled=action==='on'
      const {nodes,...rest}=local.state
      data={...rest,buildings:architecture(nodes),items:nodes.map((n,id)=>({...n,id}))}
    }else{
      const res=await fetch('/'+action,{method:action==='state'?'GET':'POST',headers:{'X-Room':'1','X-Node':target,'X-Scene':'1'}})
      if(!res.ok)throw Error()
      data=await res.json()
    }
    const moved=id!==target
    id=target
    render()
    if(moved)document.querySelector($('ledger').open?'#rows h2':'#tree h1').focus({preventScroll:true})
    $('error').textContent=''
  }catch{
    $('error').textContent=t('Cannot refresh. Check the local server.','به‌روزرسانی ممکن نیست. سرور محلی را بررسی کنید.')
  }finally{busy=false}
}
$('menu').onclick=()=>$('landing').showModal()
$('table').onclick=()=>$('ledger').showModal()
document.onkeydown=e=>{
  if(e.key==='Escape'&&!document.querySelector('dialog[open]'))back()
}
document.querySelector('nav').onclick=$('rows').onclick=e=>{
  const button=e.target.closest('button')
  if(button)refresh('state',Number(button.dataset.id))
}
$('night').onclick=e=>{if(e.target.dataset.key==='run')refresh('review')}
$('night').onchange=e=>refresh(e.target.checked?'on':'off')
function install(){
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
  const commands=[
    [t('Clone','دریافت پروژه'),'git clone https://github.com/maddixmhn/faran.git faran-room\ncd faran-room'],
    [t('Build','ساخت تصویر'),'docker build -t faran-room:local .'],
    [t('Start','شروع'),'docker run -d --name faran-room -e TZ='+zone+' -p 127.0.0.1:4600:4600 faran-room:local'],
    [t('Stop','توقف'),'docker stop faran-room'],
    [t('Restart','شروع دوباره'),'docker start faran-room'],
    [t('Remove container, image and cloned folder including local edits','حذف کانتینر، تصویر و پوشه پروژه همراه تغییرات محلی'),'docker rm -f faran-room\ndocker image rm faran-room:local\ncd ..\n'+(os===1?'Remove-Item -Recurse -Force -LiteralPath .\\faran-room':'rm -rf -- ./faran-room')]]
  $('install').innerHTML='<h2>'+t('Local installation','نصب محلی')+'</h2><div class="tools">'+['macOS','Windows','Linux'].map((name,i)=>'<button data-os="'+i+'" aria-pressed="'+(os===i)+'">'+name+'</button>').join('')+'</div><p>'+t('Requires Git and Docker. Run in order in ','به گیت و داکر نیاز دارید. دستورها را به ترتیب در ')+(os===1?'PowerShell':os===0?'zsh':'bash')+t('. Open ',' اجرا کنید. سپس باز کنید ')+ '<bdi>http://127.0.0.1:4600</bdi></p>'+commands.map(([name,cmd])=>'<b>'+name+'</b><pre dir="ltr">'+cmd+'</pre><button data-copy>'+t('Copy','کپی')+'</button><hr>').join('')
}
$('install').onclick=async e=>{
  const b=e.target
  if(b.hasAttribute('data-os')){os=Number(b.dataset.os);install();$('install').querySelector('[aria-pressed=true]').focus()}
  if(b.hasAttribute('data-copy')){
    try{await navigator.clipboard.writeText(b.previousElementSibling.textContent);b.textContent=t('Copied','کپی شد')}
    catch{b.textContent=t('Select and copy manually','متن را انتخاب و کپی کنید')}
  }
}
let connection = {}
function showConnection(){
  const states = {
    connected:t('connected','متصل'), stopped:t('stopped','متوقف'),
    notInstalled:t('not installed','نصب نشده'), unknown:t('unknown','نامشخص')
  }
  $('connection').textContent='Paperclip · '+(states[connection.state] || states.unknown)
  $('tasks').hidden=!connection.enabled
  $('submitDemo').textContent=t('Create demo task in Paperclip','ساخت تمرین آزمایشی در پیپرکلیپ')
  const task=connection.task
  const labels={backlog:'در صف',todo:'برای انجام',in_progress:'در حال انجام',in_review:'در حال بررسی',done:'تمام شده',blocked:'مسدود',cancelled:'لغو شده'}
  $('result').textContent=connection.error?t('Task request failed','درخواست تمرین ناموفق بود'):
    task?(fa?labels[task.status]||'نامشخص':task.status.replaceAll('_',' '))+' · '+(task.result??t('No reply yet','هنوز پاسخی نیست')):''
}
async function refreshConnection(method='GET'){
  const button=$('submitDemo')
  if(button.disabled)return
  button.disabled=true
  try{
    connection=served?await fetch('/paperclip',{method,headers:{'X-Room':'1'}}).then(r=>r.json()):{state:'notInstalled'}
  }catch{connection={}}
  button.disabled=false
  showConnection()
}
$('submitDemo').onclick=()=>refreshConnection('POST')
refreshConnection()
if(served)setInterval(()=>refreshConnection(),10000)
function language(){
  showConnection()
  document.documentElement.lang=fa?'fa':'en'
  document.documentElement.dir=fa?'rtl':'ltr'
  $('desk').textContent=t('Desk','داشبورد')
  document.title=$('brand').textContent=t('FaranLMS / Control room','FaranLMS / اتاق کنترل')
  $('admin').textContent=t('Administration','ساختمان اداری')
  $('language').textContent=t('فارسی','English')
  $('rule').textContent=t('Simulation, no model runs','شبیه‌سازی است، هیچ مدلی اجرا نمی‌شود')
  $('table').textContent=t('Full table','جدول کامل')
  $('menu').textContent=t('Menu','منو')
  $('title').textContent=t('FaranLMS','دانشگاه FaranLMS')
  $('download').textContent=t('Android downloads','دانلود نسخهٔ اندروید')
  document.querySelectorAll('.close').forEach(b=>b.textContent=t('Close','بستن'))
  $('android').innerHTML='<button>'+t('Check GitHub for updates','بررسی نسخه جدید در گیت‌هاب')+'</button><p role="status"></p>'
  install()
  if(data)render()
}
$('android').onclick=async e=>{
  if(e.target.tagName!=='BUTTON')return
  const output=$('android').querySelector('p')
  try{
    const result=await checkUpdate(tag=>confirm(t('Open APK download for ','دانلود نسخه زیر باز شود؟ ')+tag),url=>location.assign(url))
    output.textContent=result==='current'?t('Up to date','نسخه فعلی به‌روز است'):result==='cancel'?t('Cancelled','لغو شد'):''
  }catch{output.textContent=t('Update check failed','بررسی نسخه ناموفق بود')}
}
$('language').onclick=()=>{fa=!fa;language()}
language()
await refresh()
setInterval(()=>{local?.tick();refresh()},2000)

let university
function openOffices(){
  university??=createUniversity()
  $('officeTitle').textContent=$('admin').textContent
  $('floors').replaceChildren()
  updateOffices()
  $('offices').showModal()
}
$('admin').onclick=openOffices
function updateOffices(){
  // Start during office hours. One room minute advances one university step.
  const target=Math.min(TERM,15*1440+10*60+(data?.minute??0)*STEP)
  if(university.time<target)university.advance(target-university.time)
  const view=university.overview(),lang=fa?'fa':'en'
  const digits=text=>fa?text.replace(/\d/g,d=>num(Number(d))):text
  $('officeTime').textContent=view.over?t('Demo · Term ended','نمونه · پایان ترم'):
    t('Demo · Day ','نمونه · روز ')+num(1+Math.floor(view.minute/1440))+' · '+digits(view.at.slice(11,16))
  const counts=row=>[num(row.working)+t(' working',' مشغول'),num(row.waiting)+t(' waiting',' در صف'),num(row.late)+t(' late',' با تأخیر')].join(' · ')
  function entry(parent,row){
    let el=$('office-'+row.id+'-'+(row.units?'floor':'unit'))
    if(!el){
      el=document.createElement('details')
      el.id='office-'+row.id+'-'+(row.units?'floor':'unit')
      el.append(document.createElement('summary'))
      parent.append(el)
    }
    el.firstChild.textContent=row[lang]+'  ·  '+counts(row)
    if(row.units)row.units.forEach(u=>entry(el,u))
    else for(const person of row.people){
      let p=$('worker-'+person.id)
      if(!p){
        p=document.createElement('p')
        p.id='worker-'+person.id
        el.append(p)
      }
      p.textContent=digits(person[lang])+' · '+(person.working?WORK[person.working][fa?1:2]:t('Idle','بدون کار جاری'))
    }
  }
  administration(view).forEach(f=>entry($('floors'),f))
}
