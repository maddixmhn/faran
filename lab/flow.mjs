// The workflow runner of the lab. It reads and writes the file format of n8n, so a workflow can move between the two.
// It runs no code from a file: a step is one of the kinds below, and anything else stops with a clear message.
const B = 'n8n-nodes-base.';
export const KINDS = {
  manualTrigger: { en: 'Start by hand', fa: 'شروع دستی', icon: 'hand', start: true, fields: {} },
  scheduleTrigger: { en: 'Every few seconds', fa: 'هر چند ثانیه', icon: 'clock', start: true, fields: { seconds: 30 } },
  httpRequest: { en: 'Read data', fa: 'خواندن داده', icon: 'globe', fields: { url: 'campus:agents' } },
  campusTask: { en: 'Task for an agent', fa: 'کار برای ایجنت', icon: 'person', fields: { kind: 'enroll', student: 'sample-1', course: 'ce-101' } },
  filter: { en: 'Keep only', fa: 'فقط این‌ها', icon: 'filter', fields: { field: 'status', equals: 'completed' } },
  if: { en: 'Two ways', fa: 'دو راه', icon: 'split', outs: 2, fields: { field: 'accepted', equals: 'true' } },
  set: { en: 'Add a field', fa: 'افزودن فیلد', icon: 'pen', fields: { field: 'note', value: 'checked' } },
  summarize: { en: 'Count by', fa: 'شمارش بر پایهٔ', icon: 'sum', fields: { field: 'status' } },
};
export const kindOf = node => node.type.startsWith(B) ? node.type.slice(B.length) : node.type;
export const typeOf = kind => B + kind;
const pick = (item, path) => String(path).split('.').reduce((v, k) => v?.[k], item);
const targets = (flow, name, out) => (flow.connections[name]?.main?.[out] ?? []).filter(Boolean);

/** Reads a file and returns only what the lab understands. Throws when it is not a workflow. */
export function read(text) {
  let d = typeof text === 'string' ? JSON.parse(text) : text;
  if (Array.isArray(d)) d = d[0];
  if (!d || !Array.isArray(d.nodes) || !d.nodes.length || d.nodes.length > 200) throw new Error('This file is not a workflow');
  const names = new Set(), nodes = d.nodes.map(n => {
    const name = String(n.name ?? '').slice(0, 80);
    if (!name || names.has(name) || typeof n.type !== 'string') throw new Error('This file is not a workflow');
    names.add(name);
    const p = (Array.isArray(n.position) ? n.position : []).map(Number);
    return { id: String(n.id ?? name), name, type: n.type, typeVersion: Number(n.typeVersion) || 1, position: [0, 1].map(i => Number.isFinite(p[i]) ? p[i] : 0), parameters: n.parameters && typeof n.parameters === 'object' ? n.parameters : {} };
  });
  const connections = {};
  for (const [from, c] of Object.entries(d.connections ?? {})) if (names.has(from)) connections[from] = { main: (Array.isArray(c?.main) ? c.main : []).map(l => (Array.isArray(l) ? l : []).filter(t => names.has(t?.node)).map(t => ({ node: t.node, type: 'main', index: 0 }))) };
  return { name: String(d.name ?? 'Workflow').slice(0, 120), nodes, connections, settings: {}, active: false };
}
export function connect(flow, from, out, to) {
  if (from === to || reaches(flow, to, from)) return false;      // no circles: a run must end
  const main = (flow.connections[from] ??= { main: [] }).main;
  while (main.length <= out) main.push([]);
  if (main[out].some(t => t.node === to)) return false;
  main[out].push({ node: to, type: 'main', index: 0 }); return true;
}
function reaches(flow, from, to, seen = new Set()) {
  if (from === to) return true; if (seen.has(from)) return false; seen.add(from);
  return (flow.connections[from]?.main ?? []).flat().some(t => t && reaches(flow, t.node, to, seen));
}
export function remove(flow, name) {
  flow.nodes = flow.nodes.filter(n => n.name !== name); delete flow.connections[name];
  for (const c of Object.values(flow.connections)) c.main = c.main.map(l => l.filter(t => t.node !== name));
}

/** Runs the workflow once. `campus` gives the data and does the tasks; `onStep` hears about every step. */
export async function run(flow, { campus, get = null, now = Date.now, onStep = () => {}, pause = async () => {} }) {
  const start = flow.nodes.find(n => KINDS[kindOf(n)]?.start);
  if (!start) throw new Error('The workflow has no start');
  // the order: a step waits until everything that leads to it has finished
  const before = new Map(flow.nodes.map(n => [n.name, 0])), live = new Set(), stack = [start.name];
  while (stack.length) { const n = stack.pop(); if (live.has(n)) continue; live.add(n); for (const t of (flow.connections[n]?.main ?? []).flat()) if (t) stack.push(t.node); }
  for (const n of live) for (const t of (flow.connections[n]?.main ?? []).flat()) if (t) before.set(t.node, before.get(t.node) + 1);
  const inbox = new Map([[start.name, [{}]]]), ready = [start.name], steps = [], began = now();
  let ran = 0;
  while (ready.length) {
    const name = ready.shift(), node = flow.nodes.find(n => n.name === name), items = inbox.get(name) ?? [], t0 = now();
    ran++;
    onStep({ name, state: 'running' }); await pause();
    let outs;
    try { outs = items.length ? await work(node, items, { campus, get }) : [[]]; }
    catch (e) {
      const step = { name, state: 'error', in: items.length, ms: now() - t0, error: String(e.message).slice(0, 300) };
      steps.push(step); onStep(step);
      return { ok: false, ms: now() - began, at: new Date(began).toISOString(), steps };
    }
    const step = { name, state: items.length ? 'done' : 'empty', in: items.length, out: outs.map(l => l.length), ms: now() - t0, data: outs.map(l => l.slice(0, 20)) };
    steps.push(step); onStep(step);
    (flow.connections[name]?.main ?? []).forEach((list, i) => list.forEach(t => {
      inbox.set(t.node, [...(inbox.get(t.node) ?? []), ...(outs[i] ?? [])]);
      before.set(t.node, before.get(t.node) - 1); if (before.get(t.node) === 0) ready.push(t.node);
    }));
  }
  if (ran < live.size) throw new Error('The workflow goes in a circle');
  return { ok: true, ms: now() - began, at: new Date(began).toISOString(), steps };
}
async function work(node, items, { campus, get }) {
  const p = node.parameters, kind = kindOf(node);
  const same = i => String(pick(i, p.field)) === String(p.equals);
  switch (kind) {
    case 'manualTrigger': case 'scheduleTrigger': return [items];
    case 'httpRequest': {
      const url = String(p.url ?? '');
      if (url.startsWith('campus:')) return [campus.read(url.slice(7))];
      if (!/^https:\/\//.test(url)) throw new Error('Only campus: and https addresses can be read');
      if (!get) throw new Error('No network here');
      const d = await get(url); return [Array.isArray(d) ? d.slice(0, 500) : [d]];
    }
    case 'campusTask': { const out = []; for (const i of items.slice(0, 50)) out.push(await campus.task(p.kind, { ...p, ...i })); return [out]; }
    case 'filter': return [items.filter(same)];
    case 'if': return [items.filter(same), items.filter(i => !same(i))];
    case 'set': return [items.map(i => ({ ...i, [String(p.field).replace(/^(__proto__|constructor|prototype)$/, '_')]: p.value }))];
    case 'summarize': { const n = new Map(); for (const i of items) { const k = String(pick(i, p.field) ?? 'none'); n.set(k, (n.get(k) ?? 0) + 1); } return [[...n].map(([k, count]) => ({ [p.field]: k, count }))]; }
    default: throw new Error(`The lab has no step "${kind}"`);
  }
}
const at = (kind, name, x, y, parameters = {}) => ({ id: name, name, type: typeOf(kind), typeVersion: 1, position: [x, y], parameters: { ...KINDS[kind].fields, ...parameters } });
const chain = (...names) => Object.fromEntries(names.slice(0, -1).map((n, i) => [n, { main: [[{ node: names[i + 1], type: 'main', index: 0 }]] }]));
/** The workflows that ran on the old system, now on the engine of this site. */
export const SAMPLES = [
  { id: 'enrol', name: ['Enrolment', 'ثبت‌نام'], flow: { name: 'Enrolment', nodes: [at('manualTrigger', 'Start', 60, 200), at('httpRequest', 'Students', 270, 200, { url: 'campus:students' }), at('campusTask', 'Registrar', 480, 200, { kind: 'enroll', student: '', course: '' }), at('if', 'Accepted?', 690, 200), at('set', 'Seat given', 910, 110, { field: 'mail', value: 'welcome' }), at('summarize', 'Why not', 910, 300, { field: 'reason' })], connections: { ...chain('Start', 'Students', 'Registrar', 'Accepted?'), 'Accepted?': { main: [[{ node: 'Seat given', type: 'main', index: 0 }], [{ node: 'Why not', type: 'main', index: 0 }]] } } } },
  { id: 'watch', name: ['Task watch', 'پایش کارها'], flow: { name: 'Task watch', nodes: [at('scheduleTrigger', 'Every 30 s', 60, 200), at('httpRequest', 'Events', 290, 200, { url: 'campus:events' }), at('summarize', 'Count by status', 520, 200)], connections: chain('Every 30 s', 'Events', 'Count by status') } },
  { id: 'roles', name: ['State of the agents', 'وضعیت ایجنت‌ها'], flow: { name: 'State of the agents', nodes: [at('manualTrigger', 'Start', 60, 200), at('httpRequest', 'Agents', 290, 200), at('filter', 'Paused only', 520, 200, { field: 'paused', equals: 'true' })], connections: chain('Start', 'Agents', 'Paused only') } },
];
