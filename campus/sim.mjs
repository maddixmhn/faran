// One term of the university, with a behaviour model for every student and every member of staff.
// Same seed, same term. People are made up; nothing here is a language model and nothing leaves this computer.
import { UNITS, GROUPS, WORK, WEEKLY } from './university.mjs';

export const WEEKS = 18, STEP = 15; // minutes
const HOUR = 60, DAY = 24 * HOUR, WEEK = 7 * DAY;
export const TERM = WEEKS * WEEK;
export const START = Date.UTC(2026, 8, 19); // a Saturday
export const phase = t => { const w = Math.floor(t / WEEK); return w < 2 ? 'enrolment' : w < 8 ? 'classes' : w < 9 ? 'midterm' : w < 15 ? 'classes' : w < 17 ? 'finals' : 'results'; };
/** Offices work Saturday to Wednesday, 8 to 16. The learning portal also has people until 22, every day. */
export const open = (t, unit) => { const d = Math.floor(t / DAY) % 7, h = (t % DAY) / HOUR; return unit === 'virtual-portal' || unit === 'teacher' ? h >= 8 && h < 22 : d < 5 && h >= 8 && h < 16; };

/** Open minutes from the start of the term to t, so that nobody is called late because of a weekend. */
export const worked = (t, unit) => {
  const all = unit === 'virtual-portal' || unit === 'teacher', day = Math.floor(t / DAY), today = Math.max(0, Math.min((all ? 22 : 16) * HOUR, t % DAY) - 8 * HOUR);
  return all ? day * 14 * HOUR + today : (Math.floor(day / 7) * 5 + Math.min(5, day % 7)) * 8 * HOUR + (day % 7 < 5 ? today : 0);
};
/** The hours in WORK are calendar hours; here they become open hours. */
const allowed = (kind, unit) => WORK[kind][4] * HOUR * (unit === 'virtual-portal' || unit === 'teacher' ? 14 : 8) / 24;

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function createUniversity({ students: size = 2000, seed = 1404, weak = 6, pressure = 1, onEvent = () => {} } = {}) {
  if (!Number.isInteger(size) || size < 50 || size > 5000) throw new Error('students must be from 50 to 5000');
  if (!(pressure >= 0.5 && pressure <= 6)) throw new Error('pressure must be from 0.5 to 6');
  // Keep exogenous student demand independent of staffing, faults and service outcomes.
  const staffRandom = rng(seed ^ 0x243f6a88), weakRandom = rng(seed ^ 0x85a308d3);
  const r = rng(seed ^ 0x13198a2e), serviceRandom = rng(seed ^ 0x03707344);
  const outcomeRandom = rng(seed ^ 0xa4093822), gradeRandom = rng(seed ^ 0x299f31d0);
  const pick = l => l[Math.floor(r() * l.length)];
  const normal = random => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const spread = (mean, s, random) => mean * Math.exp(s * normal(random) - s * s / 2); // lognormal around the mean

  // ---- staff
  const staff = [], desks = new Map();
  const hire = (desk, unit, fa, en) => {
    const list = desks.get(desk) ?? desks.set(desk, { desk, unit, waiting: [], staff: [], waits: [], late: 0, ended: 0 }).get(desk);
    const a = { id: `${desk.replace(/[:]/g, '-')}-${list.staff.length + 1}`, desk, unit, fa: `${fa} ${list.staff.length + 1}`, en: `${en} ${list.staff.length + 1}`, pace: spread(1, 0.12, staffRandom), slip: 0.015 + staffRandom() * 0.02, busyUntil: 0, job: null, paused: false, done: 0, failed: 0, busy: 0, open: 0, ratio: 0 };
    list.staff.push(a); staff.push(a); return a;
  };
  for (const u of UNITS) for (let i = 0; i < u.staff; i++) hire(u.id, u.id, u.fa, u.en);
  const programs = [], courses = [];
  for (const g of GROUPS) {
    hire(`head:${g.id}`, 'academic-groups', `مدیر گروه ${g.fa}`, `${g.en} group manager`);
    g.programs.forEach((fa, i) => { programs.push({ id: `${g.id}-${i + 1}`, group: g.id, fa }); hire(`lead:${g.id}-${i + 1}`, 'academic-groups', `سرپرست رشتهٔ ${fa}`, `${g.en} programme ${i + 1} lead`); });
    const teachers = Math.max(3, Math.round(size * g.share / 28));
    for (let i = 0; i < teachers; i++) hire(`teacher:${g.id}`, 'academic-groups', `استاد ${g.fa}`, `${g.en} lecturer`);
    g.courses.forEach((fa, i) => courses.push({ id: `${g.id}-c${i + 1}`, group: g.id, fa, students: 0 }));
  }
  // Some people are weak on purpose. The evaluator is not told who; the admin can compare its findings with this list.
  const planted = [], crowd = staff.filter(a => desks.get(a.desk).staff.length >= 4);
  while (planted.length < Math.min(weak, crowd.length)) {
    const a = crowd[Math.floor(weakRandom() * crowd.length)]; if (planted.some(p => p.id === a.id)) continue;
    const how = planted.length % 2 ? 'slips' : 'slow';
    if (how === 'slow') a.pace *= 2.4; else a.slip = 0.24;
    planted.push({ id: a.id, how });
  }

  // ---- students, and what each of them will ask for during the term
  const plan = [], people = [];
  const ask = (t, s, kind) => {
    const n = kind === 'leave' ? 1 : Math.floor(pressure) + (r() < pressure % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) plan.push([Math.max(0, Math.min(TERM - 1, t + (i ? (r() - 0.5) * 2 * DAY : 0))), s, kind]);
  };
  const daytime = day => day * DAY + (9 + r() * 12) * HOUR;
  for (let i = 0; i < size; i++) {
    let x = r(), g = GROUPS[0]; for (const k of GROUPS) { g = k; if ((x -= k.share) < 0) break; }
    const p = pick(programs.filter(q => q.group === g.id)), graduate = r() < 0.3, fresh = r() < 0.25;
    const s = { id: `student-${String(i + 1).padStart(4, '0')}`, group: g.id, program: p.id, graduate, effort: Math.min(1, Math.max(0.1, 0.62 + 0.2 * normal(r))), patience: 24 + r() * 96, money: r(), mood: 1, courses: [], waits: 0, asked: 0, answered: 0, late: 0, left: false, grade: null };
    const mine = courses.filter(c => c.group === g.id), n = graduate ? 3 : 4 + Math.floor(r() * 3);
    while (s.courses.length < n) { const c = pick(mine); if (!s.courses.includes(c.id)) { s.courses.push(c.id); c.students++; } }
    people.push(s);
    if (fresh) ask(daytime(r() * 5), i, 'documents');
    ask(daytime(1 + r() * r() * 10), i, 'enroll'); if (r() < 0.12) ask(daytime(1 + r() * 9), i, 'waiver');
    ask(daytime(1 + r() * 14), i, s.money < 0.35 ? 'instalment' : 'tuition'); if (s.money < 0.35) ask(daytime(50 + r() * 14), i, 'tuition');
    for (let w = 2; w < 15; w++) {
      if (r() < 0.05 + (w < 4 ? 0.08 : 0)) ask(daytime(w * 7 + r() * 7), i, 'login');
      if (r() < 0.22 * s.effort + 0.05) ask(daytime(w * 7 + r() * 7), i, 'question');
      if (w % 3 === 0 && r() < s.effort + 0.2) ask(daytime(w * 7 + r() * 7), i, 'assignment');
      if (r() < 0.006) ask(daytime(w * 7 + r() * 7), i, 'content');
    }
    if (r() < 0.95) ask(daytime(56 + r() * 7), i, 'midterm');
    ask(daytime(98 + r() * 6), i, 'seat');
    for (let k = 0; k < Math.min(3, n); k++) ask(daytime(105 + r() * 13), i, 'exam');
    for (const [kind, chance, from, days] of [['certificate', 0.35, 10, 95], ['welfare', 0.12, 14, 80], ['club', 0.1, 14, 40], ['leave', 0.025, 20, 70], ['paper', graduate ? 0.12 : 0.02, 20, 90], ['workshop', 0.05, 20, 80], ['internship', graduate ? 0.03 : 0.08, 20, 80], ['short', 0.06, 7, 100], ['abroad', 0.012, 7, 100], ['conduct', 0.004, 14, 100], ['thesis', graduate ? 0.4 : 0, 21, 75]])
      if (r() < chance) ask(daytime(from + r() * days), i, kind);
  }
  for (const [kind, n] of Object.entries(WEEKLY)) for (let w = 0; w < WEEKS; w++) { const k = Math.floor(n) + (r() < n % 1 ? 1 : 0); for (let i = 0; i < k; i++) ask(w * WEEK + Math.floor(r() * 5) * DAY + (8 + r() * 7) * HOUR, -1, kind); }
  plan.sort((a, b) => a[0] - b[0]);

  // ---- running
  const kinds = {}, events = [], history = [], total = { asked: 0, ended: 0, failed: 0, late: 0, complaints: 0 };
  let t = 0, next = 0, serial = 0, graded = false;
  const eventIndex = new Map(), changed = new Set();
  // At most one pending completion per member of staff.
  const pending = [];
  function enqueue(kind, s, at, again = 0) {
    const who = s >= 0 ? people[s] : null; if (who?.left) return;
    const place = WORK[kind][0];
    const desk = place === 'teacher' ? `teacher:${who.group}` : place === 'head' ? `head:${who.group}` : place === 'lead' ? `lead:${who.program}` : place;
    desks.get(desk).waiting.push({ id: `t${++serial}`, kind, s, at, again }); changed.add(desks.get(desk));
    (kinds[kind] ??= { asked: 0, ended: 0, late: 0, wait: 0 }).asked++; total.asked++; if (who) who.asked++;
  }
  function finish(a, d, j, begin, length) {
    const place = d.desk.startsWith('teacher') ? 'teacher' : d.unit, end = begin + length, w = WORK[j.kind], k = kinds[j.kind], bad = outcomeRandom() < a.slip;
    const wait = Math.max(0, worked(begin, place) - worked(j.at, place)), limit = allowed(j.kind, place);
    const waitMs = Math.round(wait * 60000), durationMs = Math.round(length * 60000), allowedMs = Math.round(limit * 60000);
    const late = waitMs + durationMs > allowedMs;
    a.ratio += length / w[3]; bad ? a.failed++ : a.done++;
    d.ended++; d.waits.push(waitMs / 60000); d.quantiles = null;
    k.ended++; k.wait += wait; total.ended++; if (bad) total.failed++; if (late) { d.late++; k.late++; total.late++; }
    const e = { event_id: `s${seed}-${j.id}`, occurred_at: new Date(START + end * 60000).toISOString(), agent_id: a.id, task_id: j.id, kind: j.kind, unit: a.unit, status: bad ? 'failed' : 'completed', policy_version: 'campus/2', duration_ms: durationMs, wait_ms: waitMs, allowed_ms: allowedMs, usual_ms: w[3] * 60000, source: 'simulation' };
    eventIndex.set(e.event_id, events.length); events.push(e); onEvent(e);
    const s = j.s >= 0 ? people[j.s] : null;
    if (s) {
      s.answered++; s.waits += wait; s.mood += 0.02;
      if (late) { s.late++; s.mood -= 0.12; }
      if (bad) { s.mood -= 0.1; if (j.again < 2) enqueue(j.kind, j.s, end, j.again + 1); }
      else if (j.kind === 'leave') s.left = true;
      else if (j.kind === 'exam' && outcomeRandom() < 0.05) enqueue('appeal', j.s, end);
      if (late && j.kind !== 'complaint' && wait / HOUR > s.patience / 3 && outcomeRandom() < 0.35) { total.complaints++; enqueue('complaint', j.s, end); }
      s.mood = Math.max(0, Math.min(1, s.mood));
    }
  }
  const placeOf = d => d.desk.startsWith('teacher') ? 'teacher' : d.unit;
  // Dispatch only at the simulated clock. Finishing and its effects occur later,
  // in timestamp order, including completions after an office closes.
  function dispatch(d) {
    if (!open(t, placeOf(d))) return;
    while (d.waiting.length) {
      const a = d.staff.filter(a => !a.paused && !a.job).sort((x, y) => x.busyUntil - y.busyUntil)[0];
      if (!a) break;
      const j = d.waiting.shift(), begin = t, length = Math.max(1, spread(WORK[j.kind][3], 0.35, serviceRandom) * a.pace);
      a.busyUntil = begin + length; a.job = { ...j, begin, length };
      pending.push({ a, d, end: a.busyUntil });
    }
  }
  function advance(minutes = STEP) {
    if (!Number.isFinite(minutes) || minutes < 0) throw new Error('minutes must be nonnegative');
    // Keep the existing 15-minute arrival grid and public step behavior.
    const end = Math.min(TERM, t + Math.ceil(minutes / STEP) * STEP);
    while (t < end) {
      const boundary = t + STEP;
      while (next < plan.length && plan[next][0] <= t) { const [at, s, kind] = plan[next++]; enqueue(kind, s, at); }
      for (const d of desks.values()) {
        if (open(t, placeOf(d))) for (const a of d.staff) a.open += a.paused ? Math.max(0, Math.min(STEP, a.busyUntil - t)) : STEP;
        dispatch(d);
      }
      changed.clear();
      // Stable tie-break by dispatch order. Process all simultaneous finishes
      // before starting any work triggered by them.
      while (pending.length) {
        pending.sort((x, y) => x.end - y.end);
        if (pending[0].end > boundary) break;
        t = pending[0].end;
        do {
          const { a, d } = pending.shift(), j = a.job;
          a.job = null;
          a.busy += worked(t, placeOf(d)) - worked(j.begin, placeOf(d));
          finish(a, d, j, j.begin, j.length); changed.add(d);
        } while (pending[0]?.end === t);
        if (t < boundary) for (const d of changed) dispatch(d);
        changed.clear();
      }
      t = boundary;
      if (t % DAY === 0) history.push({ day: t / DAY, waiting: [...desks.values()].reduce((n, d) => n + d.waiting.length, 0), ended: total.ended, late: total.late });
    }
    if (t >= TERM && !graded) { graded = true; for (const s of people) if (!s.left) { const delay = s.asked ? s.late / s.asked : 0; s.grade = Math.round(Math.max(0, Math.min(20, 9 + 9 * s.effort + 1.4 * normal(gradeRandom) - 4 * delay)) * 4) / 4; } }
    return t < TERM;
  }

  const quantiles = d => d.quantiles ??= (() => {
    const values = [...d.waits].sort((a, b) => a - b);
    const at = q => values.length ? values[Math.ceil(q * values.length) - 1] : null;
    return [at(0.5), at(0.95)];
  })();
  const busy = a => a.busy + (a.job ? worked(t, placeOf(desks.get(a.desk))) - worked(a.job.begin, placeOf(desks.get(a.desk))) : 0);
  const agentView = a => ({ id: a.id, unit: a.unit, desk: a.desk, fa: a.fa, en: a.en, paused: a.paused, working: a.job?.kind ?? null, done: a.done, failed: a.failed, load: a.open ? busy(a) / a.open : 0, pace: a.done + a.failed ? a.ratio / (a.done + a.failed) : null });
  const deskView = d => ({ desk: d.desk, unit: d.unit, staff: d.staff.length, active: d.staff.filter(a => !a.paused).length, waiting: d.waiting.length, inFlight: d.staff.filter(a => a.job).length, ended: d.ended, late: d.late, wait50: quantiles(d)[0], wait95: quantiles(d)[1], oldest: d.waiting.length ? t - d.waiting[0].at : 0, load: d.staff.reduce((n, a) => n + busy(a), 0) / Math.max(1, d.staff.reduce((n, a) => n + a.open, 0)) });
  const overview = () => ({ schema: 'university/v1', measurement_version: 'campus/2', source: 'simulation', seed, students: size, staff: staff.length, minute: t, term: TERM, at: new Date(START + t * 60000).toISOString(), week: Math.min(WEEKS, Math.floor(t / WEEK) + 1), phase: phase(Math.min(t, TERM - 1)), over: t >= TERM, total: { ...total }, inFlight: pending.length, mood: people.reduce((n, s) => n + s.mood, 0) / size, left: people.filter(s => s.left).length, desks: [...desks.values()].map(deskView), agents: staff.map(agentView), history });
  return {
    advance, overview, events, people, courses, programs, planted: () => planted.map(p => ({ ...p })),
    eventsAfter: (after, limit = 1000) => { const start = (eventIndex.get(after) ?? -1) + 1; return events.slice(start, start + limit); },
    student: id => people.find(s => s.id === id) ?? null,
    pause(id, value) { const a = staff.find(x => x.id === id); if (!a) throw Object.assign(new Error('unknown agent'), { code: 404 }); a.paused = !!value; },
    hire(desk) { const d = desks.get(desk); if (!d) throw Object.assign(new Error('unknown desk'), { code: 404 }); if (d.staff.length >= 60) throw Object.assign(new Error('this desk is full'), { code: 409 }); const a = d.staff[0]; return agentView(hire(desk, d.unit, a.fa.replace(/ \d+$/, ''), a.en.replace(/ \d+$/, ''))); },
    get time() { return t; },
  };
}
