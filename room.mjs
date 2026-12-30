import {bridge} from './paperclip.mjs'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createRoom,architecture} from './campus/room.mjs'
import status from './api/project-status.js'

export function handler(room){
  const paperclip=bridge()
  const files={'/film.mjs':'film.mjs','/tower.svg':'tower.svg','/':'index.html','/room.css':'room.css','/view.mjs':'view.mjs','/updates.mjs':'updates.mjs','/topology/brand/Vazirmatn.woff2':'topology/brand/Vazirmatn.woff2'}
  for(const file of ['desk/map.mjs','desk/names.mjs','campus/administration.mjs','campus/room.mjs','campus/sim.mjs','campus/university.mjs','campus/scene.mjs','campus/console.html','campus/console.css','campus/console.mjs','campus/engine.mjs','docs/project-status.json','dashboard.html','portal.html','studio.css','studio.js','app.js','site.css','login.html','gate.js','library/index.html','library/library.css','library/library.mjs','library/items.mjs','desk/index.html','desk/start.mjs','desk/lab.html','desk/capacity.html','docs/registration-trace.json','desk/desk.css','desk/desk.mjs','desk/bridge.mjs','desk/xray/core.mjs','desk/xray/run.mjs','desk/xray/room/evaluate.mjs',...['index.html','capacity.html','capacity.css','capacity.mjs','lab.css','lab.mjs','catalog.json','metrics.mjs','queue-model.mjs','papaparse-5.7.0.js'].map(name=>'desk/xray/lab/'+name)])files['/'+file]=file
  files['/university.css']='university.css'
  for(const slug of ['about','administration','admissions','contact','economics','education','engineering','faculties',
    'finance','languages','law','management','project','research','social','student-services','technology']){
    files['/university/'+slug+'.html']='university/'+slug+'.html'
  }
  files['/topology/brand/faran-reference.webp']='topology/brand/faran-reference.webp'
  return async(req,res)=>{
    const end=(code,body)=>res.writeHead(code).end(body)
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'self'; base-uri "+(['/desk/lab.html','/desk/capacity.html'].includes(req.url)?"'self'":"'none'"))
    if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host))return end(403)
    if(req.url==='/api/project-status')return status(req,res)
    if(req.method==='GET' && Object.hasOwn(files,req.url)){
      const file=files[req.url]
      res.setHeader('Content-Type',({webp:'image/webp',js:'text/javascript',json:'application/json',svg:'image/svg+xml',html:'text/html',css:'text/css',mjs:'text/javascript',woff2:'font/woff2'})[file.split('.').pop()])
      try{return end(200,await readFile(new URL(file,import.meta.url)))}catch{return end(404)}
    }
    res.setHeader('Content-Type','application/json')
    if(req.url==='/paperclip')return paperclip(req,res)
    if(req.method==='POST'){
      if(req.headers.origin!=='http://'+req.headers.host || req.headers['x-room']!=='1')return end(403)
      room.clock()
      if(req.url==='/review')room.review()
      else if(['/on','/off'].includes(req.url))room.state.enabled=req.url==='/on'
      else return end(404)
    }else if(req.method!=='GET'||req.url!=='/state')return end(404)
    const id=Number(req.headers['x-node']||0)
    const {nodes,...summary}=room.state
    if(!Number.isInteger(id)||!nodes[id])return end(400)
    const visible=new Set()
    for(let i=id;i>=0;i=nodes[i].parent)visible.add(i)
    const items=nodes.flatMap((n,i)=>visible.has(i)||n.parent===id?[{...n,id:i,student:i===id?n.student:undefined}]:[])
    if(req.headers['x-scene']==='1')summary.buildings=architecture(nodes)
    end(200,JSON.stringify({...summary,items}))
  }
}
export function serve(port=4600,host='127.0.0.1'){
  const room=createRoom()
  const server=createServer(handler(room))
  const timer=setInterval(()=>{room.tick();room.clock()},2000)
  timer.unref()
  server.on('close',()=>clearInterval(timer))
  return server.listen(port,host)
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)serve(4600,process.env.CONTAINER==='yes'?'0.0.0.0':'127.0.0.1')
