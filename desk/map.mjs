// Candidates arrive in priority order. Reserve each accepted rectangle, including its padding.
export function placeLabels(items,w,h){
  const boxes=[]
  for(const item of items){
    const {x,y,width}=item
    if(width>w-8)continue
    const left=Math.max(4,Math.min(w-width-4,x-width/2))
    for(const dy of [-43,17,-73,47]){
      const top=y+dy
      if(top<3||top+26>h)continue
      if(boxes.some(b=>left<b.left+b.width+4&&left+width+4>b.left&&top<b.top+29&&top+29>b.top))continue
      boxes.push({...item,left,top})
      break
    }
  }
  return boxes
}

export function campusMap(canvas,pick){
  const c=canvas.getContext('2d')
  let state,angle=0,last,frame,nodes=[],labels=[],hover,visible=true,stopped=false
  function draw(now){
    if(!state||!visible||!c.clearRect)return
    const {view,night,focus,paused,label,fa}=state
    const {width:w,height:h}=canvas.getBoundingClientRect()
    if(!w||!h)return
    const scale=Math.min(devicePixelRatio,2)
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
      c.setTransform(scale,0,0,scale,0,0)
    }
    if(last&&!paused)angle+=Math.min(60,now-last)*.000035
    last=now
    const ink=night?'#fff':'#111',paper=night?'#000':'#fff'
    c.clearRect(0,0,w,h)
    const rx=w*.46,ry=h*.415
    function point(a,r){
      const depth=Math.sin(a+angle)*r
      return {x:w/2+Math.cos(a+angle)*rx*r*(1+depth*.18),y:h*.46+depth*ry*(1+depth*.15)}
    }
    c.fillStyle=ink;c.strokeStyle=ink
    c.globalAlpha=night?.33:.56
    for(let i=0;i<view.students;i++){
      const a=i*2.399963, r=.81+.19*Math.sqrt(i/view.students)
      const {x,y}=point(a+Math.floor(a%6.283*3)*.008,r)
      c.fillRect(x,y,1.65,1.65)
    }
    const rings=[['president'],[],[],[]]
    for(const d of view.desks)if(d.desk!=='president')rings[d.desk.includes(':')?3:rings[1].length<10?1:2].push(d.desk)
    nodes=[]
    c.globalAlpha=.18
    rings.forEach((ids,j)=>{
      const r=[0,.22,.46,.705][j]
      c.beginPath()
      for(let i=0;i<=120;i++){const p=point(i*Math.PI/60,r);c.lineTo(p.x,p.y)}
      c.stroke()
      ids.forEach((id,i)=>{
        const d=view.desks.find(d=>d.desk===id)
        if(!d)return
        const a=i*Math.PI*2/ids.length+j*.36
        const p=point(a,r),parent=point(a-.18,Math.max(0,r-.24))
        c.beginPath();c.moveTo(parent.x,parent.y);c.lineTo(p.x,p.y);c.stroke()
        nodes.push({...p,d,priority:id===focus?Infinity:id===hover?1e9:d.late})
      })
    })
    nodes.sort((a,b)=>b.priority-a.priority)
    for(const {x,y,d} of nodes){
      const hot=d.desk===focus||d.desk===hover
      const size=Math.min(w<600?6:11,3+Math.sqrt(d.staff||1))+(hot?3:0)
      c.globalAlpha=d.late||hot?1:.45
      c.fillStyle=d.late||hot?ink:paper
      c.beginPath();c.arc(x,y,size,0,7);c.fill();c.stroke()
      if(d.load){
        c.lineWidth=2
        c.beginPath();c.arc(x,y,size+2,-Math.PI/2,Math.PI*(2*Math.min(1,d.load)-.5));c.stroke()
        c.lineWidth=1
      }
      if(d.late||hot){
        c.beginPath();c.arc(x,y,size+4,0,7);c.stroke()
        if(hot){c.beginPath();c.arc(x,y,21,0,7);c.stroke()}
      }
    }
    c.globalAlpha=1;c.font='600 13px Vazir, Arial';c.direction=fa?'rtl':'ltr'
    labels=placeLabels(nodes.slice(0,w<600?3:7).map(n=>{
      const text=label(n.d)
      return {...n,text,width:Math.ceil(c.measureText(text).width)+18}
    }),w,h)
    for(const b of labels){
      c.beginPath();c.moveTo(b.x,b.y);c.lineTo(b.left+b.width/2,b.top+13);c.stroke()
    }
    for(const b of labels){
      c.fillStyle=ink;c.fillRect(b.left,b.top,b.width,25)
      c.fillStyle=paper;c.textAlign='center';c.textBaseline='middle'
      c.fillText(b.text,b.left+b.width/2,b.top+13)
    }
  }
  function refresh(){
    if(stopped)return
    cancelAnimationFrame(frame)
    draw(performance.now())
    if(visible&&!state?.paused)frame=requestAnimationFrame(refresh)
  }
  function hit(e){
    const x=e.offsetX,y=e.offsetY
    return (labels.find(b=>x>=b.left&&x<=b.left+b.width&&y>=b.top&&y<=b.top+25)
      ??nodes.filter(n=>Math.hypot(n.x-x,n.y-y)<14).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0])?.d.desk
  }
  function select(step){
    const desks=state.view.desks
    const index=desks.findIndex(d=>d.desk===hover)
    const current=desks[(index+step+desks.length)%desks.length]
    hover=current?.desk
    if(current)canvas.setAttribute('aria-label',state.label(current))
    refresh()
  }
  canvas.onfocus=()=>{if(!hover)select(1)}
  canvas.onblur=()=>{hover=null;refresh()}
  canvas.onkeydown=e=>{
    if(e.key==='Enter'&&hover)pick(hover)
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      select(e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:1)
    }
  }
  canvas.onclick=e=>{const id=hit(e);if(id)pick(id)}
  canvas.onpointermove=e=>{hover=hit(e);canvas.style.cursor=hover?'pointer':'';if(state.paused)refresh()}
  canvas.onpointerleave=()=>{if(globalThis.document?.activeElement!==canvas)hover=null;refresh()}
  const resize=new ResizeObserver(refresh);resize.observe(canvas)
  const observer=globalThis.IntersectionObserver&&new IntersectionObserver(([e])=>{visible=e.isIntersecting;refresh()})
  observer?.observe(canvas)
  return {update(next){state=next;refresh()},stop(){stopped=true;cancelAnimationFrame(frame);resize.disconnect?.();observer?.disconnect()}}
}
