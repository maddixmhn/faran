// node campus/server.mjs    The campus on one computer: API, MCP and the admin console. No packages to install.
import { createServer } from 'node:http';
import { readFile, writeFile, rename, mkdir, chmod } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createCampus, sampleDay, AGENTS } from './engine.mjs';
import { createUniversity } from './sim.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.dirname(HERE);
const hash = v => createHash('sha256').update(String(v)).digest();
const same = (a, b) => timingSafeEqual(hash(a), hash(b));

/** The only things a button can start. Names come from this table, never from the request. */
const compose = (...rest) => ['docker', ['compose', '--env-file', '.env', '-f', 'compose.yaml', '-f', 'compose.local.yaml', ...rest]];
const ps = file => ['powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(REPO, 'infra/workflow/scripts', file)]];
const win = process.platform === 'win32';
export const ACTIONS = {
  'docker-status': { fa: 'وضعیت کانتینرها', en: 'Container status', run: ['docker', ['ps', '--format', '{{.Names}}\t{{.Status}}']] },
  'workflow-start': { fa: 'روشن کردن گردش کار', en: 'Start workflows', run: win ? ps('start-local-runtime.ps1') : compose('up', '-d', 'n8n', 'n8n-db') },
  'workflow-stop': { fa: 'خاموش کردن گردش کار', en: 'Stop workflows', run: compose('stop', 'n8n', 'n8n-db') },
  ...(win && { 'lms-start': { fa: 'روشن کردن Moodle', en: 'Start Moodle', run: ps('start-local-lms.ps1') }, backup: { fa: 'پشتیبان‌گیری', en: 'Back up', run: ps('backup-local-runtime.ps1') } }),
};
const SERVICES = { n8n: 'http://127.0.0.1:5678/healthz', moodle: 'http://127.0.0.1:8080/login/index.php' };

export async function start({ dir = path.join(HERE, 'data'), port = Number(process.env.CAMPUS_PORT || 4600), host = process.env.CAMPUS_HOST || '127.0.0.1', env = process.env, tick = 1000, run = execFile } = {}) {
  await mkdir(dir, { recursive: true });
  const keyFile = path.join(dir, 'keys.json'), stateFile = path.join(dir, 'state.json');
  let fresh = false;
  if (!existsSync(keyFile)) { fresh = true; await writeFile(keyFile, JSON.stringify({ admin: randomBytes(24).toString('base64url'), monitor: randomBytes(24).toString('base64url') }), { mode: 0o600 }); await chmod(keyFile, 0o600); }
  const keys = JSON.parse(readFileSync(keyFile, 'utf8'));
  let state; try { state = JSON.parse(readFileSync(stateFile, 'utf8')); } catch (e) { if (existsSync(stateFile)) throw new Error(`${stateFile} is damaged; move it away to start clean`); }
  for (const t of state?.tasks ?? []) if (t.state === 'running') t.state = 'queued'; // the computer was switched off in the middle

  const url = env.CAMPUS_MODEL_URL?.replace(/\/$/, '');
  const model = url && Object.assign(async (system, user) => {
    const r = await fetch(`${url}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(120000), headers: { 'content-type': 'application/json', ...(env.CAMPUS_MODEL_KEY && { authorization: `Bearer ${env.CAMPUS_MODEL_KEY}` }) }, body: JSON.stringify({ model: env.CAMPUS_MODEL, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) });
    if (!r.ok) throw new Error(`the model answered ${r.status}`);
    const j = await r.json(); return { text: String(j.choices?.[0]?.message?.content ?? ''), model: env.CAMPUS_MODEL };
  }, { label: env.CAMPUS_MODEL });
  const probe = async name => { if (!Object.hasOwn(SERVICES, name)) return null; try { const r = await fetch(SERVICES[name], { signal: AbortSignal.timeout(3000), redirect: 'manual' }); return { name, up: r.status < 500 }; } catch { return { name, up: false }; } };
  const campus = createCampus({ state, model: model || null, probe });

  let writing = Promise.resolve();
  const save = () => (writing = writing.then(async () => { const tmp = stateFile + '.new'; await writeFile(tmp, JSON.stringify(campus.state), { mode: 0o600 }); await rename(tmp, stateFile); }));
  const timer = setInterval(async () => { if (await campus.step()) await save(); }, tick);

  // The simulated university. It lives in memory and starts again from its seed; the real tasks above are kept on disk.
  let uni = null, uniSpeed = 0, uniSettings = null;
  const university = {
    view: () => uni ? { ...uni.overview(), speed: uniSpeed, settings: uniSettings } : { source: 'simulation', off: true },
    control(b) {
      const bad = m => { throw Object.assign(new Error(m), { code: 400 }); };
      if (b.do === 'start') { try { const o = { students: b.students ?? 2000, seed: b.seed ?? 1404, pressure: b.pressure ?? 1 }; if (!Number.isInteger(o.seed)) bad('seed must be a whole number'); uni = createUniversity(o); uniSettings = o; uniSpeed = 60; } catch (e) { bad(e.message); } }
      else if (!uni) bad('start the simulation first');
      else if (b.do === 'speed') { if (!(b.value >= 0 && b.value <= 2880)) bad('speed is 0 to 2880 minutes a second'); uniSpeed = b.value; }
      else if (b.do === 'pause') uni.pause(b.id, b.paused === true);
      else if (b.do === 'hire') uni.hire(b.desk);
      else if (b.do === 'planted') return { planted: uni.planted() };
      else bad('unknown command');
      return { ok: true };
    },
  };
  let owed = 0;
  const uniTimer = setInterval(() => { if (!uni || !uniSpeed) return; owed += uniSpeed / 4; const n = Math.floor(owed / 15) * 15; if (n) { owed -= n; uni.advance(n); } }, 250);

  const origins = new Set((env.CAMPUS_ORIGINS || 'https://x-ray-eval.vercel.app,https://sievert-eval.vercel.app').split(',').map(o => o.trim()).filter(Boolean));
  const misses = new Map(); // failed keys per minute
  const tools = {
    campus_overview: ['Agents, queue and policy of the campus', {}, () => campus.overview()],
    campus_events: ['Events after an event id', { after: { type: 'string' } }, a => campus.eventsAfter(a.after)],
    campus_tasks: ['The latest tasks', {}, () => campus.tasks()],
    university_overview: ['The simulated university: desks, agents, students and totals', {}, () => university.view()],
    university_events: ['Finished work of the simulated university after an event id', { after: { type: 'string' } }, a => uni?.eventsAfter(a.after) ?? []],
  };
  const rpc = m => {
    if (m?.method === 'initialize') return { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'faran-campus', version: '1' } };
    if (m?.method === 'ping') return {};
    if (m?.method === 'tools/list') return { tools: Object.entries(tools).map(([name, [description, properties]]) => ({ name, description, inputSchema: { type: 'object', properties }, annotations: { readOnlyHint: true } })) };
    if (m?.method === 'tools/call' && Object.hasOwn(tools, m.params?.name)) return { content: [{ type: 'text', text: JSON.stringify(tools[m.params.name][2](m.params.arguments ?? {})) }] };
  };
  const pages = { '/': 'console.html', '/console.html': 'console.html', '/console.css': 'console.css', '/console.mjs': 'console.mjs', '/engine.mjs': 'engine.mjs', '/sim.mjs': 'sim.mjs', '/university.mjs': 'university.mjs', '/scene.mjs': 'scene.mjs' };
  const types = { '.html': 'text/html', '.css': 'text/css', '.mjs': 'text/javascript' };

  const server = createServer(async (req, res) => {
    const u = new URL(req.url, 'http://campus'), origin = req.headers.origin;
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('cache-control', 'no-store'); res.setHeader('vary', 'origin');
    if (origins.has(origin)) { res.setHeader('access-control-allow-origin', origin); res.setHeader('access-control-allow-headers', 'authorization, content-type'); res.setHeader('access-control-allow-methods', 'GET, POST'); res.setHeader('access-control-allow-private-network', 'true'); }
    const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
    try {
      if (req.method === 'OPTIONS') return res.writeHead(204).end();
      if (req.method === 'GET' && Object.hasOwn(pages, u.pathname)) {
        const f = pages[u.pathname];
        res.writeHead(200, { 'content-type': `${types[path.extname(f)]}; charset=utf-8`, 'content-security-policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'" });
        return res.end(await readFile(path.join(HERE, f)));
      }
      if (u.pathname === '/topology/brand/Vazirmatn.woff2') { res.writeHead(200, { 'content-type': 'font/woff2' }); return res.end(await readFile(path.join(REPO, 'topology/brand/Vazirmatn.woff2'))); }
      if (u.pathname === '/favicon.ico') return res.writeHead(204).end();
      if (u.pathname === '/api/health') return send(200, { ok: true, name: 'faran-campus' });
      const minute = Math.floor(Date.now() / 60000); if (misses.get('at') !== minute) { misses.clear(); misses.set('at', minute); }
      if ((misses.get('n') ?? 0) >= 30) return send(429, { error: 'too many wrong keys, wait a minute' });
      const key = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '';
      const role = same(key, keys.admin) ? 'admin' : same(key, keys.monitor) ? 'monitor' : null;
      if (!role) { misses.set('n', (misses.get('n') ?? 0) + 1); return send(401, { error: 'key needed' }); }
      let body = {};
      if (req.method === 'POST') { let raw = ''; for await (const c of req) { raw += c; if (raw.length > 65536) return send(413, { error: 'too large' }); } try { body = JSON.parse(raw || '{}'); } catch { return send(400, { error: 'not JSON' }); } }
      const route = `${req.method} ${u.pathname}`;
      if (route === 'POST /mcp') { if (body?.id === undefined) return res.writeHead(202).end(); const result = rpc(body); return send(200, { jsonrpc: '2.0', id: body.id, ...(result ? { result } : { error: { code: -32601, message: 'not found' } }) }); }
      if (route === 'GET /api/overview') return send(200, { ...campus.overview(), role });
      if (route === 'GET /api/events') return send(200, { events: campus.eventsAfter(u.searchParams.get('after')) });
      if (route === 'GET /api/tasks') return send(200, { tasks: campus.tasks() });
      if (route === 'GET /api/university') return send(200, university.view());
      if (route === 'GET /api/university/events') return send(200, { events: uni?.eventsAfter(u.searchParams.get('after')) ?? [] });
      if (role !== 'admin') return send(403, { error: 'this key can only look' });
      let out;
      if (route === 'POST /api/university') return send(200, university.control(body));
      if (route === 'GET /api/actions') return send(200, { actions: Object.entries(ACTIONS).map(([id, a]) => ({ id, fa: a.fa, en: a.en })) });
      if (route === 'POST /api/tasks') out = campus.submit(body);
      else if (route === 'POST /api/sample') out = { added: sampleDay().map(t => campus.submit(t)).length };
      else if (route === 'POST /api/decide') out = campus.decide(body.id, body.yes === true);
      else if (route === 'POST /api/agent') { campus.setPaused(body.id, body.paused === true); out = { ok: true }; }
      else if (route === 'POST /api/actions' && Object.hasOwn(ACTIONS, body.id)) {
        const [file, args] = ACTIONS[body.id].run;
        out = await new Promise(done => run(file, args, { cwd: path.join(REPO, 'infra/workflow'), timeout: 300000, windowsHide: true, maxBuffer: 1e6 }, (e, a, b) => done({ ok: !e, output: `${a}${b || (e ? e.message : '')}`.slice(-4000) })));
      } else return send(404, { error: 'not found' });
      await save(); send(200, out);
    } catch (e) { if (!e.code || typeof e.code !== 'number') console.error(e); send(typeof e.code === 'number' ? e.code : 500, { error: typeof e.code === 'number' ? e.message : 'server error' }); }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, host, ok));
  return { port: server.address().port, keys, fresh, keyFile, campus, agents: AGENTS.length, close: async () => { clearInterval(timer); clearInterval(uniTimer); await writing; server.closeAllConnections(); await new Promise(r => server.close(r)); } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const c = await start();
  console.log(`Campus is running: http://127.0.0.1:${c.port}   (${c.agents} agents)`);
  console.log(`Keys are in ${c.keyFile}. "admin" controls, "monitor" only looks: give that one to the evaluator.`);
}
