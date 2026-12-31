// What the first sites measured, sorted, and the page that connects a running university to X-RAY.
export const SOURCES={
  results:'../docs/seminar-results.json',journey:'../docs/semester-web.json',
  trace:'../docs/registration-trace.json',evidence:'../docs/execution-evidence.json'
}
const STEPS={requested:['Asked','درخواست'],enrolled:['Enrolled','ثبت‌نام'],waitlisted:['On the waiting list','در فهرست انتظار'],exam_submitted:['Exam handed in','تحویل آزمون'],withdrawn:['Withdrawn','انصراف'],grade_posted:['Grade given','ثبت نمره'],appeal_opened:['Appeal opened','اعتراض'],appeal_closed:['Appeal closed','پایان اعتراض'],credits_verified:['Credits checked','بررسی واحدها'],clearance_verified:['Clearance checked','تسویه'],graduated:['Graduated','دانش‌آموختگی']}
const MAJORS={'فناوری اطلاعات':'Information technology','مدیریت فناوری اطلاعات':'IT management','مهندسی نرم‌افزار':'Software engineering','علوم کامپیوتر':'Computer science','مهندسی کامپیوتر':'Computer engineering'}
const seconds=ms=>ms===null||ms===undefined?'—':(ms/1000).toFixed(ms<100?3:1)+' s'

/** Sorted tables from the files of the first sites. Every number is read from the file, none is written here. */
export function sections(data,fa=false){
  const t=(en,ir)=>fa?ir:en, out=[]
  const {results:r,journey:j,trace:c,evidence:e}=data
  if(r){
    const majors={}
    for(const s of r.roster){const m=majors[s.major]??={all:0,ok:0};m.all++;if(s.receipt_matches&&s.membership_verified)m.ok++}
    out.push({id:'registration',title:t('Registration in Moodle','ثبت‌نام در مودل'),head:[t('Programme','رشته'),t('Students','دانشجو'),t('Checked','بررسی‌شده')],
      rows:Object.entries(majors).map(([name,m])=>[fa?name:MAJORS[name]??name,m.all,m.ok])})
    const w=r.worker_audit
    out.push({id:'work',title:t('Agents at work','کار عامل‌ها'),head:[t('Head','مدیر'),t('Agents','عامل')],
      rows:[...Object.entries(w.managers).map(([k,v])=>[k.toUpperCase(),v]),[t('Tasks written to the database','کار ثبت‌شده در پایگاه داده'),w.successful_db_rows],[t('Matched in the ledger','تطبیق با دفتر'),w.matched_ledger_rows]]})
    out.push({id:'speed',title:t('Speed of one registration','سرعت یک ثبت‌نام'),head:[t('Route','مسیر'),t('Start','شروع'),t('Queue','صف'),t('Moodle done','پایان مودل')],
      rows:r.queue.registrations.map(q=>[q.mode==='cli'?t('Command line','خط فرمان'):t('Worker','کارگر'),seconds(q.dispatch_ms),seconds(q.redis_queue_ms),seconds(q.moodle_ms)])})
  }
  if(c)out.push({id:'route',title:t('One student through the system','مسیر یک دانشجو در سامانه'),head:[t('Station','ایستگاه'),t('Waited','انتظار'),t('Worked','کار')],
    rows:c.stages.map(s=>[s.name,seconds(s.wait_ms),seconds(s.service_ms)])})
  if(j)out.push({id:'semester',title:t('A semester, step by step','یک نیمسال، گام به گام'),head:[t('Minute','دقیقه'),t('Student','دانشجو'),t('Step','گام')],
    rows:j.events.map(v=>[v.minute,v.student,STEPS[v.activity]?.[fa?1:0]??v.activity])})
  if(e)out.push({id:'services',title:t('Services that ran','سرویس‌های اجراشده'),head:[t('Service','سرویس'),t('State','وضعیت')],
    rows:e.containers.map(line=>{const at=line.indexOf(' ');return [line.slice(0,at),line.slice(at+1)]})})
  return out
}
export async function load(get=url=>fetch(url)){
  const data={}
  await Promise.all(Object.entries(SOURCES).map(async([key,url])=>{try{const r=await get(url);if(r.ok)data[key]=await r.json()}catch{}}))
  return data
}

export const COMMANDS={
  windows:'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://faranlms.vercel.app/install.ps1 | iex"',
  unix:'curl -fsSL https://faranlms.vercel.app/install.sh | bash'
}
const ROOM='https://x-ray-eval.vercel.app/room/room.html'

export function records({add,t,article,fa,data,title}){
  add('h1',title)
  add('p',t('Measured in November 2026 with invented students.','اندازه‌گیری آبان و آذر ۱۴۰۵ با دانشجویان ساختگی.'))
  const all=sections(data,fa)
  if(!all.length)return add('p',t('Loading','در حال خواندن'))
  const jump=add('div','');jump.className='jump'
  for(const s of all){
    add('button',s.title,()=>document.getElementById('r-'+s.id).scrollIntoView(),jump)
    add('h2',s.title).id='r-'+s.id
    const box=add('div','');box.className='table';box.tabIndex=0;box.setAttribute('role','region');box.setAttribute('aria-label',s.title)
    const table=add('table','',null,box),head=add('tr','',null,add('thead','',null,table)),body=add('tbody','',null,table)
    for(const h of s.head)add('th',h,null,head).scope='col'
    for(const row of s.rows){const tr=add('tr','',null,body);row.forEach(v=>add('td',v,null,tr))}
  }
}
export function connect({add,t,title,platform=globalThis.navigator?.userAgent??''}){
  const windows=/Windows/i.test(platform)
  add('h1',title)
  add('p',t('Starts the university on this computer and connects X-RAY.','دانشگاه را روی همین رایانه اجرا و به X-RAY وصل می‌کند.'))
  const row=add('div','');row.className='jump'
  if(windows){const a=add('a',t('Download and open','دریافت و اجرا'),null,row);a.href='/faranlms.cmd';a.download='faranlms.cmd';a.className='main'}
  for(const [name,command] of windows?[['Windows',COMMANDS.windows],['Mac / Linux',COMMANDS.unix]]:[['Mac / Linux',COMMANDS.unix],['Windows',COMMANDS.windows]]){
    add('h2',name);const code=add('pre','');code.textContent=command;code.dir='ltr';code.tabIndex=0
    const copy=add('button',t('Copy command','کپی فرمان'),async()=>{
      try{await navigator.clipboard.writeText(command);copy.textContent=t('Copied','کپی شد')}
      catch{const range=document.createRange();range.selectNodeContents(code);getSelection().removeAllRanges();getSelection().addRange(range)}
    })
  }
  add('h2',t('Live evaluation','ارزیابی زنده'))
  add('p',t('X-RAY opens by itself when the university runs. It only reads.','پس از اجرای دانشگاه، X-RAY خودش باز می‌شود و فقط می‌خواند.'))
  add('a',t('Open X-RAY','باز کردن X-RAY')).href=ROOM
}
