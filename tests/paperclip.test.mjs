import test from 'node:test'
import assert from 'node:assert/strict'
import {bridge} from '../paperclip.mjs'

function call(route,method='GET',headers={},body=''){
  return route({method,headers:{host:'localhost',origin:'http://localhost','x-room':'1',...headers},body},
    {writeHead(code){this.code=code;return this},end(s){return [this.code,JSON.parse(s)]}})
}
test('standalone, disabled, stopped and healthy are distinct',async()=>{
  assert.deepEqual(await call(bridge(null)),[200,{state:'notInstalled'}])
  const disabled=bridge('off',async()=>{throw Error()})
  assert.equal((await call(disabled,'POST'))[0],403)
  assert.deepEqual(await call(disabled),[503,{state:'stopped'}])
  assert.deepEqual(await call(bridge('off',async()=>Response.json({status:'ok'}))),[200,{state:'connected',enabled:false}])
})
test('weak staff answer sheet cannot reach Paperclip, only fixed demo leaves',async()=>{
  const requests=[]
  const replies=[{status:'ok'},[],{id:'company'},{id:'issue'},{id:'issue',status:'todo'},[],
    {status:'ok'},{id:'issue',status:'done'},[{body:'Six'}]]
  const route=bridge('on',async(url,options)=>{
    requests.push([url,options.body])
    return Response.json(replies.shift())
  })
  const sheet='weak staff answer sheet'
  for(const headers of [{'content-length':String(sheet.length)},{'transfer-encoding':'chunked'},{origin:'https://invalid.example'}])
    assert.ok((await call(route,'POST',headers,sheet))[0]>=400)
  assert.equal(requests.length,0)
  assert.equal((await call(route,'POST',{'x-sheet':sheet}))[1].task.status,'todo')
  assert.deepEqual((await call(route))[1].task,{id:'issue',status:'done',result:'Six'})
  assert.ok(!JSON.stringify(requests).includes(sheet))
  assert.deepEqual(requests.filter(r=>r[1]).map(([url,s])=>[new URL(url).pathname,JSON.parse(s)]),[
    ['/api/companies',{name:'Faran Campus Demo'}],
    ['/api/companies/company/issues',{title:'Demo: count classroom seats',description:'Demo room has two rows of three seats. Reply with the total.',status:'todo'}]])
})
