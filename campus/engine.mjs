// The campus: agents, a task queue, approvals and an event log. Pure logic: the server and the public demo both run this file.
export const POLICY = 'campus/1';
export const AGENTS = [
  ['uni-coord', 'ایجنت ارشد دانشگاه', 'University coordinator', ['report']],
  ['registrar', 'کارشناس آموزش', 'Registrar', ['enroll']],
  ['edu-head', 'مدیر آموزش', 'Head of education', ['appeal']],
  ['ce-head', 'هماهنگی مهندسی کامپیوتر', 'Computer engineering', ['timetable']],
  ['it-head', 'راهبری فناوری اطلاعات', 'IT lead', ['service']],
  ['it-coordinator', 'هماهنگ‌کنندهٔ IT', 'IT coordinator', ['service']],
  ['security-prof', 'استاد هاردنینگ', 'Security professor', ['answer']],
  ['teaching-assistant', 'دستیار آموزشی', 'Teaching assistant', ['answer']],
  ['learning-designer', 'طراح آموزشی', 'Learning designer', ['answer']],
  ['lab-agent', 'متخصص آزمایشگاه', 'Lab specialist', ['service']],
  ['cost-analyst', 'تحلیلگر هزینه', 'Cost analyst', ['report']],
  ['hr-capacity', 'ظرفیت نیروی انسانی', 'Staff capacity', ['timetable']],
].map(([id, fa, en, skills]) => ({ id, fa, en, skills }));
/** Kinds whose result changes a student's record wait for the admin. */
export const NEEDS_APPROVAL = new Set(['appeal']);
export const KINDS = ['enroll', 'appeal', 'timetable', 'report', 'service', 'answer'];

const COURSES = {
  'ce-101': { title: 'مبانی برنامه‌سازی', units: 3, seats: 30, slot: 'sat-8', needs: [] },
  'ce-201': { title: 'ساختمان داده', units: 3, seats: 25, slot: 'sat-10', needs: ['ce-101'] },
  'ce-305': { title: 'ارزیابی سامانه‌ها', units: 3, seats: 2, slot: 'mon-8', needs: ['ce-201'] },
  'ce-310': { title: 'شبکه‌های کامپیوتری', units: 3, seats: 20, slot: 'mon-8', needs: ['ce-101'] },
};

export function createCampus({ state, now = Date.now, id = () => globalThis.crypto.randomUUID(), model = null, probe = null, onEvent = () => {} } = {}) {
  const s = state ?? { agents: {}, tasks: [], events: [], courses: structuredClone(COURSES), enrolled: {} };
  const agent = key => AGENTS.find(a => a.id === key);
  const paused = key => !!s.agents[key]?.paused;

  function log(task, agentId, status, extra = {}) {
    const e = { event_id: id(), occurred_at: new Date(now()).toISOString(), agent_id: agentId, task_id: task.id, kind: task.kind, status, policy_version: POLICY, ...extra };
    s.events.push(e);
    if (s.events.length > 5000) s.events.splice(0, s.events.length - 5000);
    onEvent(e);
    return e;
  }

  function submit({ kind, input = {}, by = 'admin' }) {
    if (!KINDS.includes(kind)) throw Object.assign(new Error('unknown kind'), { code: 400 });
    if (!input || typeof input !== 'object' || Array.isArray(input) || JSON.stringify(input).length > 8000) throw Object.assign(new Error('bad input'), { code: 400 });
    const task = { id: id(), kind, input, by, state: 'queued', created: now() };
    s.tasks.push(task);
    if (s.tasks.length > 2000) { const old = s.tasks.findIndex(t => ['done', 'failed', 'blocked', 'refused'].includes(t.state)); if (old >= 0) s.tasks.splice(old, 1); }
    return task;
  }

  function enroll({ student, course, passed = [] }) {
    const c = s.courses[course];
    if (!student || !c) throw new Error('student or course is unknown');
    const mine = s.enrolled[student] ?? [];
    if (mine.includes(course)) return { accepted: false, reason: 'already enrolled' };
    const missing = c.needs.filter(n => !passed.includes(n));
    if (missing.length) return { accepted: false, reason: `missing prerequisite: ${missing.join(', ')}` };
    if (mine.some(m => s.courses[m].slot === c.slot)) return { accepted: false, reason: 'time conflict' };
    if (Object.values(s.enrolled).filter(l => l.includes(course)).length >= c.seats) return { accepted: false, reason: 'course is full' };
    s.enrolled[student] = [...mine, course];
    return { accepted: true, units: s.enrolled[student].reduce((n, m) => n + s.courses[m].units, 0) };
  }

  const work = {
    enroll: async t => ({ result: enroll(t.input) }),
    appeal: async t => {
      const { student, course, from, to } = t.input;
      if (!student || !s.courses[course] || !(to >= 0 && to <= 20)) throw new Error('student, course and a grade from 0 to 20 are needed');
      return { result: { student, course, from: from ?? null, to } };
    },
    timetable: async () => {
      const slots = {};
      for (const [k, c] of Object.entries(s.courses)) (slots[c.slot] ??= []).push(k);
      return { result: { conflicts: Object.entries(slots).filter(([, l]) => l.length > 1).map(([slot, courses]) => ({ slot, courses })) } };
    },
    report: async () => {
      const ended = s.events.filter(e => ['completed', 'failed', 'blocked'].includes(e.status));
      return { result: { ended: ended.length, completed: ended.filter(e => e.status === 'completed').length, waiting: s.tasks.filter(t => t.state === 'queued').length } };
    },
    service: async t => {
      if (!probe) return { blocked: 'no service checker on this machine' };
      const r = await probe(String(t.input.name || ''));
      if (!r) return { blocked: 'unknown service' };
      if (!r.up) throw new Error(`${r.name} does not answer`);
      return { result: r };
    },
    answer: async (t, a) => {
      if (!model) return { blocked: 'no model is connected' };
      const r = await model(`You are the ${a.en} of a university. Answer briefly, in the language of the question. Say so when you do not know.`, String(t.input.question || ''));
      return { result: { text: r.text }, cost: r.cost, model: r.model };
    },
  };

  let busy = false;
  /** Runs one waiting task. Returns it, or null when nothing can run. */
  async function step() {
    if (busy) return null;
    const task = s.tasks.find(t => t.state === 'queued' && AGENTS.some(a => a.skills.includes(t.kind) && !paused(a.id)));
    if (!task) return null;
    busy = true;
    const able = AGENTS.filter(a => a.skills.includes(task.kind) && !paused(a.id));
    const a = able.sort((x, y) => (s.agents[x.id]?.runs ?? 0) - (s.agents[y.id]?.runs ?? 0))[0];
    const me = (s.agents[a.id] ??= {});
    const start = now();
    Object.assign(task, { state: 'running', agent: a.id, started: start });
    me.runs = (me.runs ?? 0) + 1; me.seen = start;
    const wait_ms = start - task.created;
    try {
      const out = await work[task.kind](task, a);
      const extra = { duration_ms: now() - start, wait_ms, ...(out.cost && { cost: out.cost }), ...(out.model && { model: out.model }) };
      if (out.blocked) { task.state = 'blocked'; task.note = out.blocked; log(task, a.id, 'blocked', { ...extra, note: out.blocked }); }
      else if (NEEDS_APPROVAL.has(task.kind)) { task.state = 'approval'; task.result = out.result; log(task, a.id, 'proposed', extra); }
      else { task.state = 'done'; task.result = out.result; log(task, a.id, 'completed', extra); }
    } catch (e) {
      task.state = 'failed'; task.note = String(e.message).slice(0, 300);
      log(task, a.id, 'failed', { duration_ms: now() - start, wait_ms, note: task.note });
    } finally { task.ended = now(); busy = false; }
    return task;
  }

  function decide(taskId, yes) {
    const task = s.tasks.find(t => t.id === taskId);
    if (task?.state !== 'approval') throw Object.assign(new Error('nothing to decide'), { code: 409 });
    task.state = yes ? 'done' : 'refused';
    log(task, task.agent, yes ? 'completed' : 'cancelled', { approved_by: 'admin', duration_ms: 0 });
    return task;
  }

  function setPaused(key, value) {
    if (!agent(key)) throw Object.assign(new Error('unknown agent'), { code: 404 });
    (s.agents[key] ??= {}).paused = !!value;
    log({ id: `agent:${key}`, kind: 'control' }, key, value ? 'paused' : 'resumed', { by: 'admin' });
  }

  const people = AGENTS.map(a => a);
  const overview = () => ({
    schema: 'campus/v1', policy: POLICY, at: new Date(now()).toISOString(), model: model?.label ?? null,
    agents: people.map(a => ({ ...a, paused: paused(a.id), runs: s.agents[a.id]?.runs ?? 0, seen: s.agents[a.id]?.seen ?? null, working: s.tasks.some(t => t.state === 'running' && t.agent === a.id) })),
    queue: Object.fromEntries(['queued', 'running', 'approval', 'done', 'failed', 'blocked', 'refused'].map(k => [k, s.tasks.filter(t => t.state === k).length])),
    oldest_wait_ms: Math.max(0, ...s.tasks.filter(t => t.state === 'queued').map(t => now() - t.created)),
  });
  /** Events after the given event id. An id that is no longer kept returns everything we have. */
  const eventsAfter = (after, limit = 500) => { const i = after ? s.events.findIndex(e => e.event_id === after) : -1; return s.events.slice(i + 1).slice(0, limit); };
  return { state: s, submit, step, decide, setPaused, overview, eventsAfter, tasks: (n = 50) => s.tasks.slice(-n).reverse() };
}

/** Made-up student requests for a demonstration. Every one is marked, so it can never pass for a real person. */
export function sampleDay(random = Math.random, n = 12) {
  const pick = l => l[Math.floor(random() * l.length)], courses = Object.keys(COURSES);
  return Array.from({ length: n }, (_, i) => {
    const student = `sample-${1 + Math.floor(random() * 40)}`, course = pick(courses), r = random();
    if (r < 0.62) return { kind: 'enroll', input: { student, course, passed: random() < 0.8 ? COURSES[course].needs : [] }, by: 'sample' };
    if (r < 0.74) return { kind: 'appeal', input: { student, course, from: 9 + (i % 4), to: 12 + (i % 6) }, by: 'sample' };
    if (r < 0.84) return { kind: 'timetable', input: {}, by: 'sample' };
    if (r < 0.93) return { kind: 'report', input: {}, by: 'sample' };
    return { kind: 'service', input: { name: pick(['n8n', 'moodle']) }, by: 'sample' };
  });
}
