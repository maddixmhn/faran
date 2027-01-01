// Starts FaranLMS, connects X-RAY and keeps both alive. install.sh and install.ps1 fetch Node.js and this folder, then run it.
// Every step knows a second way, so there is no dead end: Docker or GitHub, two tunnels, and X-RAY on this computer when no tunnel works.
import {spawn, spawnSync} from 'node:child_process'
import {createServer} from 'node:http'
import {createInterface} from 'node:readline/promises'
import {createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, renameSync, cpSync, appendFileSync, chmodSync, openSync, mkdtempSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {pipeline} from 'node:stream/promises'
import {fileURLToPath, pathToFileURL} from 'node:url'
import net from 'node:net'
import https from 'node:https'
import {Resolver} from 'node:dns/promises'
import os from 'node:os'
import path from 'node:path'

const APP = path.dirname(fileURLToPath(import.meta.url)), ROOT = process.env.FARAN_HOME || path.join(os.homedir(), 'FaranLMS')
const WEB = 'https://x-ray-eval.vercel.app', NAME = 'faranlms-campus', win = process.platform === 'win32', mac = process.platform === 'darwin'
const at = (...p) => path.join(ROOT, ...p), sleep = ms => new Promise(r => setTimeout(r, ms))
// Docker Hub refuses some countries, so the base image has four sources.
export const BASES = ['node:24-alpine', 'mirror.gcr.io/library/node:24-alpine', 'public.ecr.aws/docker/library/node:24-alpine', 'docker.arvancloud.ir/node:24-alpine']

export function say(text) { const line = `${new Date().toTimeString().slice(0, 8)}  ${text}`; console.log(line); try { appendFileSync(at('install.log'), line + '\n') } catch {} }
export async function again(what, work, tries = 3, wait = 3000) {
  for (let n = 1; ; n++) try { return await work(n) } catch (e) { say(`${what}: ${String(e.message || e).split('\n')[0].slice(0, 200)}`); if (n >= tries) throw e; say(`Trying again (${n} of ${tries - 1})`); await sleep(wait * n) }
}
/** The ways in order; the first that works wins, and the reason of every other one is in the log. */
export async function firstOf(ways) {
  for (const [name, work] of ways) try { const value = await work(); if (value) return {name, value} } catch (e) { say(`${name} did not work: ${String(e.message || e).split('\n')[0].slice(0, 200)}`) }
  return null
}
const tool = (cmd, args, more = {}) => { const r = spawnSync(cmd, args, {encoding: 'utf8', timeout: 20000, windowsHide: true, ...more}); return {ok: r.status === 0, out: `${r.stdout ?? ''}`.trim(), err: `${r.stderr ?? ''}${r.error?.message ?? ''}`.trim()} }
async function ask(question, answers, preset) {
  if (preset !== undefined || !process.stdin.isTTY) return preset ?? 0
  console.log(`\n${question}`); answers.forEach((a, i) => console.log(`  ${i + 1}  ${a}`))
  const io = createInterface({input: process.stdin, output: process.stdout}); const said = (await io.question('Number [1]: ')).trim(); io.close()
  return Math.min(answers.length, Math.max(1, Number(said) || 1)) - 1
}
async function askText(question) { if (!process.stdin.isTTY) return ''; const io = createInterface({input: process.stdin, output: process.stdout}); const said = (await io.question(question)).trim().replace(/^["']|["']$/g, ''); io.close(); return said }
async function download(url, to) { const r = await fetch(url, {signal: AbortSignal.timeout(300000)}); if (!r.ok) throw Error(`${new URL(url).host} answered ${r.status}`); await pipeline(r.body, createWriteStream(to)) }
const healthy = async (url, ms = 6000) => { try { return (await (await fetch(`${url}/api/health`, {signal: AbortSignal.timeout(ms)})).json()).name === 'faran-campus' } catch { return false } }
/** Asks the public address without the computer's own name server: that one would remember "does not exist" for half an hour. */
async function addressesOf(host) {
  const ask = new Resolver({timeout: 4000, tries: 1}); ask.setServers(['1.1.1.1', '8.8.8.8'])
  try { return await ask.resolve4(host) } catch {}
  for (const url of ['https://1.1.1.1/dns-query', 'https://dns.google/resolve']) try { const j = await (await fetch(`${url}?name=${host}&type=A`, {headers: {accept: 'application/dns-json'}, signal: AbortSignal.timeout(5000)})).json(); const a = (j.Answer ?? []).filter(x => x.type === 1).map(x => x.data); if (a.length) return a } catch {}
  throw Error('the name is not known yet')
}
export async function reachable(address, ms = 9000) {
  const {hostname} = new URL(address), [ip] = await addressesOf(hostname)
  const body = await new Promise((ok, no) => { const q = https.get({host: ip, servername: hostname, path: '/api/health', headers: {host: hostname}, timeout: ms, agent: false}, r => { let b = ''; r.on('data', d => { b += d }).on('end', () => r.statusCode === 200 ? ok(b) : no(Error(`answered ${r.statusCode} ${b.replace(/<[^>]*>|\s+/g, ' ').slice(0, 80)}`))) }); q.on('timeout', () => q.destroy(Error('no answer in time'))).on('error', no) })
  if (JSON.parse(body).name !== 'faran-campus') throw Error('something else answers'); return true
}
async function until(test, seconds, step = 1000) { for (const end = Date.now() + seconds * 1000; Date.now() < end;) { const v = await test(); if (v) return v; await sleep(step) } return null }
export const portFree = port => new Promise(ok => { const s = net.createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true))).listen(port, '127.0.0.1') })
export async function freePort(from) { for (let p = from; p < from + 50; p++) if (await portFree(p)) return p; throw Error('no free port') }

function keep(name, cmd, args, env = {}) {
  const log = openSync(at(`${name}.log`), 'w'), p = spawn(cmd, args, {cwd: APP, detached: true, windowsHide: true, stdio: [name === 'tunnel' && cmd.includes('ssh') ? 'pipe' : 'ignore', log, log], env: {...process.env, ...env}})
  p.on('error', e => say(`${name}: ${e.message}`)); if (p.pid) writeFileSync(at(`${name}.pid`), String(p.pid)); p.unref(); p.stdin?.unref?.()
}
const logOf = name => { try { return readFileSync(at(`${name}.log`), 'utf8') } catch { return '' } }
const pidOf = name => { try { return Number(readFileSync(at(`${name}.pid`), 'utf8')) } catch { return 0 } }
function end(name) {
  try { process.kill(Number(readFileSync(at(`${name}.pid`), 'utf8'))) } catch {}
  rmSync(at(`${name}.pid`), {force: true})
}
// The watcher goes first, otherwise it brings back what is being stopped.
function stopAll() { if (pidOf('guard') !== process.pid) end('guard'); for (const n of ['tunnel', 'xray', 'campus']) end(n); if (existsSync(at('docker.txt'))) { tool('docker', ['rm', '-f', NAME]); rmSync(at('docker.txt'), {force: true}) } }
function open(url) { if (process.env.FARAN_ONCE) return; const [cmd, args] = win ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : mac ? ['open', [url]] : ['xdg-open', [url]]; spawn(cmd, args, {stdio: 'ignore', detached: true}).on('error', () => {}).unref() }

// --- the university -------------------------------------------------------------------------------------------------
async function campusFromGithub(port, origins) {
  end('campus'); keep('campus', process.execPath, ['campus/server.mjs'], {CAMPUS_PORT: String(port), CAMPUS_ORIGINS: origins})
  if (!await until(() => healthy(`http://127.0.0.1:${port}`), 40)) throw Error(logOf('campus').trim().split('\n').slice(-3).join(' ') || 'no answer')
  return {key: () => JSON.parse(readFileSync(path.join(APP, 'campus', 'data', 'keys.json'), 'utf8')), again: () => campusFromGithub(port, origins)}
}
async function dockerReady(preset) {
  const up = () => tool('docker', ['version', '--format', '{{.Server.Version}}']).ok
  if (up()) return true
  if (!tool('docker', ['--version']).ok) {
    if (await ask('Docker is not installed here.', ['Go on from GitHub, without Docker', 'Install Docker now'], preset === undefined ? undefined : 0) === 0) return false
    const how = win ? ['winget', ['install', '-e', '--id', 'Docker.DockerDesktop', '--accept-package-agreements', '--accept-source-agreements']] : mac ? ['brew', ['install', '--cask', 'docker']] : ['sudo', ['sh', '-c', 'curl -fsSL https://get.docker.com | sh && systemctl enable --now docker']]
    say('Installing Docker, this takes some minutes'); spawnSync(how[0], how[1], {stdio: 'inherit'})
    if (!tool('docker', ['--version']).ok) { say('Docker needs a restart of the computer or could not be installed. Going on without it now.'); return false }
  }
  say('Docker is asleep, waking it'); if (win) spawn('C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe', {detached: true, stdio: 'ignore'}).on('error', () => {}).unref()
  else if (mac) tool('open', ['-a', 'Docker']); else spawnSync('sudo', ['-n', 'systemctl', 'start', 'docker'], {stdio: 'ignore'})
  return Boolean(await until(up, 150, 4000))
}
export const ours = list => list.split('\n').map(s => s.trim()).filter(s => /faran|campus/i.test(s) && !/<none>|n8n|moodle|postgres|redis/i.test(s))
async function findImage(preset) {
  const have = ours(tool('docker', ['images', '--format', '{{.Repository}}:{{.Tag}}']).out)
  const what = await ask('Is the image of the project already here?', [`Yes, look for it (${have.length ? have.slice(0, 3).join(', ') : 'none found so far'})`, 'It is in a file (.tar)', 'No, build it'], preset)
  if (what === 0 && have.length) return have[await ask('Which image?', have, have.length === 1 ? 0 : preset)]
  if (what === 1) { const file = await askText('Path of the file: '); if (file && existsSync(file)) { const r = tool('docker', ['load', '-i', file], {timeout: 600000}); const name = /Loaded image(?: ID)?: (\S+)/.exec(r.out)?.[1]; if (name) return name; say(`The file could not be read: ${r.err.slice(0, 160)}`) } else say('This file does not exist') }
  say('Building the image')
  const made = await firstOf(BASES.map(base => [base, async () => { const r = tool('docker', ['build', '-q', '-t', NAME, '--build-arg', `BASE=${base}`, '-f', 'campus/Dockerfile', '.'], {cwd: APP, timeout: 600000}); if (!r.ok) throw Error(r.err.split('\n').filter(Boolean).pop()); return NAME }]))
  if (!made) throw Error('the image could not be built'); return made.value
}
async function campusFromDocker(port, origins, preset) {
  if (!await dockerReady(preset)) throw Error('Docker is not ready')
  const run = image => { tool('docker', ['rm', '-f', NAME]); const r = tool('docker', ['run', '-d', '--name', NAME, '--restart', 'unless-stopped', '-p', `127.0.0.1:${port}:4600`, '-e', `CAMPUS_ORIGINS=${origins}`, '-e', 'CAMPUS_HOST=0.0.0.0', '-v', 'faranlms-data:/app/campus/data', image], {timeout: 120000}); if (!r.ok) throw Error(r.err); writeFileSync(at('docker.txt'), image) }
  const image = await findImage(preset); run(image)
  if (!await until(() => healthy(`http://127.0.0.1:${port}`), 60)) { const why = tool('docker', ['logs', '--tail', '3', NAME]); tool('docker', ['rm', '-f', NAME]); rmSync(at('docker.txt'), {force: true}); throw Error(`the image ${image} does not start the university. ${why.out} ${why.err}`) }
  return {key: () => JSON.parse(tool('docker', ['exec', NAME, 'cat', '/app/campus/data/keys.json']).out), again: async () => { if (!tool('docker', ['start', NAME]).ok) run(image); if (!await until(() => healthy(`http://127.0.0.1:${port}`), 60)) throw Error('no answer') }}
}

/** The university stands still until its administrator starts a term. This does it, and starts the next one when a term is over. */
export async function keepTerm(here, keys) {
  const call = async (key, body) => { const r = await fetch(`${here}/api/university`, {method: body ? 'POST' : 'GET', headers: {authorization: `Bearer ${key}`, 'content-type': 'application/json'}, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000)}); if (!r.ok) throw Error(`the university answered ${r.status}`); return r.json() }
  const now = await call(keys.monitor); if (!now.off && !now.over) return false
  await call(keys.admin, {do: 'start', students: 2000, pressure: 2, seed: Math.floor(Math.random() * 1e6)}); await call(keys.admin, {do: 'speed', value: 240}); return true
}

// --- X-RAY on this computer --------------------------------------------------------------------------------------------
const TYPES = {'.wasm': 'application/wasm', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.pdf': 'application/pdf'}
export function serveFolder(folder, port) {
  const root = path.resolve(folder)
  return new Promise((ok, no) => { const s = createServer(async (req, res) => {
    let file; try { file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname)) } catch { res.writeHead(400).end(); return }
    if (file !== root && !file.startsWith(root + path.sep) || path.relative(root, file).split(path.sep).some(p => p.startsWith('.'))) { res.writeHead(404).end(); return }
    for (const f of [file, path.join(file, 'index.html')]) try { const body = await readFile(f); res.writeHead(200, {'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff'}).end(body); return } catch {}
    res.writeHead(404).end()
  }).once('error', no).listen(port, '127.0.0.1', () => ok(s)) })
}
async function getXray() {
  const t = mkdtempSync(path.join(os.tmpdir(), 'xray-')), file = path.join(t, 'x.tgz'), to = path.join(t, 'new'); mkdirSync(to)
  await download('https://codeload.github.com/maddixmhn/x-ray/tar.gz/refs/heads/main', file)
  const r = tool('tar', ['-xzf', 'x.tgz', '-C', 'new', '--strip-components', '1'], {cwd: t, timeout: 120000}); if (!r.ok || !existsSync(path.join(to, 'room', 'room.html'))) throw Error(r.err || 'the package is not complete')
  rmSync(at('xray'), {recursive: true, force: true}); try { renameSync(to, at('xray')) } catch { cpSync(to, at('xray'), {recursive: true}) } return true
}

// --- a safe public address ---------------------------------------------------------------------------------------------
export const addressIn = text => text.match(/https:\/\/(?!api\.)[a-z0-9-]+\.(?:trycloudflare\.com|(?:[a-z0-9-]+\.)*lhr\.life)/g)?.at(-1) ?? null
async function reach(seconds, ready) {
  const address = await until(() => ready(logOf('tunnel')) && addressIn(logOf('tunnel')), seconds); if (!address) throw Error(logOf('tunnel').trim().split('\n').slice(-2).join(' ').slice(0, 300) || 'no address was given')
  let why = ''; if (!await until(() => reachable(address).catch(e => { why = e.message; return false }), 110, 5000)) throw Error(`${address}: ${why}`); return address
}
async function cloudflared() {
  if (tool('cloudflared', ['--version']).ok) return 'cloudflared'
  const exe = at('tools', win ? 'cloudflared.exe' : 'cloudflared'); if (existsSync(exe) && tool(exe, ['--version']).ok) return exe
  mkdirSync(at('tools'), {recursive: true}); const arch = process.arch === 'arm64' && !win ? 'arm64' : 'amd64', base = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-'
  await again('Tunnel program', async () => { if (mac) { await download(`${base}darwin-${arch}.tgz`, at('tools', 'c.tgz')); if (!tool('tar', ['-xzf', 'c.tgz'], {cwd: at('tools')}).ok) throw Error('the file is damaged') } else { await download(`${base}${win ? 'windows' : 'linux'}-${arch}${win ? '.exe' : ''}`, exe); chmodSync(exe, 0o755) } })
  return exe
}
const tunnel = port => firstOf([
  ['Cloudflare', async () => { const exe = await cloudflared(); return again('Cloudflare', async n => { end('tunnel'); keep('tunnel', exe, ['tunnel', '--no-autoupdate', ...(n > 1 ? ['--protocol', 'http2'] : []), '--url', `http://127.0.0.1:${port}`]); return reach(45, log => /Registered tunnel connection/.test(log)) }, 2) }],
  ['localhost.run', async () => { const own = 'C:\\Windows\\System32\\OpenSSH\\ssh.exe', ssh = win && existsSync(own) ? own : 'ssh'; end('tunnel'); keep('tunnel', ssh, ['-T', '-o', 'StrictHostKeyChecking=accept-new', '-o', `UserKnownHostsFile=${at('known_hosts')}`, '-o', 'ServerAliveInterval=30', '-o', 'ExitOnForwardFailure=yes', '-R', `80:127.0.0.1:${port}`, 'nokey@localhost.run']); return reach(40, () => true) }]
])

async function main(args) {
  mkdirSync(ROOT, {recursive: true}); const has = f => args.includes(f)
  if (args[0] === 'serve') { await serveFolder(args[1], Number(args[2])); return }
  if (has('--stop')) { stopAll(); say(`Stopped. Your data is still in ${ROOT}`); return }
  stopAll(); const auto = has('--github') || has('--docker') || has('--yes') || has('--local') || process.env.FARAN_ONCE ? (has('--docker') ? 1 : 0) : undefined
  const route = await ask('How should the university run?', ['From GitHub, everything is fetched and set up', 'With Docker'], auto)
  const port = await freePort(4600), xport = await freePort(Math.max(4700, port + 1)), origins = [WEB, 'https://sievert-eval.vercel.app', `http://127.0.0.1:${xport}`].join(','), here = `http://127.0.0.1:${port}`
  say('1/4 University'); const github = ['GitHub', () => again('University', () => campusFromGithub(port, origins))], docker = ['Docker', () => campusFromDocker(port, origins, auto === undefined ? undefined : 0)]
  const campus = await firstOf(route === 1 ? [docker, github] : [github, ...(tool('docker', ['--version']).ok ? [docker] : [])]); if (!campus) throw Error(`The university did not start. Send this file: ${at('install.log')}`)
  say(`The university runs (${campus.name}): ${here}`)
  say('2/4 X-RAY'); const got = await again('X-RAY', getXray).catch(() => existsSync(at('xray', 'room', 'room.html')))
  if (got) keep('xray', process.execPath, [fileURLToPath(import.meta.url), 'serve', at('xray'), String(xport)]); const keys = campus.value.key(), key = keys.monitor
  await again('Term', () => keepTerm(here, keys)); say('A term with 2000 invented students is running')
  if (got) await until(async () => { try { return (await fetch(`http://127.0.0.1:${xport}/room/room.html`)).ok } catch { return false } }, 20, 300)
  const link = (base, address) => `${base}/room/room.html#connect=${encodeURIComponent(address)}&key=${encodeURIComponent(key)}`
  const local = got ? link(`http://127.0.0.1:${xport}`, here) : link(WEB, here); let address = null
  // The part after # never leaves the browser, and the monitor key can only read.
  const publish = () => { writeFileSync(at('xray-link.txt'), `${address ? link(WEB, address) : local}\n${local}\n`, {mode: 0o600}) }
  publish(); open(local); say(`3/4 X-RAY is connected on this computer. The links are in ${at('xray-link.txt')}`)
  if (!has('--local')) { say('4/4 Safe address, for X-RAY on other computers'); const t = await tunnel(port); address = t?.value ?? null; say(address ? `Open to X-RAY through ${t.name}: ${address}` : 'No tunnel works on this network. X-RAY goes on measuring on this computer.') }
  publish()
  if (process.env.FARAN_ONCE) return
  writeFileSync(at('guard.pid'), String(process.pid)); say('Watching. Leave this window open; Ctrl+C stops everything.'); for (const s of ['SIGINT', 'SIGTERM', ...(win ? ['SIGBREAK'] : ['SIGHUP'])]) process.on(s, () => { stopAll(); rmSync(at('guard.pid'), {force: true}); process.exit(0) })
  for (let bad = 0; ; await sleep(10000)) try {
    if (!await healthy(here)) { say('The university stopped, starting it again'); await campus.value.again(); say('The university is back') }
    if (await keepTerm(here, keys)) say('A new term has started')
    if (got && await portFree(xport)) keep('xray', process.execPath, [fileURLToPath(import.meta.url), 'serve', at('xray'), String(xport)])
    if (address) { bad = await reachable(address).catch(() => false) ? 0 : bad + 1; if (bad >= 3) { say('The address is gone, opening a new one'); bad = 0; const t = await tunnel(port); if (t) { address = t.value; publish(); say(`New address: ${address}`) } } }
  } catch (e) { say(String(e.message || e).slice(0, 200)); await sleep(15000) }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).then(() => { if (process.argv[2] !== 'serve') process.exit(0) }, e => { say(String(e.message || e)); process.exit(1) })
