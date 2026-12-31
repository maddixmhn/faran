import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {UNITS,WORK} from '../campus/university.mjs'
import {createUniversity} from '../campus/sim.mjs'
import {administration} from '../campus/administration.mjs'

test('eight floors cover the chart once and conserve staff, queues and late requests',()=>{
  const campus=createUniversity()
  for(const minutes of [600,15*1440]){
    campus.advance(minutes)
    const view=campus.overview(),floors=administration(view)
    assert.equal(floors.length,8)
    const rows=floors.flatMap(f=>f.units)
    assert.deepEqual(rows.map(u=>u.id).sort(),UNITS.map(u=>u.id).sort())
    for(const f of floors){
      assert.ok(f.en&&f.fa&&f.units.length)
      const ids=f.units.map(u=>u.id)
      const desks=view.desks.filter(d=>ids.includes(d.unit))
      for(const key of ['waiting','late','working']){
        const count=key==='working'?view.agents.filter(a=>ids.includes(a.unit)&&a.working).length:
          desks.reduce((n,d)=>n+d[key],0)
        assert.equal(f[key],count)
        assert.equal(f[key],f.units.reduce((n,u)=>n+u[key],0))
      }
    }
    assert.equal(rows.reduce((n,u)=>n+u.staff,0),view.staff)
    for(const u of rows){
      assert.ok(u.en&&u.fa&&u.people.length&&u.work.length)
      assert.ok(u.people.every(a=>a.unit===u.id&&a.fa&&a.en))
      assert.ok(u.work.every(w=>w[1]&&w[2]&&w[3]>0))
      const done=view.desks.filter(d=>d.unit===u.id).reduce((n,d)=>n+d.ended,0)
      assert.equal(u.share,done?u.late/done:null)
    }
    assert.deepEqual(new Set(rows.flatMap(u=>u.work)),new Set(Object.values(WORK)))
  }
})

test('public chart has both names, the sidebar links it',()=>{
  const html=readFileSync('university/administration.html','utf8')
  for(const lang of ['en','fa'])for(const u of UNITS)
    assert.ok(html.includes('id="'+lang+'-'+u.id+'">'+u[lang]))
  assert.ok(readFileSync('shell/menu.js','utf8').includes("'/university/administration.html'"))
  for(const file of readdirSync('university').filter(f=>f.endsWith('.html')))
    assert.match(readFileSync('university/'+file,'utf8'),/src="\/shell\/menu\.js"/)
})

test('local room serves the chart and its modules without exposing arbitrary paths',async()=>{
  const {handler}=await import('../room.mjs')
  const route=handler({})
  for(const url of ['/campus/administration.mjs','/desk/map.mjs','/desk/names.mjs','/shell/shell.css','/start/',
    ...readdirSync('university').filter(file=>file.endsWith('.html')).map(file=>'/university/'+file),'/university/../room.mjs','/room.mjs','/campus/server.mjs','/campus/data/keys.json','/package.json','/%2e%2e/package.json','/docs/%2e%2e/room.mjs']){
    let status
    await route({url,method:'GET',headers:{host:'localhost'}},{
      setHeader(){},writeHead(code){status=code;return this},end(){}
    })
    assert.equal(status,/\.\.|%2e|^\/(room|package)|server|keys/.test(url)?404:200,url)
  }
})

test('the centre of both campus layouts opens administration in either language',async()=>{
  const {film}=await import('../film.mjs')
  const {architecture,createRoom}=await import('../campus/room.mjs')
  const all=architecture(createRoom().state.nodes)
  const children=all.filter(n=>n.parent===0)
  const labels=[]
  const context=new Proxy({measureText:s=>({width:s.length*8}),fillText:s=>labels.push(s)},
    {get:(o,k)=>o[k]??(()=>{})})
  for(const [clientWidth,clientHeight] of [[900,700],[358,473]]){
    const canvas={clientWidth,clientHeight,style:{},getContext:()=>context,
      getBoundingClientRect:()=>({left:0,top:0}),addEventListener(){}}
    Object.assign(globalThis,{devicePixelRatio:1,matchMedia:()=>({matches:true}),requestAnimationFrame(){},
      ResizeObserver:class{observe(){}},document:{createElement:()=>({...canvas})}})
    let picked
    const draw=film(canvas,id=>picked=id,()=>{})
    for(const lang of [0,1]){
      picked=null
      draw({all,n:all[0],children,level:0,label:n=>n.label[lang],minute:1})
      assert.ok(labels.includes(['Administration','ساختمان اداری'][lang]))
      canvas.onclick({clientX:clientWidth/2,clientY:clientHeight/2})
      assert.equal(picked,'admin')
    }
  }
})

test('keyboard focus names a map desk, moves to the next and opens it',async()=>{
  const {campusMap}=await import('../desk/map.mjs')
  const canvas={getContext:()=>({}),setAttribute(k,v){this[k]=v},style:{}}
  const desks=UNITS.slice(0,3).map(u=>({...u,desk:u.id}))
  Object.assign(globalThis,{ResizeObserver:class{observe(){}},cancelAnimationFrame(){}})
  let picked
  const map=campusMap(canvas,id=>picked=id)
  for(const lang of ['en','fa']){
    map.update({view:{desks},paused:true,label:d=>d[lang]})
    canvas.onfocus()
    assert.equal(canvas['aria-label'],desks[0][lang])
    canvas.onkeydown({key:'ArrowRight',preventDefault(){}})
    assert.equal(canvas['aria-label'],desks[1][lang])
    canvas.onkeydown({key:'Enter'})
    assert.equal(picked,desks[1].id)
    canvas.onblur()
  }
  map.stop()
})

import {existsSync,readFileSync as readText} from 'node:fs'
import {posix} from 'node:path'
test('the container holds every module the room and its page import',()=>{
  const copied=readText('Dockerfile','utf8').match(/^COPY .*/gm).join(' '),allowed=readText('.dockerignore','utf8').split('\n'),seen=new Set(),todo=['room.mjs','view.mjs']
  while(todo.length){
    const file=todo.pop()
    if(seen.has(file))continue
    seen.add(file)
    assert.ok(existsSync(file),file)
    assert.ok(copied.split(/\s+/).some(c=>c===file||c.endsWith('/')&&file.startsWith(c)),file+' is not copied in the Dockerfile')
    assert.ok(allowed.includes('!'+file)||allowed.includes('!'+file.split('/')[0]+'/**'),file+' is shut out by .dockerignore')
    for(const m of readText(file,'utf8').matchAll(/(?:from|import)\s*\(?['"](\.[^'"]+)['"]/g))todo.push(posix.join(posix.dirname(file),m[1]))
  }
  assert.ok(seen.has('campus/administration.mjs'))
})
