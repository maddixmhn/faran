import { KINDS, kindOf, typeOf, read, connect, remove, run, SAMPLES } from './flow.mjs';
import { el, svg, t, num, time, button, icon, TINT, keep, surface, curve, zoomBar, fa } from './kit.mjs';
const KEY = 'faran-lab-flow', RUNS = 'faran-lab-runs', quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = async url => { const c = new AbortController(), k = setTimeout(() => c.abort(), 8000); try { const r = await fetch(url, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(`The address answered ${r.status}`); return await r.json(); } finally { clearTimeout(k); } };
export function editor(live) {
  let flow; try { flow = read(keep(KEY)); } catch { flow = read(SAMPLES[0].flow); }
  let runs = keep(RUNS); if (!Array.isArray(runs)) runs = [];
  let chosen = null, shown = null, busy = false, state = {}, timer = null;
  const s = surface(), side = el('aside', { className: 'panel' }), title = el('input', { value: flow.name, maxLength: 120, ariaLabel: t('Name', 'نام'), onchange() { flow.name = title.value || 'Workflow'; save(); } });
  const go = button(t('Run', 'اجرا'), () => start(), { className: 'main' }), clock = button('', () => { timer ? stop() : every(); panel(); });
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, async onchange() { const f = file.files[0]; file.value = ''; if (!f) return; try { if (f.size > 2e6) throw new Error('This file is too large'); use(read(await f.text())); } catch (e) { note(e.message); } } });
  const pickSample = el('select', { ariaLabel: t('Ready workflows', 'گردش‌کارهای آماده'), onchange() { const x = SAMPLES.find(v => v.id === pickSample.value); pickSample.value = ''; if (x) use(read(structuredClone(x.flow))); } }, el('option', { value: '', textContent: t('Open a ready one', 'بازکردن نمونه') }), SAMPLES.map(x => el('option', { value: x.id, textContent: x.name[fa ? 1 : 0] })));
  const bar = el('div', { className: 'bar' }, el('h1', { textContent: t('Workflow', 'گردش کار') }), title, pickSample, el('span', { className: 'gap' }), button(t('Import', 'ورود فایل'), () => file.click()), button(t('Export', 'خروجی'), out), file, clock, go);
  const save = () => keep(KEY, flow);
  const note = text => { side.prepend(el('p', { className: 'tag stop', role: 'alert', textContent: text })); };
  const boxes = () => flow.nodes.map(n => [n.position[0] - 40, n.position[1], 170, 130]), fit = () => s.fit(boxes());
  function out() { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(flow, null, 2)], { type: 'application/json' })), download: flow.name.replace(/[^\p{L}\p{N}]+/gu, '-') + '.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  function use(f) { stop(); flow = f; title.value = f.name; chosen = null; state = {}; shown = null; save(); draw(); panel(); fit(); }
  const portAt = (n, i, outs) => [n.position[0] + 84, n.position[1] + (outs === 2 ? [.28, .72][i] : .5) * 84];
  function lines(draft) {
    s.lines.replaceChildren();
    for (const [from, c] of Object.entries(flow.connections)) { const a = flow.nodes.find(n => n.name === from), outs = KINDS[kindOf(a)]?.outs ?? 1; c.main.forEach((list, i) => list.forEach(x => {
      const b = flow.nodes.find(n => n.name === x.node), d = curve(portAt(a, i, outs), [b.position[0], b.position[1] + 42]), n = state[from]?.out?.[i], done = n > 0;
      s.lines.append(svg('path', { class: 'line' + (done ? ' done' : ''), d }));
      if (done) { const m = [(portAt(a, i, outs)[0] + b.position[0]) / 2, (portAt(a, i, outs)[1] + b.position[1] + 42) / 2 - 9], l = svg('text', { class: 'count', x: m[0], y: m[1] }); l.textContent = num(n); s.lines.append(l); if (busy && !quiet) { const o = svg('circle', { class: 'dot', r: 4 }); o.append(svg('animateMotion', { path: d, dur: '.7s', repeatCount: 'indefinite' })); s.lines.append(o); } }
      const hit = svg('path', { class: 'line hit', d }); hit.append(svg('title')); hit.firstChild.textContent = t('Press to cut this line', 'برای بریدن این خط بزنید'); hit.onclick = () => { c.main[i] = c.main[i].filter(v => v !== x); save(); lines(); }; s.lines.append(hit);
    })); }
    if (draft) s.lines.append(svg('path', { class: 'line draft', d: curve(...draft) }));
  }
  function draw() {
    for (const n of s.world.querySelectorAll('.node')) n.remove();
    for (const n of flow.nodes) {
      const k = KINDS[kindOf(n)], sub = n.parameters?.url ?? n.parameters?.kind ?? n.parameters?.field ?? '';
      const box = el('div', { className: 'node' + (k?.start ? ' start' : '') + (chosen === n.name ? ' on' : ''), tabIndex: 0, role: 'button', ariaLabel: n.name, data: { name: n.name, state: state[n.name]?.state ?? '' }, css: { left: n.position[0] + 'px', top: n.position[1] + 'px', '--tint': TINT[k?.icon ?? 'unknown'] } }, icon(k?.icon ?? 'unknown'), el('b', { dir: 'auto' }, n.name, sub && el('small', { textContent: sub })));
      const choose = () => { chosen = n.name; s.world.querySelector('.node.on')?.classList.remove('on'); box.classList.add('on'); panel(); };
      box.onkeydown = e => { if (e.key === 'Enter') choose(); if (e.key === 'Delete' || e.key === 'Backspace') drop(n.name); const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key]; if (d) { e.preventDefault(); move(n.position[0] + d[0], n.position[1] + d[1]); save(); } };
      const move = (x, y) => { n.position = [x, y]; box.style.left = x + 'px'; box.style.top = y + 'px'; lines(); };
      box.onpointerdown = e => { if (e.target.closest('.port')) return; choose(); s.drag(e, n.position, move, save); };
      if (!k?.start) box.append(el('span', { className: 'port in' }));
      for (let i = 0; i < (k?.outs ?? 1); i++) box.append(el('span', { className: 'port out' + (k?.outs === 2 ? ' ' + 'ab'[i] : ''), title: k?.outs === 2 ? [t('yes', 'بله'), t('no', 'خیر')][i] : '', onpointerdown(e) {
        e.stopPropagation(); const from = portAt(n, i, k?.outs ?? 1); s.follow(e, v => lines([from, s.place(v)]), v => { const to = document.elementFromPoint(v.clientX, v.clientY)?.closest('.node')?.dataset.name, target = flow.nodes.find(x => x.name === to); if (target && !KINDS[kindOf(target)]?.start && connect(flow, n.name, i, to)) save(); lines(); }); } }));
      s.world.append(box);
    }
    lines();
  }
  function drop(name) { remove(flow, name); chosen = null; delete state[name]; save(); draw(); panel(); }
  function add(kind) {
    const base = KINDS[kind][fa ? 'fa' : 'en']; let name = base, i = 2; while (flow.nodes.some(n => n.name === name)) name = `${base} ${i++}`;
    const last = flow.nodes.find(n => n.name === chosen), position = last ? [last.position[0] + 200, last.position[1]] : s.place({ clientX: s.stage.getBoundingClientRect().left + s.stage.clientWidth / 2, clientY: s.stage.getBoundingClientRect().top + s.stage.clientHeight / 2 }).map(Math.round);
    while (flow.nodes.some(n => Math.abs(n.position[0] - position[0]) < 60 && Math.abs(n.position[1] - position[1]) < 110)) position[1] += 130;
    flow.nodes.push({ id: crypto.randomUUID(), name, type: typeOf(kind), typeVersion: 1, position, parameters: { ...KINDS[kind].fields } });
    if (last && !KINDS[kind].start) connect(flow, last.name, 0, name); chosen = name; save(); draw(); panel();
  }
  const LABEL = { url: ['Address', 'نشانی'], seconds: ['Seconds', 'ثانیه'], kind: ['Kind of task', 'نوع کار'], student: ['Student', 'دانشجو'], course: ['Course', 'درس'], field: ['Field', 'فیلد'], equals: ['Is', 'برابر با'], value: ['Value', 'مقدار'] };
  function panel() {
    clock.textContent = timer ? t('Stop the clock', 'توقف ساعت') : t('Run by the clock', 'اجرای زمان‌دار'); clock.hidden = !flow.nodes.some(n => kindOf(n) === 'scheduleTrigger');
    const n = flow.nodes.find(x => x.name === chosen), k = n && KINDS[kindOf(n)]; side.replaceChildren();
    if (n) {
      side.append(el('h2', { dir: 'auto', textContent: n.name }));
      if (!k) side.append(el('p', { className: 'mute', textContent: t('This step came from n8n. The lab shows it but cannot run it.', 'این گام از n8n آمده است. آزمایشگاه آن را نشان می‌دهد ولی اجرا نمی‌کند.') }));
      for (const f of Object.keys(k?.fields ?? {})) { const set = e => { n.parameters[f] = f === 'seconds' ? Math.max(5, +e.target.value || 30) : e.target.value; save(); draw(); }; side.append(el('label', {}, t(...LABEL[f]), f === 'kind' ? el('select', { onchange: set }, live.kinds.map(v => el('option', { value: v, textContent: v, selected: v === n.parameters.kind }))) : el('input', { value: n.parameters[f] ?? '', dir: 'auto', onchange: set }))); }
      if (kindOf(n) === 'httpRequest') side.append(el('div', { className: 'add' }, ['agents', 'events', 'tasks', 'courses', 'students'].map(v => button(v, () => { n.parameters.url = 'campus:' + v; save(); draw(); panel(); }))));
      side.append(el('p', {}, button(t('Remove this step', 'حذف این گام'), () => drop(n.name))));
      const r = state[n.name]; if (r?.error) side.append(el('h2', { textContent: t('Error', 'خطا') }), el('pre', { textContent: r.error })); else if (r?.data) side.append(el('h2', { textContent: t('Result', 'نتیجه') }), ...r.data.map(d => el('pre', { textContent: JSON.stringify(d, null, 1) })));
    }
    side.append(el('h2', { textContent: t('Add a step', 'افزودن گام') }), el('div', { className: 'add' }, Object.entries(KINDS).map(([id, v]) => button(v[fa ? 'fa' : 'en'], () => add(id)))));
    side.append(el('h2', { textContent: t('Runs', 'اجراها') }), runs.length ? el('ul', { className: 'runs' }, runs.slice(0, 12).map(r => el('li', {}, button(`${time(r.at)}   ${r.ok ? t('Done', 'انجام شد') : t('Failed', 'ناموفق')}   ${num(r.ms)} ms`, () => { shown = r; state = Object.fromEntries(r.steps.map(x => [x.name, x])); draw(); panel(); }, { className: r.ok ? '' : 'bad', ariaPressed: String(shown === r) })))) : el('p', { className: 'mute', textContent: t('No run yet.', 'هنوز اجرایی نیست.') }));
  }
  async function start() {
    if (busy) return; busy = true; go.disabled = true; state = {}; draw();
    try {
      const r = await run(flow, { campus: live, get: load, now: () => Math.round(performance.timeOrigin + performance.now()), pause: () => new Promise(f => setTimeout(f, quiet ? 0 : 260)), onStep: x => { state[x.name] = x; const b = [...s.world.querySelectorAll('.node')].find(v => v.dataset.name === x.name); if (b) b.dataset.state = x.state; lines(); } });
      runs.unshift(r); runs.length = Math.min(runs.length, 20); shown = r; keep(RUNS, runs); const bad = r.steps.find(x => x.error); if (bad) chosen = bad.name; busy = false; draw(); panel();
    } catch (e) { busy = false; panel(); note(e.message); } finally { busy = false; go.disabled = false; }
  }
  const every = () => { const n = flow.nodes.find(x => kindOf(x) === 'scheduleTrigger'); timer = setInterval(start, Math.max(5, +n.parameters.seconds || 30) * 1000); start(); }, stop = () => { clearInterval(timer); timer = null; };
  s.stage.append(zoomBar(s, fit)); draw(); panel();
  return { bar, body: [s.stage, side], show: fit, tick() {}, count: () => runs.length };
}
