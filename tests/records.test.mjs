import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sections,load,COMMANDS,SOURCES} from '../desk/records.mjs'

const read=async url=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL('../desk/'+url,import.meta.url)))})
test('every file of the first sites becomes a sorted table in both languages',async()=>{
  const data=await load(read); assert.deepEqual(Object.keys(data).sort(),Object.keys(SOURCES).sort())
  for(const fa of [false,true]){
    const all=sections(data,fa); assert.deepEqual(all.map(s=>s.id),['registration','work','speed','route','semester','services'])
    for(const s of all){assert.ok(s.rows.length,s.id);for(const r of s.rows){assert.equal(r.length,s.head.length,s.id);assert.ok(r.every(v=>v!==undefined&&!/undefined|NaN/.test(v)),s.id)}}
  }
  const by=Object.fromEntries(sections(data).map(s=>[s.id,s]))
  assert.equal(by.registration.rows.reduce((n,r)=>n+r[1],0),data.results.roster.length)
  assert.equal(by.speed.rows.length,data.results.queue.registrations.length)
  assert.ok(sections(data).flatMap(s=>[s.title,...s.rows.flat()]).every(v=>!/[\u0600-\u06ff]/.test(v)),'no Persian on the English page')
})
test('a missing file leaves out its table only',async()=>{
  const data=await load(async url=>url===SOURCES.trace?{ok:false}:read(url)); assert.ok(!sections(data).some(s=>s.id==='route')); assert.equal(sections(data).length,5)
})
test('the button, the page and the scripts name the same address',()=>{
  const cmd=readFileSync('faranlms.cmd','utf8'); assert.ok(cmd.includes(COMMANDS.windows))
  for(const file of ['install.sh','install.ps1']){const s=readFileSync(file,'utf8');assert.ok(s.includes(`https://faranlms.vercel.app/${file}`));assert.match(s,/start\.mjs/)}
  const start=readFileSync('start.mjs','utf8');assert.match(start,/#connect=/);assert.match(start,/monitor/);assert.doesNotMatch(start,/say\([^)]*(?:\bkey\b|publish|link\()/)
  assert.doesNotMatch(readFileSync('install.ps1','latin1'),/[^\x00-\x7f]/,'Windows PowerShell 5 reads this file as ASCII')
  assert.doesNotMatch(readFileSync('install.ps1','utf8'),/^\s*exit\b/m,'exit would close the window of the person')
})
