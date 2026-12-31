import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, writeFileSync, mkdirSync, readFileSync, existsSync} from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import {firstOf, again, addressIn, ours, freePort, serveFolder, keepTerm} from '../start.mjs'

test('the first way that works wins, and a failing one does not stop the rest', async () => {
  const tried = []
  const r = await firstOf([['a', async () => { tried.push('a'); throw Error('no') }], ['b', async () => { tried.push('b'); return 7 }], ['c', async () => { tried.push('c'); return 8 }]])
  assert.deepEqual([r, tried], [{name: 'b', value: 7}, ['a', 'b']]); assert.equal(await firstOf([['a', async () => { throw Error('no') }]]), null)
})
test('a step is tried again and gives up after the last try', async () => {
  let n = 0; assert.equal(await again('x', async () => { if (++n < 3) throw Error('no'); return n }, 3, 1), 3); await assert.rejects(again('x', async () => { throw Error('gone') }, 2, 1), /gone/)
})
test('the service address of Cloudflare is not taken for ours', () => {
  assert.equal(addressIn('Post "https://api.trycloudflare.com/tunnel": timeout'), null)
  assert.equal(addressIn('https://api.trycloudflare.com |  https://red-fox-one.trycloudflare.com  |'), 'https://red-fox-one.trycloudflare.com')
  assert.equal(addressIn('see https://admin.localhost.run/ \n 1a2b.app.lhr.life tunneled, https://1a2b.app.lhr.life'), 'https://1a2b.app.lhr.life')
})
test('only images of this project are offered', () => assert.deepEqual(ours('faran-campus:1\nnginx:1\nfaran-n8n:2\n<none>:<none>\nmy/faranlms:latest'), ['faran-campus:1', 'my/faranlms:latest']))
test('a busy port moves on to the next one', async () => {
  const s = net.createServer(); await new Promise(r => s.listen(0, '127.0.0.1', r)); const p = s.address().port; assert.ok(await freePort(p) > p); s.close()
})
test('the local X-RAY serves its folder and nothing outside it', async () => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'x-')), web = path.join(d, 'web'); mkdirSync(path.join(web, 'room'), {recursive: true}); writeFileSync(path.join(web, 'room', 'index.html'), 'hi'); writeFileSync(path.join(d, 'secret'), 's'); writeFileSync(path.join(web, '.env'), 's')
  const s = await serveFolder(web, 0), at = `http://127.0.0.1:${s.address().port}`, code = async u => (await fetch(at + u)).status
  assert.deepEqual([await code('/room/'), await code('/..%2fsecret'), await code('/.env'), await code('/%E0%A4%A')], [200, 404, 404, 400]); s.close(); s.closeAllConnections()
})
test('every page stands in the frame with the sidebar', async () => {
  const {execFileSync} = await import('node:child_process')
  for (const f of execFileSync('git', ['ls-files', '-co', '--exclude-standard', '*.html'], {encoding: 'utf8'}).split('\n').filter(f => f && existsSync(f) && !/^(infra|integrations|android|apple)\/|^login\.html/.test(f))) assert.match(readFileSync(f, 'utf8'), /src="\/gate\.js".*src="\/shell\/menu\.js".*src="\/shell\/shell\.js"/s, f)
})
test('a university that stands still gets a term, and one that runs is left alone', async () => {
  const {start} = await import('../campus/server.mjs'), dir = mkdtempSync(path.join(os.tmpdir(), 'c-')), c = await start({dir, port: 0, env: {}})
  try {
    const url = c.url ?? `http://127.0.0.1:${c.port ?? c.server?.address().port}`
    assert.equal(await keepTerm(url, c.keys), true); assert.equal(await keepTerm(url, c.keys), false)
    const v = await (await fetch(`${url}/api/university`, {headers: {authorization: `Bearer ${c.keys.monitor}`}})).json(); assert.equal(v.students, 2000); assert.equal(v.speed, 240)
  } finally { await c.close() }
})
test('stop ends the watcher first, so nothing comes back', {timeout: 90000}, async () => {
  const {spawn} = await import('node:child_process'), dir = mkdtempSync(path.join(os.tmpdir(), 's-')), env = {...process.env, FARAN_HOME: dir}
  mkdirSync(path.join(dir, 'xray', 'room'), {recursive: true}); writeFileSync(path.join(dir, 'xray', 'room', 'room.html'), 'x')
  writeFileSync(path.join(dir, 'guard.pid'), '0'); const sleeper = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)']); writeFileSync(path.join(dir, 'guard.pid'), String(sleeper.pid))
  const gone = new Promise(r => sleeper.on('exit', r)); const stop = spawn(process.execPath, ['start.mjs', '--stop'], {env}); await new Promise(r => stop.on('exit', r)); await gone
  assert.equal(existsSync(path.join(dir, 'guard.pid')), false)
})
