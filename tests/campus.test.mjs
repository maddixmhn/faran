import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createCampus, sampleDay } from '../campus/engine.mjs';
import { start } from '../campus/server.mjs';

const all = async c => { while (await c.step()); };
test('enrolment follows prerequisites, seats and time', async () => {
  const c = createCampus(), add = (student, course, passed) => c.submit({ kind: 'enroll', input: { student, course, passed } });
  const t = [add('a', 'ce-305', []), add('a', 'ce-305', ['ce-201']), add('a', 'ce-310', ['ce-101']), add('b', 'ce-305', ['ce-201']), add('c', 'ce-305', ['ce-201'])];
  await all(c);
  assert.deepEqual(t.map(x => x.result.accepted ? 'yes' : x.result.reason), ['missing prerequisite: ce-201', 'yes', 'time conflict', 'yes', 'course is full']);
});
test('a grade change waits for the admin and is decided once', async () => {
  const c = createCampus(), t = c.submit({ kind: 'appeal', input: { student: 'a', course: 'ce-101', to: 15 } });
  await all(c); assert.equal(t.state, 'approval');
  assert.ok(!c.state.events.some(e => e.status === 'completed'));
  c.decide(t.id, false); assert.equal(t.state, 'refused');
  assert.throws(() => c.decide(t.id, true), /nothing to decide/);
});
test('a paused agent gets no work', async () => {
  const c = createCampus(); c.setPaused('registrar', true);
  const t = c.submit({ kind: 'enroll', input: { student: 'a', course: 'ce-101' } });
  assert.equal(await c.step(), null); assert.equal(t.state, 'queued');
  c.setPaused('registrar', false); await all(c); assert.equal(t.state, 'done');
});
test('without a model a question is blocked, not answered', async () => {
  const c = createCampus(), t = c.submit({ kind: 'answer', input: { question: 'x' } });
  await all(c); assert.equal(t.state, 'blocked'); assert.equal(t.result, undefined);
});
test('sample requests are marked as made up', () => { for (const t of sampleDay()) { assert.equal(t.by, 'sample'); if (t.input.student) assert.match(t.input.student, /^sample-/); } });

test('server: roles, fixed actions, MCP and restart', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'campus-')); const ran = [];
  const opts = { dir, port: 0, env: {}, tick: 10, run: (f, a, o, cb) => { ran.push(f); cb(null, 'fine', ''); } };
  let c = await start(opts);
  const call = async (key, method, url, body, headers = {}) => { const r = await fetch(`http://127.0.0.1:${c.port}${url}`, { method, headers: { ...(key && { authorization: `Bearer ${key}` }), ...headers }, body: body && JSON.stringify(body) }); return { s: r.status, h: r.headers, j: await r.json().catch(() => null) }; };
  try {
    if (process.platform !== 'win32') assert.equal((await stat(c.keyFile)).mode & 0o777, 0o600);
    assert.equal((await call('', 'GET', '/api/overview')).s, 401);
    assert.equal((await call('admin', 'GET', '/api/overview')).s, 401);
    assert.equal((await call(c.keys.monitor, 'GET', '/api/overview')).j.role, 'monitor');
    for (const u of ['/api/tasks', '/api/agent', '/api/decide', '/api/actions', '/api/sample']) assert.equal((await call(c.keys.monitor, 'POST', u, { id: 'docker-status' })).s, 403, u);
    assert.equal((await call(c.keys.admin, 'POST', '/api/actions', { id: 'rm -rf /' })).s, 404);
    assert.equal((await call(c.keys.admin, 'POST', '/api/actions', { id: '__proto__' })).s, 404);
    assert.equal((await call(c.keys.admin, 'POST', '/api/actions', { id: 'docker-status' })).j.output, 'fine'); assert.deepEqual(ran, ['docker']);
    assert.equal((await call(c.keys.monitor, 'GET', '/api/health', null, { origin: 'https://evil.example' })).h.get('access-control-allow-origin'), null);
    assert.equal((await call(c.keys.monitor, 'GET', '/api/health', null, { origin: 'https://sievert-eval.vercel.app' })).h.get('access-control-allow-origin'), 'https://sievert-eval.vercel.app');
    await call(c.keys.admin, 'POST', '/api/tasks', { kind: 'enroll', input: { student: 'a', course: 'ce-101' } });
    await new Promise(r => setTimeout(r, 120));
    const m = await call(c.keys.monitor, 'POST', '/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'campus_events', arguments: {} } });
    const ev = JSON.parse(m.j.result.content[0].text); assert.equal(ev.at(-1).status, 'completed');
    assert.equal((await call(c.keys.monitor, 'GET', `/api/events?after=${ev.at(-1).event_id}`)).j.events.length, 0);
    const key = c.keys.monitor; await c.close(); c = await start(opts);
    assert.equal(c.keys.monitor, key); assert.equal((await call(key, 'GET', '/api/events')).j.events.length, ev.length);
    for (let i = 0; i < 31; i++) await call('wrong', 'GET', '/api/overview');
    assert.equal((await call('wrong', 'GET', '/api/overview')).s, 429);
  } finally { await c.close(); await rm(dir, { recursive: true }); }
});

import { createUniversity, TERM, START, STEP, worked } from '../campus/sim.mjs';
import { UNITS, WORK, GROUPS } from '../campus/university.mjs';
test('every box of the chart has work, and every parent exists', () => {
  const ids = new Set(UNITS.map(u => u.id)); assert.equal(ids.size, 30);
  for (const u of UNITS) { assert.ok(u.parent === null || ids.has(u.parent), u.id); if (u.staff) assert.ok(Object.values(WORK).some(w => w[0] === u.id), u.id); }
  assert.ok(Math.abs(GROUPS.reduce((n, g) => n + g.share, 0) - 1) < 1e-9);
});
test('a term with 2000 students: nothing is lost and the same seed gives the same term', () => {
  const run = () => { const u = createUniversity({ students: 2000 }); u.advance(TERM); return u; }, a = run(), b = run(), o = a.overview();
  assert.deepEqual(a.overview(), b.overview());
  assert.equal(o.students, 2000); assert.ok(o.staff > 100);
  assert.equal(o.total.asked, o.total.ended + o.inFlight + o.desks.reduce((n, d) => n + d.waiting, 0));
  assert.equal(o.total.ended, o.agents.reduce((n, x) => n + x.done + x.failed, 0));
  for (const x of o.agents) assert.ok(x.load <= 1.1, `${x.id} ${x.load}`);
  assert.ok(!JSON.stringify(o).includes('slip'), 'the overview must not tell who is weak');
  for (const s of a.people) if (!s.left) assert.ok(s.grade >= 0 && s.grade <= 20);
});
test('more pressure makes waiting worse, more staff makes it better', () => {
  const late = (pressure, extra) => { const u = createUniversity({ pressure }); for (let i = 0; i < extra; i++) u.hire('academic-operations'); u.advance(TERM); const d = u.overview().desks.find(x => x.desk === 'academic-operations'); return d.late / d.ended; };
  const a = late(1, 0), b = late(3, 0), c = late(3, 10); assert.ok(b > a, `${b} > ${a}`); assert.ok(c < b, `${c} < ${b}`);
});
test('weekends do not count as delay', () => { const fri = 6 * 1440 + 600; assert.equal(worked(fri, 'finance-office'), 5 * 480); assert.equal(worked(7 * 1440 + 540, 'finance-office') - worked(4 * 1440 + 900, 'finance-office'), 120); });
test('bad settings are refused', () => { for (const o of [{ students: 10 }, { students: 1e6 }, { pressure: 99 }]) assert.throws(() => createUniversity(o)); });
test('university over the server: the monitor looks, the admin runs', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'uni-')), c = await start({ dir, port: 0, env: {}, tick: 1000 });
  const call = (key, method, body) => fetch(`http://127.0.0.1:${c.port}/api/university`, { method, headers: { authorization: `Bearer ${key}` }, body: body && JSON.stringify(body) });
  try {
    assert.equal((await call(c.keys.monitor, 'POST', { do: 'start' })).status, 403);
    assert.equal((await call(c.keys.monitor, 'POST', { do: 'planted' })).status, 403);
    assert.equal((await call(c.keys.admin, 'POST', { do: 'start', students: 7 })).status, 400);
    assert.equal((await call(c.keys.admin, 'POST', { do: 'start', students: 500 })).status, 200);
    assert.equal((await call(c.keys.admin, 'POST', { do: 'speed', value: 2880 })).status, 200);
    await new Promise(r => setTimeout(r, 700));
    const o = await (await call(c.keys.monitor, 'GET')).json(); assert.ok(o.minute > 0 && o.students === 500);
  } finally { await c.close(); await rm(dir, { recursive: true }); }
});

test('synthetic term event stream is chronological, complete and has exact term-wide quantiles', () => {
  let u, last = -Infinity, n = 0;
  u = createUniversity({ students: 2000, seed: 1404, onEvent(e) {
    const at = Date.parse(e.occurred_at);
    assert.ok(at >= last, e.event_id);
    assert.ok(at <= START + u.time * 60000 + 1, 'no future completion');
    last = at; n++;
  } });
  u.advance(TERM);
  const o = u.overview(), byAgent = new Map(o.agents.map(a => [a.id, a.desk])), waits = new Map();
  assert.ok(n > 5000); assert.equal(n, o.total.ended); assert.equal(n, u.events.length);
  const all = []; let cursor;
  for (;;) {
    const page = u.eventsAfter(cursor, 1000);
    if (!page.length) break;
    all.push(...page);
    cursor = page.at(-1).event_id;
  }
  assert.deepEqual(all, u.events);
  assert.equal(new Set(all.map(e => e.event_id)).size, n);
  assert.ok(all.every(e => e.policy_version === 'campus/2'));
  assert.equal(o.measurement_version, 'campus/2');
  assert.equal(o.total.late, all.filter(e => e.wait_ms + e.duration_ms > e.allowed_ms).length);
  assert.equal(o.total.failed, all.filter(e => e.status === 'failed').length);
  for (const e of all) {
    const desk = byAgent.get(e.agent_id);
    if (!waits.has(desk)) waits.set(desk, []);
    waits.get(desk).push(e.wait_ms / 60000);
  }
  for (const d of o.desks) {
    const samples = (waits.get(d.desk) || []).sort((a,b) => a-b);
    assert.equal(d.ended, samples.length);
    for (const [key, q] of [['wait50', .5], ['wait95', .95]])
      assert.equal(d[key], samples.length ? samples[Math.ceil(q * samples.length)-1] : null, d.desk + ' ' + key);
  }
});
test('in-flight work is not a completion, and snapshot conservation holds throughout a term', () => {
  const u = createUniversity({ students: 50, seed: 1404 });
  let sawInFlight = false;
  for (let i = 0; i < 400; i++) {
    u.advance(STEP); const o = u.overview();
    sawInFlight ||= o.inFlight > 0;
    assert.equal(o.inFlight, o.agents.filter(a => a.working !== null).length);
    assert.equal(o.total.asked, o.total.ended + o.inFlight + o.desks.reduce((n,d) => n + d.waiting, 0));
    assert.equal(o.total.ended, u.events.length);
    assert.equal(o.total.ended, o.agents.reduce((n,a) => n + a.done + a.failed, 0));
    assert.ok(o.agents.every(a => a.load >= 0 && a.load <= 1 + 1e-9));
  }
  assert.ok(sawInFlight);
});
test('staff fault planting cannot alter exogenous synthetic student traits or courses', () => {
  const opts = { students: 50, seed: 1404 };
  const a = createUniversity({ ...opts, weak: 0 }), b = createUniversity({ ...opts, weak: 6 });
  assert.notDeepEqual(a.planted(), b.planted());
  assert.deepEqual(a.people, b.people); assert.deepEqual(a.courses, b.courses);
});
test('batching advance calls preserves same seeded event stream and final measurements', () => {
  const opts = {students: 50, seed: 1404}, a = createUniversity(opts), b = createUniversity(opts);
  a.advance(TERM);
  while (b.advance(1440)) {}
  assert.deepEqual(a.events,b.events); assert.deepEqual(a.overview(), b.overview());
  const once = structuredClone(a.people);
  a.advance(STEP); assert.deepEqual(a.people, once);
});

test('pausing a busy synthetic agent completes its current job but prevents another dispatch', () => {
  const u = createUniversity({ students: 50, seed: 1404 });
  let o, a;
  for (let i=0; i<400 && !a; i++) {
    u.advance(STEP); o = u.overview(); a = o.agents.find(x => x.working);
  }
  assert.ok(a, 'fixture has an in-flight agent');
  u.pause(a.id, true); u.advance(1440);
  const b = u.overview().agents.find(x => x.id === a.id);
  assert.equal(b.working, null); assert.equal(b.done + b.failed, a.done + a.failed + 1);
  assert.ok(b.load <= 1 + 1e-9);
});
