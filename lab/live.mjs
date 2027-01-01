// One university for the whole lab. Editor, agents, map and services all look at this same object; the browser keeps it.
import { createCampus, sampleDay, KINDS } from '../campus/engine.mjs';
const KEY = 'faran-lab-campus';
const SERVICES = { site: '/shell/menu.js', 'x-ray': 'https://x-ray-eval.vercel.app/' };
/** Really asks the service. Another site only tells us that it answered, not what. */
export async function probe(name, get = fetch) {
  const url = SERVICES[name]; if (!url) return null;
  const t0 = Date.now(), c = new AbortController(), k = setTimeout(() => c.abort(), 8000);
  try { const r = await get(url, { mode: url[0] === '/' ? 'same-origin' : 'no-cors', cache: 'no-store', signal: c.signal }); return { name, up: r.type === 'opaque' || r.ok, ms: Date.now() - t0 }; } catch { return { name, up: false }; } finally { clearTimeout(k); }
}
export function open({ store = globalThis.localStorage, onChange = () => {} } = {}) {
  let state; try { state = JSON.parse(store.getItem(KEY)) ?? undefined; } catch {}
  if (state && !(Array.isArray(state.tasks) && Array.isArray(state.events) && state.agents && state.courses && state.enrolled)) state = undefined;
  for (const t of state?.tasks ?? []) if (t.state === 'running') t.state = 'queued';   // the page was closed in the middle
  const make = s => createCampus({ state: s, onEvent: () => { dirty = true; }, probe });
  let dirty = false, campus = make(state), last = '';
  const keep = () => { const s = campus.state; if (s.events.length > 600) s.events.splice(0, s.events.length - 600); if (s.tasks.length > 300) s.tasks.splice(0, s.tasks.length - 300); try { last = JSON.stringify(s); store.setItem(KEY, last); } catch {} dirty = false; onChange(); };
  const settle = async task => { for (let i = 0; i < 400 && task.state === 'queued'; i++) if (!await campus.step()) await new Promise(r => setTimeout(r, 10)); return task; };
  const api = {
    get campus() { return campus; }, keep, kinds: KINDS,
    bytes: () => last.length,
    read(what) {
      const s = campus.state;
      if (what === 'agents') return campus.overview().agents.map(({ id, en, runs, paused, working }) => ({ id, name: en, runs, paused, working }));
      if (what === 'events') return s.events.slice(-200).map(({ kind, status, agent_id, occurred_at, note }) => ({ kind, status, agent: agent_id, at: occurred_at, ...(note && { note }) }));
      if (what === 'tasks') return s.tasks.slice(-100).map(({ id, kind, state: st, agent }) => ({ id, kind, state: st, agent: agent ?? null }));
      if (what === 'courses') return Object.entries(s.courses).map(([id, c]) => ({ id, title: c.title, seats: c.seats, taken: Object.values(s.enrolled).filter(l => l.includes(id)).length }));
      if (what === 'students') return sampleDay(Math.random, 24).filter(t => t.kind === 'enroll').map(t => t.input);
      throw new Error(`campus:${what} does not exist. Use agents, events, tasks, courses or students`);
    },
    async task(kind, input) {
      const { student, course, passed, from, to, question, name } = input;
      const t = await settle(campus.submit({ kind, by: 'workflow', input: Object.fromEntries(Object.entries({ student, course, passed, from, to, question, name }).filter(([, v]) => v !== undefined && v !== '')) }));
      keep(); return { student, course, kind, state: t.state, agent: t.agent ?? null, ...(t.note && { note: t.note }), ...(t.result ?? {}) };
    },
    async tick() { const t = await campus.step(); if (t || dirty) keep(); return t; },
    day(n = 8) { for (const t of sampleDay(Math.random, n)) campus.submit(t.kind === 'service' ? { ...t, input: { name: Object.keys(SERVICES)[Math.floor(Math.random() * 2)] } } : t); keep(); },
    reset() { campus = make(undefined); keep(); },
  };
  return api;
}
