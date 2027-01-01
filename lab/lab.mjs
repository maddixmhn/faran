import { open } from './live.mjs';
import { editor } from './editor.mjs';
import { agents, parts, map, services, machine } from './views.mjs';
import { el } from './kit.mjs';
const live = open(); live.auto = true; live.stopped = false; live.keep();
const vm = machine(), flow = editor(live), p = parts(live, flow.count, vm);
const views = { workflow: flow, agents: agents(live), map: map(live, p), services: services(live, p), machine: vm }, root = document.getElementById('lab');
let now = null;
const pages = Object.fromEntries(Object.entries(views).map(([id, v]) => [id, [v.bar, el('div', { className: 'body' }, v.body)]]));
function place() {
  let id = location.hash.slice(1); if (!Object.hasOwn(views, id)) { id = 'workflow'; history.replaceState(null, '', '#workflow'); dispatchEvent(new Event('place')); }
  if (now === id) return; now = id; root.replaceChildren(...pages[id]); views[id].show();
}
addEventListener('hashchange', place); place();
// The university works while somebody looks: one step at a time, and a new request now and then.
let n = 0;
setInterval(async () => { if (document.hidden) return; if (!live.stopped) { await live.tick(); if (live.auto && ++n % 5 === 0 && live.campus.overview().queue.queued < 12) live.day(1); } views[now].tick(); }, 900);
