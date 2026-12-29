import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {campusMap,placeLabels} from '../desk/map.mjs'
import {localize} from '../desk/locale.mjs'
import {labPage} from '../scripts/sync-xray.mjs'
import {words} from '../desk/words.mjs'

test('priority labels stay inside the scene and never overlap',()=>{
  for(const w of [390,1300]){
    const boxes=placeLabels(Array.from({length:80},(_,id)=>({id,x:id%2?0:w,y:90,width:180})),w,180)
    assert.equal(boxes[0].id,0)
    assert.ok(boxes.length>1&&boxes.length<80)
    for(const a of boxes){
      assert.ok(a.left>=0&&a.left+a.width<=w&&a.top>=0&&a.top+25<=180)
      for(const b of boxes)if(a!==b)assert.ok(a.left+a.width<=b.left||b.left+b.width<=a.left||Math.abs(a.top-b.top)>=25)
    }
  }
  assert.deepEqual(placeLabels([{width:500,x:10,y:30}],390,100),[])
})

test('paused maps draw late labels, pick the right desk and resume in both modes',()=>{
  let frame,picked
  Object.assign(globalThis,{devicePixelRatio:1,ResizeObserver:class{observe(){}},
    requestAnimationFrame:fn=>{frame=fn;return 1},cancelAnimationFrame:()=>{frame=null}})
  for(const width of [390,1300])for(const fa of [false,true])for(const night of [true,false]){
    const labels=[]
    const ctx=new Proxy({measureText:s=>({width:s.length*8}),fillText:(...args)=>labels.push(args)},{get:(target,key)=>target[key]??(()=>{})})
    const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width,height:430})}
    const scene=campusMap(canvas,id=>picked=id)
    const state={view:{students:50,desks:[{desk:'president',late:0},{desk:'late',late:12}]},
      label:d=>localize(String(d.late),fa),night,fa,paused:true}
    scene.update(state)
    assert.equal(frame,null)
    const [label,offsetX,offsetY]=labels[0]
    assert.equal(label,fa?'۱۲':'12')
    assert.equal(ctx.fillStyle,night?'#000':'#fff')
    picked=null;canvas.onclick({offsetX,offsetY});assert.equal(picked,'late')
    scene.update({...state,paused:false});assert.equal(typeof frame,'function')
    scene.stop();assert.equal(frame,null)
  }
})

test('lab labels, numeric messages, chart ticks and validation errors translate',()=>{
  for(const [source,target] of Object.entries(words))assert.equal(localize(source,false),target)
  assert.equal(localize('صفحهٔ ۱۲ از ۲۱',false),'Page 12 of 21')
  assert.equal(localize('۹۳٫۵٪',false),'93.5%')
  assert.equal(localize('روز 15',true),'روز ۱۵')
  for(const page of ['lab','capacity']){
    const html=readFileSync(new URL('../desk/'+page+'.html',import.meta.url),'utf8')
    const name=page==='lab'?'index':page
    const upstream=readFileSync(new URL('../desk/xray/lab/'+name+'.html',import.meta.url),'utf8')
    assert.ok(labPage(upstream,name)===html,'generated page must match wrapper')
    assert.ok(html.indexOf('lab-view.mjs')>0&&html.indexOf('lab-view.mjs')<html.indexOf('./'+page+'.mjs'))
    for(const [,s] of html.split('<footer')[0].matchAll(/>([^<>]+)</g))
      assert.doesNotMatch(localize(s,false),/[آ-ی]/)
  }
})
