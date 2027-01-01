import { probe } from './live.mjs';
import { el, svg, t, num, time, button, keep, surface, curve, zoomBar, fa } from './kit.mjs';
const KIND = { enroll: ['Enrolment', 'ثبت‌نام'], appeal: ['Grade appeal', 'اعتراض به نمره'], timetable: ['Timetable', 'برنامهٔ درسی'], report: ['Report', 'گزارش'], service: ['Service check', 'بررسی سرویس'], answer: ['Question', 'پرسش'] };
const hue = id => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
const face = (id, work) => svg('svg', { class: 'face' + (work ? ' work' : ''), viewBox: '0 0 32 32', 'aria-hidden': 'true' }, svg('path', { d: 'M3 29V15a13 13 0 0 1 26 0v14l-4.3-3-4.4 3-4.3-3-4.3 3-4.4-3z', fill: `hsl(${hue(id)} 72% 64%)` }), svg('circle', { cx: 12, cy: 15, r: 2.2, fill: '#111' }), svg('circle', { cx: 20, cy: 15, r: 2.2, fill: '#111' }));

/** The agents and their board: who works, what waits, what needs a yes. */
export function agents(live) {
  const body = el('div', { className: 'scroll' }), auto = button('', () => { live.auto = !live.auto; tick(true); }, {});
  const bar = el('div', { className: 'bar' }, el('h1', { textContent: t('Agents', 'ایجنت‌ها') }), el('span', { className: 'gap' }), auto, button(t('Send 8 requests', 'فرستادن ۸ درخواست'), () => live.day(8), { className: 'main' }));
  let seen = '';
  const label = x => t(...KIND[x.kind]);
  function tick(force) {
    const o = live.campus.overview(), tasks = live.campus.tasks(300), now = JSON.stringify([o.agents.map(a => [a.runs, a.paused, a.working]), o.queue, live.auto]); if (!force && now === seen) return; seen = now;
    auto.textContent = live.auto ? t('Pause new requests', 'توقف درخواست‌های تازه') : t('Let requests come', 'آمدن درخواست‌ها');
    const col = (name, list, n, more) => el('section', {}, el('h2', { textContent: `${name}  ${num(n)}` }), list.slice(0, 5).map(x => el('p', {}, `${label(x)}${x.input.student ? ' · ' + x.input.student : ''}`, x.note && el('span', { className: 'mute', textContent: '  ' + x.note }), more && el('br'), ...(more ? more(x) : []))));
    const by = s => tasks.filter(x => s.includes(x.state)), ask = (x, yes) => { live.campus.decide(x.id, yes); live.keep(); tick(true); };
    body.replaceChildren(el('div', { className: 'board' },
      col(t('Waiting', 'در صف'), by(['queued', 'running']).reverse(), o.queue.queued + o.queue.running),
      col(t('Needs your yes', 'منتظر تأیید شما'), by(['approval']), o.queue.approval, x => [button(t('Yes', 'بله'), () => ask(x, true)), button(t('No', 'خیر'), () => ask(x, false))]),
      col(t('Done', 'انجام‌شده'), by(['done']), o.queue.done), col(t('Stopped', 'متوقف'), by(['failed', 'blocked', 'refused']), o.queue.failed + o.queue.blocked + o.queue.refused)),
    el('table', {}, el('thead', {}, el('tr', {}, [t('Agent', 'ایجنت'), t('State', 'وضعیت'), t('Runs', 'اجرا')].map(x => el('th', { textContent: x })), el('th', { className: 'wide', textContent: t('Last work', 'آخرین کار') }), el('th'))), el('tbody', {}, o.agents.map(a => el('tr', {}, el('td', {}, el('span', { className: 'who' }, face(a.id, a.working), fa ? a.fa : a.en)), el('td', {}, el('span', { className: 'tag' + (a.paused ? ' stop' : a.working ? ' work' : ''), textContent: a.paused ? t('Paused', 'متوقف') : a.working ? t('Working', 'مشغول') : t('Ready', 'آماده') })), el('td', { textContent: num(a.runs) }), el('td', { className: 'wide mute', textContent: a.seen ? time(a.seen) : '' }), el('td', {}, button(a.paused ? t('Start', 'شروع') : t('Pause', 'توقف'), () => { live.campus.setPaused(a.id, !a.paused); live.keep(); tick(true); })))))));
  }
  return { bar, body: [body], show: () => tick(true), tick };
}

/** What the lab is made of, each part measured on this page. Map and list read the same checks. */
export function parts(live, count, machine) {
  const far = {}; let last = 0;
  const check = async () => { last = Date.now(); await Promise.all([['site', 'site'], ['xray', 'x-ray']].map(async ([id, name]) => { far[id] = { ...await probe(name), at: Date.now() }; })); };
  const net = id => far[id] ? { up: far[id].up, value: far[id].up ? `${num(far[id].ms)} ms` : t('No answer', 'بی‌پاسخ') } : { up: null, value: t('Checking', 'در حال بررسی') };
  const list = () => { const o = live.campus.overview(), busy = o.queue.running > 0; return [
    { id: 'site', name: ['FaranLMS site', 'سایت فاران'], tint: '#b794f6', ...net('site') },
    { id: 'xray', name: ['X-RAY', 'X-RAY'], tint: '#b794f6', ...net('xray') },
    { id: 'flow', name: ['Workflows', 'گردش کار'], tint: '#6fb1ff', up: true, value: t(`${num(count())} runs kept`, `${num(count())} اجرا`), go: '#workflow' },
    { id: 'engine', name: ['University engine', 'موتور دانشگاه'], tint: '#6fb1ff', up: !live.stopped, busy, value: live.stopped ? t('Stopped', 'متوقف') : t('On', 'روشن'), act: [live.stopped ? t('Start', 'شروع') : t('Stop', 'توقف'), () => { live.stopped = !live.stopped; }] },
    { id: 'agents', name: ['Agents', 'ایجنت‌ها'], tint: '#b794f6', up: o.agents.some(a => !a.paused), busy, value: t(`${num(o.agents.filter(a => !a.paused).length)} of ${num(o.agents.length)} on`, `${num(o.agents.filter(a => !a.paused).length)} از ${num(o.agents.length)} روشن`), go: '#agents' },
    { id: 'queue', name: ['Task queue', 'صف کارها'], tint: '#2fbf71', up: true, value: t(`${num(o.queue.queued)} waiting`, `${num(o.queue.queued)} در صف`) },
    { id: 'log', name: ['Event log', 'دفتر رویدادها'], tint: '#2fbf71', up: true, value: t(`${num(live.campus.state.events.length)} events`, `${num(live.campus.state.events.length)} رویداد`) },
    { id: 'store', name: ['Memory of this browser', 'حافظهٔ این مرورگر'], tint: '#2fbf71', up: true, value: `${num(Math.round(live.bytes() / 1024))} KB`, act: [t('Empty', 'خالی کردن'), () => live.reset()] },
    { id: 'machine', name: ['Linux machine', 'ماشین لینوکس'], tint: '#ffb35c', up: machine.on(), value: machine.on() ? t('On', 'روشن') : t('Off', 'خاموش'), go: '#machine' },
  ]; };
  return { list, check, fresh: () => { if (Date.now() - last > 30000) check(); }, get last() { return last; } };
}
const LINKS = [['site', 'flow', 'starts', 'شروع'], ['xray', 'site', 'scores', 'نمره می‌دهد'], ['flow', 'engine', 'tasks', 'کارها'], ['engine', 'agents', 'gives work', 'سپردن کار'], ['engine', 'queue', 'waits', 'انتظار'], ['engine', 'log', 'writes', 'نوشتن'], ['queue', 'store', 'kept in', 'ذخیره'], ['log', 'store', 'kept in', 'ذخیره'], ['site', 'machine', 'opens', 'باز می‌کند']];
const SPOT = { site: [60, 30], xray: [620, 30], flow: [200, 150], engine: [200, 270], agents: [-60, 270], queue: [120, 400], log: [480, 400], store: [300, 520], machine: [-60, 150] };
export function map(live, p) {
  const s = surface(), spot = { ...SPOT, ...(keep('faran-lab-map') ?? {}) }, box = {}, side = el('aside', { className: 'panel' }); let chosen = 'engine';
  const bar = el('div', { className: 'bar' }, el('h1', { textContent: t('Home lab', 'هوم‌لب') }), el('span', { className: 'mute', textContent: t('Every light is a check made now.', 'هر چراغ یک بررسی همین لحظه است.') }), el('span', { className: 'gap' }), button(t('Check again', 'بررسی دوباره'), () => p.check().then(tick)), button(t('Tidy', 'مرتب کردن'), () => { Object.assign(spot, SPOT); keep('faran-lab-map', spot); for (const id in box) put(id); lines(); fit(); }));
  const put = id => { box[id].style.left = spot[id][0] + 'px'; box[id].style.top = spot[id][1] + 'px'; }, mid = id => [spot[id][0] + box[id].offsetWidth / 2, spot[id][1] + 27], fit = () => s.fit(Object.keys(box).map(id => [...spot[id], box[id].offsetWidth, 54]));
  function lines() { const busy = live.campus.overview().queue.running > 0; s.lines.replaceChildren(); for (const [a, b, en, ir] of LINKS) { const A = mid(a), B = mid(b), d = `M${A}L${B}`, w = svg('text', { x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2 - 5, 'text-anchor': 'middle', fill: '#b0b0b0', 'font-size': 11, stroke: '#1b1b1b', 'stroke-width': 5, 'paint-order': 'stroke' }); w.textContent = t(en, ir); s.lines.append(svg('path', { class: 'line' + (busy && ['flow', 'engine'].includes(a) ? ' done' : ''), d, 'stroke-dasharray': '5 5' }), w); } }
  for (const x of p.list()) { const choose = () => { chosen = x.id; for (const i in box) box[i].classList.toggle('on', i === chosen); tick(); }, b = box[x.id] = el('div', { className: 'box', tabIndex: 0, role: 'button', css: { '--tint': x.tint }, onpointerdown(e) { choose(); s.drag(e, spot[x.id], (nx, ny) => { spot[x.id] = [nx, ny]; put(x.id); lines(); }, () => keep('faran-lab-map', spot)); }, onkeydown(e) { if (e.key === 'Enter') choose(); } }, el('i'), el('span', { textContent: x.name[fa ? 1 : 0] })); s.world.append(b); put(x.id); }
  function tick() { p.fresh(); for (const x of p.list()) { box[x.id].className = `box${x.up ? ' up' : x.up === false ? ' down' : ''}${x.busy ? ' busy' : ''}${x.id === chosen ? ' on' : ''}`; if (x.id === chosen) side.replaceChildren(el('h2', { textContent: x.name[fa ? 1 : 0] }), el('p', { textContent: x.value }), el('div', { className: 'add' }, x.go && button(t('Open', 'باز کردن'), () => { location.hash = x.go; }), x.act && button(x.act[0], () => { x.act[1](); tick(); }))); } lines(); }
  s.stage.append(zoomBar(s, fit));
  return { bar, body: [s.stage, side], show() { p.check().then(tick); tick(); fit(); }, tick };
}
export function services(live, p) {
  const body = el('div', { className: 'scroll' }), note = el('span', { className: 'mute' }); let seen = '';
  const bar = el('div', { className: 'bar' }, el('h1', { textContent: t('Services', 'سرویس‌ها') }), note, el('span', { className: 'gap' }), button(t('Check again', 'بررسی دوباره'), () => p.check().then(() => tick(true))));
  function tick(force) { p.fresh(); note.textContent = p.last ? t(`Checked ${time(p.last)}`, `بررسی ${time(p.last)}`) : ''; const list = p.list(), now = JSON.stringify(list.map(x => [x.up, x.value])); if (!force && now === seen) return; seen = now;
    body.replaceChildren(el('table', {}, el('thead', {}, el('tr', {}, [t('Service', 'سرویس'), t('State', 'وضعیت'), t('Measured', 'اندازه'), ''].map(x => el('th', { textContent: x })))), el('tbody', {}, list.map(x => el('tr', {}, el('td', { textContent: x.name[fa ? 1 : 0] }), el('td', {}, el('span', { className: 'tag' + (x.up ? ' up' : x.up === false ? ' stop' : ''), textContent: x.up ? t('On', 'روشن') : x.up === false ? t('Off', 'خاموش') : '…' })), el('td', { textContent: x.value }), el('td', {}, x.go && button(t('Open', 'باز کردن'), () => { location.hash = x.go; }), x.act && button(x.act[0], () => { x.act[1](); tick(true); }))))))); }
  return { bar, body: [body], show() { tick(true); p.check().then(() => tick(true)); }, tick };
}

const LINUX = '507a759c70ab7a490a233be454d0b5b88bc667956a410b531cb4edc091e2eb1c';
/** A real small Linux inside the page. It has no network and forgets everything when it is turned off. */
export function machine() {
  let pc = null, text = '', dirty = false;
  const screen = el('pre', { className: 'term', tabIndex: 0, ariaLabel: t('Terminal', 'ترمینال') }), side = el('aside', { className: 'panel' }), line = el('input', { ariaLabel: t('Command', 'دستور'), placeholder: 'ls /', dir: 'ltr', autocapitalize: 'off', autocomplete: 'off', spellcheck: false, onkeydown(e) { if (e.key === 'Enter') { send(line.value + '\n'); line.value = ''; } } });
  const on = button(t('Turn on', 'روشن کردن'), () => pc ? off() : boot(), { className: 'main' });
  const bar = el('div', { className: 'bar' }, el('h1', { textContent: t('Linux machine', 'ماشین لینوکس') }), el('span', { className: 'gap' }), line, button(t('Send', 'فرستادن'), () => { send(line.value + '\n'); line.value = ''; }), on);
  const say = s => { text = s; dirty = true; paint(); }, paint = () => { if (!dirty) return; dirty = false; screen.textContent = text; screen.scrollTop = screen.scrollHeight; };
  const send = s => { if (pc) pc.serial0_send(s); };
  let esc = '';
  function byte(c) { const ch = String.fromCharCode(c); if (esc) { esc += ch; if (/^\x1b(\[[0-9;?]*[@-~]|[^[])$/.test(esc)) { if (/\[[0-3]?J$/.test(esc) && esc !== '\x1b[J') text = ''; esc = ''; } return; } if (ch === '\x1b') { esc = ch; return; } if (ch === '\r' || c === 7 || c === 0) return; if (ch === '\b') text = text.slice(0, -1); else text += ch; if (text.length > 60000) text = text.slice(-40000); dirty = true; }
  setInterval(paint, 60);
  screen.onkeydown = e => { const k = { Enter: '\n', Backspace: '\x7f', Tab: '\t', ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowRight: '\x1b[C', ArrowLeft: '\x1b[D', Escape: '\x1b' }[e.key]; if (e.metaKey || e.altKey) return; if (e.ctrlKey) { if (/^[a-z]$/i.test(e.key) && e.key !== 'v') { send(String.fromCharCode(e.key.toUpperCase().charCodeAt(0) - 64)); e.preventDefault(); } return; } if (e.key === 'Tab' && e.shiftKey) return; if (k || e.key.length === 1) { send(k ?? e.key); e.preventDefault(); } };
  screen.onpaste = e => { send(e.clipboardData.getData('text').slice(0, 4000)); e.preventDefault(); };
  async function boot() {
    on.disabled = true; say(t('Loading 12 MB …\n', 'بارگیری ۱۲ مگابایت …\n'));
    try {
      let got = 0;   // the files come slowly on some lines, so the screen counts
      const file = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); const parts = []; for (const w = r.body.getReader(); ;) { const { done, value } = await w.read(); if (done) break; parts.push(value); got += value.length; say(t(`Loading ${num((got / 1e6).toFixed(1))} of 12 MB …\n`, `بارگیری ${num((got / 1e6).toFixed(1))} از ۱۲ مگابایت …\n`)); } return new Blob(parts).arrayBuffer(); };
      const [{ V86 }, bios, vga, linux] = await Promise.all([import('/lab/vm/libv86.mjs'), file('/lab/vm/seabios.bin'), file('/lab/vm/vgabios.bin'), file('/lab/vm/linux.bin').catch(() => file('https://faranlms.vercel.app/lab/vm/linux.bin'))]   // an installed copy has no Linux file of its own
     );
      const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', linux))].map(b => b.toString(16).padStart(2, '0')).join(''); if (sum !== LINUX) throw new Error(t('The Linux file is not the one we tested', 'فایل لینوکس همان فایل آزمایش‌شده نیست'));
      text = ''; pc = new V86({ wasm_path: '/lab/vm/v86.wasm', memory_size: 64 << 20, bios: { buffer: bios }, vga_bios: { buffer: vga }, bzimage: { buffer: linux }, autostart: true, cmdline: 'tsc=reliable mitigations=off random.trust_cpu=on' });
      pc.add_listener('serial0-output-byte', byte); on.textContent = t('Turn off', 'خاموش کردن'); screen.focus({ preventScroll: true });
    } catch (e) { pc = null; say(t('The machine did not start: ', 'ماشین روشن نشد: ') + e.message + '\n'); }
    on.disabled = false;
  }
  async function off() { const p = pc; pc = null; await p.destroy(); on.textContent = t('Turn on', 'روشن کردن'); say(''); }
  const lab = (name, cmd) => button(name, () => { send(cmd + '\n'); screen.focus({ preventScroll: true }); });
  side.append(el('h2', { textContent: t('Exercises', 'تمرین‌ها') }), el('div', { className: 'add' }, lab(t('Who is this machine', 'شناخت ماشین'), 'uname -a; cat /proc/cpuinfo | head -5; free'), lab(t('Files and rights', 'فایل و دسترسی'), 'cd /root; echo secret > note; chmod 600 note; ls -l note'), lab(t('Processes', 'پردازه‌ها'), 'sleep 300 & ps | tail -5'), lab(t('Open ports', 'درگاه‌های باز'), 'netstat -lnt'), lab(t('A small program', 'یک برنامهٔ کوچک'), "lua -e 'for i=1,5 do print(i, i*i) end'")), el('p', { className: 'mute', textContent: t('It runs on your own device, has no network, and forgets everything when you turn it off.', 'روی دستگاه خود شما اجرا می‌شود، شبکه ندارد و با خاموش شدن همه‌چیز را فراموش می‌کند.') }));
  say(t('The machine is off.\n', 'ماشین خاموش است.\n'));
  return { bar, body: [screen, side], show() {}, tick() {}, on: () => !!pc };
}
