import test from 'node:test'
import assert from 'node:assert/strict'
import {architecture,createRoom} from '../campus/room.mjs'
import {activity,rooms,film} from '../film.mjs'
import {handler} from '../room.mjs'

test('scene branches contain all four rooms per department and no personal records',async()=>{
  const room=createRoom(),route=handler(room)
  for(const url of ['/film.mjs','/tower.svg','/state']){
    const res={setHeader(){},writeHead(status){assert.equal(status,200);return this},end(body){this.body=body}}
    await route({method:'GET',url,headers:{host:'localhost','x-scene':'1'}},res)
    assert.ok(res.body.length)
    if(url!=='/state')continue
    const {buildings}=JSON.parse(res.body)
    const faculties=buildings.filter(a=>a.parent===0)
    assert.equal(faculties.length,6)
    const floors=buildings.filter(a=>faculties.some(f=>a.parent===f.id))
    assert.equal(floors.length,21)
    for(const f of floors)assert.equal(rooms(buildings,f.id).length,4)
    assert.ok(buildings.every(n=>!('student' in n)&&!('history' in n)))
  }
})
test('activity respects idle time, pending work and measured speed',()=>{
  const n={at:1,queue:0,done:2,wait:4}
  assert.equal(activity(n,4).awake,false)
  assert.equal(activity({...n,queue:1},4).awake,true)
  assert.ok(activity(n,2).speed>activity({...n,wait:8},2).speed)
})
test('year keeps grades beyond the 30-day detail window',()=>{
  const room=createRoom()
  for(let i=0;i<32;i++)room.review()
  const s=room.state.nodes.find(n=>n.student).student
  assert.equal(s.year.length,32)
  assert.deepEqual(s.year.slice(-30),s.history.map(h=>h.grade))
})
test('both layouts draw the roster and respond to taps and wheel navigation',()=>{
  const {nodes,minute}=createRoom().state,all=architecture(nodes)
  for(const [width,height] of [[930,700],[358,504]]){
    const labels=[],context=new Proxy({measureText:s=>({width:s.length*8}),fillText:(...a)=>labels.push(a)}, {get:(o,k)=>o[k]??(()=>{})})
    const canvas={clientWidth:width,clientHeight:height,getContext:()=>context,style:{},getBoundingClientRect:()=>({left:0,top:0}),addEventListener(k,f){this[k]=f}}
    Object.assign(globalThis,{devicePixelRatio:1,matchMedia:()=>({matches:true}),requestAnimationFrame:()=>{},ResizeObserver:class{observe(){}},document:{createElement:()=>({...canvas})}})
    let target
    const draw=film(canvas,id=>target=id,()=>target=-1)
    for(const lang of [0,1]){
      const label=n=>n.label[lang]
      let n=all[0]
      for(let level=0;level<=4;level++){
        const children=level===2?rooms(all,n.id):nodes.flatMap((a,id)=>a.parent===n.id?[{...a,id}]:[])
        labels.length=0
        draw({all,n,level,children,label,minute,dark:lang===1,habit:'test'})
        for(const child of children)assert.ok(labels.some(([s])=>s===label(child)))
        if(level===0){
          const mobile=width<height,k=Math.min(width/(mobile?516:900),height/(mobile?810:700))
          canvas.onclick({clientX:width/2+(mobile?-128:0)*k,clientY:height/2+(mobile?-240:-210)*k})
          assert.equal(target,children[0].id)
        }
        if(level===1){
          canvas.wheel({deltaY:-1,timeStamp:900+lang*1000,preventDefault(){}})
          assert.equal(target,-1)
        }
        n=children[0]
      }
    }
  }
})
