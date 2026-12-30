import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {serve} from '../room.mjs'
import {createRoom} from '../campus/room.mjs'
import {checkUpdate} from '../updates.mjs'

test('30 days conserve queues and propagate teaching plans',()=>{
  const room=createRoom(new Date(2026,1,1))
  const {nodes}=room.state
  const roster=nodes.filter(n=>n.student)
  assert.equal(roster.length,2000)
  assert.equal(room.state.enabled,false)
  room.clock(new Date(2026,1,2))
  assert.equal(room.state.day,0)
  room.state.enabled=true
  for(let d=1;d<=30;d++){
    for(let i=0;i<48;i++)room.tick()
    room.clock(new Date(2026,1,d+2))
    room.clock(new Date(2026,1,d+2,12))
    assert.equal(room.state.day,d)
    assert.equal(nodes[0].queue,roster.reduce((a,n)=>a+n.queue,0))
    assert.equal(room.state.report.support,roster.filter(n=>n.student.plan).length)
    for(const {student:s} of roster){
      assert.ok(s.grade>=0&&s.grade<=100&&s.present<=d)
      assert.equal(s.history.length,d)
      if(d>1)assert.equal(s.history.at(-1).benefit,s.history.at(-2).plan?6:2)
    }
  }
  assert.ok(nodes.every(n=>n.done>0&&n.wait>=n.done&&n.label.every(Boolean)))
  assert.doesNotMatch(JSON.stringify(nodes),/planted|slip|weak/)
})
test('room exposes only the selected branch and local night controls',async t=>{
  const server=serve(0)
  t.after(()=>server.close())
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const post=(path,headers)=>fetch(origin+path,{method:'POST',headers})
  assert.equal((await post('/review',{})).status,403)
  assert.equal((await fetch(origin+'/api/project-status')).status,200)
  const headers={origin,'x-room':'1'}
  assert.equal((await post('/planted',headers)).status,404)
  assert.equal((await (await post('/on',headers)).json()).enabled,true)
  assert.equal((await (await post('/off',headers)).json()).enabled,false)
  assert.equal((await (await post('/review',headers)).json()).day,1)
  let id=0
  for(let depth=0;depth<=5;depth++){
    const {items}=await (await fetch(origin+'/state',{headers:{'x-node':id}})).json()
    assert.doesNotMatch(JSON.stringify(items),/planted|weak|slip/)
    if(depth===5)assert.equal(items.find(n=>n.id===id).student.history.length,1)
    else id=items.find(n=>n.parent===id).id
  }
})
test('Android only opens a newer GitHub APK after consent',async()=>{
  let opened=''
  const run=(tag,yes)=>checkUpdate(()=>yes,url=>opened=url,async()=>({ok:true,json:()=>({tag_name:tag,assets:[{name:'release.apk'}]})}))
  assert.equal(await run('v1.4.0',true),'current')
  assert.equal(await run('1.5.0',false),'cancel')
  assert.equal(opened,'')
  assert.equal(await run('android-v1.10.0',true),'opened')
  assert.match(opened,/github.com\/maddixmhn\/faranlms\/releases\/download\/android-v1.10.0\/release.apk$/)
  await assert.rejects(run('../bad',true))
})

test('in-process routes serve the complete room and restrict mutations',async()=>{
  const {handler}=await import('../room.mjs')
  const room=createRoom()
  const route=handler(room)
  async function call(url,method='GET',headers={}){
    const res={setHeader(){},writeHead(status){this.statusCode=status;return this},end(body){this.body=body}}
    await route({url,method,headers:{host:'localhost',...headers}},res)
    return res
  }
  for(const file of ['/','/view.mjs','/room.css','/updates.mjs','/topology/brand/Vazirmatn.woff2','/api/project-status']){
    const res=await call(file)
    assert.equal(res.statusCode??200,200)
    assert.ok(res.body.length>10)
  }
  assert.equal((await call('/review','POST')).statusCode,403)
  const headers={origin:'http://localhost','x-room':'1'}
  for(const url of ['/on','/off','/review'])assert.equal((await call(url,'POST',headers)).statusCode,200)
  assert.equal(room.state.enabled,false)
  assert.equal(room.state.day,1)
  assert.equal((await call('/planted')).statusCode,404)
  let id=0
  for(let d=0;d<=5;d++){
    const response=await call('/state','GET',{'x-node':id})
    assert.doesNotMatch(response.body,/planted|slip|weak/)
    const {items}=JSON.parse(response.body)
    if(d===5)assert.equal(items.find(n=>n.id===id).student.history.length,1)
    else id=items.find(n=>n.parent===id).id
  }
})
