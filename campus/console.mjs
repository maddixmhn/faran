import { createUniversity } from './sim.mjs';
import { UNITS, GROUPS, WORK } from './university.mjs';
import { createScene } from './scene.mjs';

const $ = id => document.getElementById(id), store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let en = store.get('lang') !== 'fa';
const W = {
  title: ['اتاق فرمان دانشگاه', 'University control room'], gateTitle: ['ورود به اتاق فرمان', 'Enter the control room'],
  gateText: ['نام کاربری و رمز نمایشی: admin و admin. همه چیز در مرورگر خودتان اجرا می‌شود. روی کامپیوتری که کمپوس روشن است، کلید مدیر را به جای رمز بنویسید.', 'Demo user and password: admin and admin. Everything runs in your own browser. On the computer that runs the campus, use the admin key as the password.'],
  user: ['نام کاربری', 'User'], pass: ['رمز یا کلید', 'Password or key'], enter: ['ورود', 'Enter'], wrong: ['این رمز یا کلید درست نیست.', 'That password or key is not right.'],
  happy: ['رضایت دانشجویان', 'Student satisfaction'], hard: ['واحدهای زیر فشار', 'Desks under pressure'], feed: ['همین حالا', 'Right now'], calm: ['فعلاً هیچ واحدی عقب نیست.', 'No desk is behind right now.'],
  students: ['دانشجو', 'Students'], pressure: ['فشار کار', 'Workload'], seed: ['شمارهٔ سناریو', 'Scenario number'], start: ['شروع نیمسال', 'Start the term'],
  staffTitle: ['همهٔ کارکنان', 'Everyone who works here'], staffText: ['هر خانه یک نفر است و پرشدگی آن سهم وقتِ کار. برای دیدن کارنامه یا کنار گذاشتن یک نفر روی خانه بزنید.', 'Each tile is one person; its fill is the share of time at work. Open a tile to see their record or take them off work.'],
  deskTitle: ['واحدها و صف‌ها', 'Desks and queues'], deskText: ['انتظار فقط در ساعت کاری حساب می‌شود، پس آخر هفته تأخیر نیست.', 'Waiting counts open hours only, so a weekend is not a delay.'],
  realTitle: ['کارهای واقعی این کامپیوتر', 'Real work on this computer'], realText: ['دکمه‌ها فقط کارهای مشخص و از پیش تعریف‌شده را اجرا می‌کنند.', 'The buttons run a fixed set of commands and nothing else.'],
  truthTitle: ['پاسخنامه', 'The answer sheet'], truthText: ['چند نفر از کارکنان عمداً ضعیف ساخته شده‌اند. ارزیاب این فهرست را نمی‌بیند؛ یافته‌های آن را با این پاسخنامه بسنجید.', 'A few people were made weak on purpose. The evaluator never sees this list; compare its findings with it.'], truthShow: ['نشان بده', 'Show it'],
  notOfficial: ['پروژهٔ دانشجویی. آدم‌ها ساختگی‌اند و این سایت رسمی مؤسسهٔ فاران مهر دانش نیست.', 'A student project. The people are made up and this is not the institute’s official site.'],
  slow: ['کند', 'Slow'], slips: ['پرخطا', 'Makes mistakes'], off: ['کنار گذاشتن از کار', 'Take off work'], on: ['برگرداندن به کار', 'Back to work'], hire: ['افزودن یک نفر', 'Add one person'], close: ['بستن', 'Close'],
  begin: ['هنوز شروع نشده', 'Not started'], over: ['پایان نیمسال', 'Term over'], lost: ['ارتباط قطع شد؛ دوباره امتحان می‌کنم.', 'Connection lost; trying again.'], yes: ['تأیید', 'Approve'], no: ['رد', 'Refuse'], sample: ['چند درخواست نمونه بفرست', 'Send sample requests'],
}, t = k => W[k][en ? 1 : 0];
const PHASE = { enrolment: ['انتخاب واحد', 'Enrolment'], classes: ['کلاس‌ها', 'Classes'], midterm: ['میان‌ترم', 'Midterm'], finals: ['پایان‌ترم', 'Finals'], results: ['نتیجه‌ها', 'Results'] };
const STATE = { queued: ['در صف', 'Waiting'], running: ['در حال انجام', 'Running'], approval: ['منتظر تأیید', 'Needs approval'], done: ['انجام شد', 'Done'], failed: ['ناموفق', 'Failed'], blocked: ['متوقف', 'Blocked'], refused: ['رد شد', 'Refused'] };
const n = (v, d = 0) => new Intl.NumberFormat(en ? 'en' : 'fa', { maximumFractionDigits: d }).format(v), pc = v => new Intl.NumberFormat(en ? 'en' : 'fa', { style: 'percent' }).format(v);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
const group = d => GROUPS.find(g => d.split(':')[1]?.startsWith(g.id));
const deskName = d => { const [role] = d.desk.split(':'), g = group(d.desk); if (!g) { const u = UNITS.find(x => x.id === d.desk); return en ? u.en : u.fa; } if (role === 'teacher') return en ? `${g.en} lecturers` : `استادان ${g.fa}`; if (role === 'head') return en ? `${g.en} manager` : `مدیر گروه ${g.fa}`; const i = Number(d.desk.split('-').at(-1)); return en ? `${g.en} programme ${i}` : `سرپرست ${g.programs[i - 1]}`; };
const hours = m => m === null ? '–' : `${n(m / 60, 1)} ${en ? 'h' : 'ساعت'}`;
const deskOf = new Map();

// ---- where the university lives: in this page, or on the campus computer
function local() {
  let u = null, speed = 0, owed = 0, settings = {}, queue = [];
  const step = now => { const dt = Math.min(0.1, (now - (step.at ?? now)) / 1000); step.at = now; if (u && speed) { owed += speed * dt; const k = Math.floor(owed / 15) * 15; if (k) { owed -= k; u.advance(k); } } requestAnimationFrame(step); };
  requestAnimationFrame(step);
  return { real: false,
    async view() { return u ? { ...u.overview(), speed, settings } : { off: true }; },
    async events() { return queue.splice(0); },
    async send(b) {
      if (b.do === 'start') { settings = b; queue = []; u = createUniversity({ ...b, onEvent: e => { if (queue.length < 600) queue.push(e); } }); speed = 60; owed = 0; }
      else if (b.do === 'speed') speed = b.value; else if (b.do === 'pause') u.pause(b.id, b.paused); else if (b.do === 'hire') u.hire(b.desk); else if (b.do === 'planted') return { planted: u.planted() };
      return { ok: true };
    } };
}
function remote(key) {
  let after = '';
  const call = async (url, body) => { const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${key}` }, body: body && JSON.stringify(body) }), j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error), { status: r.status }); return j; };
  return { real: true, call, view: () => call('/api/university'), async events() { const { events } = await call(`/api/university/events?after=${encodeURIComponent(after)}`); if (events.length) after = events.at(-1).event_id; return events; }, send: b => call('/api/university', b) };
}

let source, scene, view = null, lastFeed = 0;
const SPEEDS = [[0, '❚❚'], [60, '1×'], [480, '8×'], [1440, '24×'], [2880, '48×']];
function words() {
  document.documentElement.lang = en ? 'en' : 'fa'; document.documentElement.dir = en ? 'ltr' : 'rtl';
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); }); document.title = `${t('title')} | ${en ? 'Faran' : 'فاران'}`;
  $('lang').textContent = en ? 'فارسی' : 'English'; $('lang').lang = en ? 'fa' : 'en'; $('scene').setAttribute('aria-label', t('staffTitle'));
  const p = $('setup').elements.pressure, was = p.value || '1';
  p.replaceChildren(...[[1, 'عادی', 'Normal'], [2, 'شلوغ', 'Busy'], [3, 'خیلی شلوغ', 'Very busy'], [5, 'بحران', 'Crisis']].map(([v, f, e]) => el('option', { value: v, textContent: en ? e : f }))); p.value = was;
  const head = l => el('tr', {}, ...l.map(x => el('th', { textContent: x })));
  $('deskHead').replaceChildren(head(en ? ['Desk', 'People', 'Waiting', 'Finished', 'Late', 'Usual wait', 'Slowest 5%', 'Load', ''] : ['واحد', 'نفر', 'در صف', 'انجام‌شده', 'دیرکرد', 'انتظار معمول', '۵٪ کندترین', 'بار کار', '']));
  $('taskHead').replaceChildren(head(en ? ['Task', 'Agent', 'State', 'Note', ''] : ['کار', 'ایجنت', 'وضعیت', 'توضیح', '']));
}
const act = async b => { try { const r = await source.send(b); await paint(); return r; } catch (e) { $('when').textContent = e.message; } };

function openAgent(id) {
  const a = view.agents.find(x => x.id === id), d = $('card'), row = (k, v) => el('div', { className: 'pair' }, k, el('b', { className: 'num', textContent: v })), total = a.done + a.failed;
  d.replaceChildren(el('h2', { textContent: en ? a.en : a.fa }), row(en ? 'Finished' : 'انجام‌شده', n(a.done)), row(en ? 'Mistakes' : 'خطا', `${n(a.failed)}${total ? ` (${pc(a.failed / total)})` : ''}`), row(en ? 'Time against usual' : 'زمان نسبت به معمول', a.pace ? `${n(a.pace, 2)}×` : '–'), row(en ? 'Time at work' : 'سهم وقت در کار', pc(Math.min(1, a.load))),
    el('div', { className: 'row' }, el('button', { textContent: t(a.paused ? 'on' : 'off'), onclick: async () => { await act({ do: 'pause', id, paused: !a.paused }); d.close(); } }), el('button', { textContent: t('close'), onclick: () => d.close() })));
  d.showModal();
}
function paintStaff() {
  const box = $('staff'), key = view.agents.length + (en ? 'e' : 'f') + view.seed;
  if (box.dataset.key !== key) {
    box.dataset.key = key; box.replaceChildren(); let last = '', grid;
    const sets = new Map(); for (const a of view.agents) { const g = group(a.desk), k = g ? (en ? `${g.en} group` : `گروه ${g.fa}`) : (en ? 'Offices' : 'اداره‌ها'); (sets.get(k) ?? sets.set(k, []).get(k)).push(a); }
    for (const [name, list] of sets) box.append(el('div', { className: 'desk' }, el('h3', { textContent: `${name} · ${n(list.length)}` }), el('div', { className: 'people' }, ...list.map(a => { const b = el('button', { title: en ? a.en : a.fa, onclick: () => openAgent(a.id) }, el('i')); b.dataset.id = a.id; b.setAttribute('aria-label', en ? a.en : a.fa); return b; }))));
  }
  const by = new Map(view.agents.map(a => [a.id, a]));
  box.querySelectorAll('button').forEach(b => { const a = by.get(b.dataset.id); b.classList.toggle('off', a.paused); b.firstChild.style.height = `${Math.min(100, a.load * 100)}%`; });
}
function paintDesks() {
  $('desks').replaceChildren(...[...view.desks].sort((a, b) => b.waiting - a.waiting || b.ended - a.ended).map(d => el('tr', { id: `desk-${d.desk}` }, el('td', { textContent: deskName(d) }), ...[n(d.active), n(d.waiting), n(d.ended)].map(x => el('td', { className: 'num', textContent: x })),
    el('td', { className: `num ${d.ended && d.late / d.ended > 0.2 ? 'warn' : ''}`, textContent: d.ended ? pc(d.late / d.ended) : '–' }), el('td', { className: 'num', textContent: hours(d.wait50) }), el('td', { className: 'num', textContent: hours(d.wait95) }), el('td', { className: `num ${d.load > 0.85 ? 'bad' : ''}`, textContent: pc(Math.min(1, d.load)) }),
    el('td', {}, el('button', { textContent: t('hire'), onclick: () => act({ do: 'hire', desk: d.desk }) })))));
}
async function paintReal() {
  const { tasks } = await source.call('/api/tasks');
  $('tasks').replaceChildren(...tasks.map(k => el('tr', {}, el('td', { textContent: k.kind }), el('td', { textContent: k.agent ?? '–' }), el('td', { textContent: STATE[k.state][en ? 1 : 0] }), el('td', { textContent: k.note ?? (k.result ? JSON.stringify(k.result).slice(0, 120) : '') }), el('td', {}, k.state === 'approval' ? el('span', { className: 'row' }, ...['yes', 'no'].map(w => el('button', { textContent: t(w), onclick: async () => { await source.call('/api/decide', { id: k.id, yes: w === 'yes' }); paintReal(); } }))) : null))));
}
async function paint() {
  view = await source.view();
  $('speeds').replaceChildren(...SPEEDS.map(([v, s]) => { const b = el('button', { textContent: s, disabled: !!view.off, onclick: () => act({ do: 'speed', value: v }) }); b.setAttribute('aria-pressed', view.speed === v); b.setAttribute('aria-label', v ? s : (en ? 'Pause' : 'مکث')); return b; }));
  if (view.off) { $('when').textContent = t('begin'); return; }
  for (const d of view.desks) deskOf.set(d.desk, d); for (const a of view.agents) deskOf.set(a.id, a.desk);
  scene.update(view);
  const day = new Date(view.at); $('when').textContent = view.over ? t('over') : `${en ? 'Week' : 'هفتهٔ'} ${n(view.week)} · ${PHASE[view.phase][en ? 1 : 0]} · ${day.toLocaleString(en ? 'en-GB' : 'fa-IR', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })}`;
  $('mood').textContent = pc(view.mood); $('mood').className = `big num ${view.mood < 0.5 ? 'bad' : view.mood < 0.8 ? 'warn' : ''}`;
  const o = view.total, waiting = view.desks.reduce((k, d) => k + d.waiting, 0);
  $('totals').replaceChildren(...[[en ? 'Students' : 'دانشجو', n(view.students)], [en ? 'Staff' : 'کارکنان و استادان', n(view.staff)], [en ? 'Requests finished' : 'درخواست انجام‌شده', n(o.ended)], [en ? 'Waiting' : 'در صف', n(waiting)], [en ? 'Late' : 'دیرکرد', o.ended ? pc(o.late / o.ended) : '–'], [en ? 'Complaints' : 'شکایت', n(o.complaints)]].map(([k, v]) => el('div', { className: 'pair' }, k, el('b', { className: 'num', textContent: v }))));
  const hard = view.desks.filter(d => d.waiting > d.staff * 8 || d.load > 0.85).sort((a, b) => b.waiting - a.waiting).slice(0, 5);
  $('hard').replaceChildren(...(hard.length ? hard.map(d => el('div', { className: 'pair' }, deskName(d), el('b', { className: `num ${d.load > 0.85 ? 'bad' : 'warn'}`, textContent: n(d.waiting) }))) : [t('calm')]));
  paintStaff(); if (!$('desks').contains(document.activeElement)) paintDesks();
}
async function tick() {
  try {
    const list = await source.events();
    if (view?.desks) { const show = list.length > 60 ? list.filter((_, i) => i % Math.ceil(list.length / 60) === 0) : list; show.forEach((e, i) => setTimeout(() => scene.spark(e, deskOf.get(e.agent_id)), i * 8)); }
    if (list.length && performance.now() - lastFeed > 450) { lastFeed = performance.now(); $('feed').prepend(...list.slice(-2).map(e => { const late = e.wait_ms + e.duration_ms > e.allowed_ms, bad = e.status === 'failed'; return el('li', {}, el('span', { textContent: WORK[e.kind][en ? 2 : 1] }), el('span', { className: bad ? 'bad' : late ? 'warn' : '', textContent: bad ? (en ? 'mistake' : 'خطا') : late ? (en ? 'late' : 'دیر') : (en ? 'done' : 'انجام شد') })); })); while ($('feed').children.length > 9) $('feed').lastChild.remove(); }
    await paint();
  } catch { $('when').textContent = t('lost'); }
  setTimeout(tick, source.real ? 700 : 400);
}
async function enter(s) {
  source = s; $('gate').hidden = true; $('app').hidden = false; words();
  scene = createScene($('scene'), { label: deskName, onPick: d => document.getElementById(`desk-${d}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) });
  if (s.real) {
    $('real').hidden = false; const { actions } = await s.call('/api/actions');
    $('actions').replaceChildren(...actions.map(a => el('button', { textContent: en ? a.en : a.fa, onclick: async e => { e.target.disabled = true; $('out').hidden = false; $('out').textContent = '…'; try { $('out').textContent = (await s.call('/api/actions', { id: a.id })).output || 'OK'; } catch (x) { $('out').textContent = x.message; } e.target.disabled = false; } })), el('button', { textContent: t('sample'), onclick: async () => { await s.call('/api/sample', {}); paintReal(); } }));
    paintReal(); setInterval(() => { if (!$('tasks').contains(document.activeElement)) paintReal().catch(() => {}); }, 3000);
  }
  if ((await s.view()).off) await s.send({ do: 'start', students: 2000, seed: 1404, pressure: 1 });
  tick();
}
$('key').onclick = () => { $('gate').hidden = !$('gate').hidden; };
$('login').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target.elements, demo = f.user.value.trim() === 'admin' && f.pass.value === 'admin';
  if (demo) return enter(local());
  try { const s = remote(f.pass.value.trim()); if ((await s.call('/api/overview')).role === 'admin') return enter(s); } catch {}
  $('gateNote').textContent = t('wrong');
});
$('setup').addEventListener('submit', e => { e.preventDefault(); const f = e.target.elements; $('truthList').replaceChildren(); act({ do: 'start', students: Number(f.students.value), seed: Math.trunc(Number(f.seed.value)), pressure: Number(f.pressure.value) }); });
$('truth').addEventListener('click', async () => { const r = await act({ do: 'planted' }); if (r) $('truthList').replaceChildren(...r.planted.map(p => { const a = view.agents.find(x => x.id === p.id); return el('li', { textContent: `${en ? a.en : a.fa}: ${t(p.how)}` }); })); });
$('lang').addEventListener('click', () => { en = !en; store.set('lang', en ? 'en' : 'fa'); words(); paint(); });
words();
const real = await fetch('/api/overview').then(r => r.status === 401, () => false);
if (real) $('gate').hidden = false; else enter(local());
