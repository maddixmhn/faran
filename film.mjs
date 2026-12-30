export function activity(n,minute){
  return {awake:n.queue>0||n.at>0&&minute-n.at<3,speed:n.done?n.done/n.wait:0}
}
export function rooms(all,dept){
  return all.filter(n=>all[n.parent]?.parent===dept)
}

export function film(canvas,go,back){
  const ctx=canvas.getContext('2d'), motion=matchMedia('(prefers-reduced-motion: reduce)')
  let model,layer,hits=[],traffic=[],hover,transition,width,height,scale,ox,oy,focus
  let c,ink,paper
  function line(points,fill,weight=1){
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    c.strokeStyle=ink;c.lineWidth=weight;c.stroke()
  }
  function dot(x,y,r,color=ink){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  function text(str,x,y,size=15,bold=true){
    c.font=(bold?'bold ':'')+size+'px Arial,Vazir'
    c.textAlign='center';c.fillStyle=ink;c.fillText(str,x,y)
  }
  function person(x,y,s,phase){
    c.save();c.translate(x,y);c.scale(s,s)
    dot(0,-12,2.2);line([[0,-9],[0,-4]],null,3)
    const stride=1.6+Math.sin(phase)*1.5
    line([[-stride,0],[0,-5],[stride,0]],null,1.5)
    line([[-3,-5],[0,-9],[3,-6]],null,1.3);c.restore()
  }
  function tree(x,y,s){
    c.save();c.translate(x,y);c.scale(s,s)
    line([[0,0],[0,-17]],null,2)
    for(let i=0;i<3;i++){
      const h=-6-i*6
      line([[-8+i*2,h],[0,h-14],[8-i*2,h]],ink)
    }
    c.restore()
  }
  function tag(n,x,y,size=16,limit=Infinity){
    const str=model.label(n)
    c.font='bold '+size+'px Arial,Vazir'
    size=Math.min(size,size*limit/Math.max(1,c.measureText(str).width))
    c.font='bold '+size+'px Arial,Vazir'
    const w=c.measureText(str).width+14
    c.fillStyle=paper;c.fillRect(x-w/2,y-size,w,size+7)
    text(str,x,y,size)
  }
  function building(n,x,y,floors,zoom){
    const {all,minute,level}=model
    c.save();c.translate(x,y);c.scale(zoom,zoom)
    const top=-floors.length*17-12
    // Receding wing, glazed frontage and a parapet around the roof.
    for(let i=0;i<30;i+=3)line([[-70+i,0],[i,32],[86+i,-8]],null,.6)
    line([[-78,-25],[-78,top-25],[-16,top],[-16,0]],ink)
    line([[-16,0],[-16,top],[78,top-38],[78,-38]],paper,1.6)
    floors.forEach((f,j)=>{
      const h=-5-17*j
      const windows=rooms(all,f.id)
      windows.forEach((r,k)=>{
        const a=-11+k*22,b=h-(a+16)*.404
        const lit=activity(r,minute).awake
        line([[a,b],[a,b-11],[a+18,b-18.3],[a+18,b-7.3]],lit?'white':'#222',1.3)
        line([[a+9,b-4],[a+9,b-15]])
        if(lit)line([[a+2,b-2],[a+16,b-7.6]],null,2)
      })
      c.save();ink=paper
      for(let k=0;k<5;k++)line([[-72+k*11,h-22+k*4.4],[-72+k*11,h-29+k*4.4]],null,3)
      c.restore();ink=model.dark?'white':'black'
    })
    line([[-78,top-25],[16,top-63],[78,top-38],[-16,top]],paper,1.6)
    line([[-69,top-25],[16,top-59],[69,top-38],[-16,top-4],[-69,top-25]])
    for(let j=0;j<3;j++){
      const a=-32+j*12
      line([[a,top-25-j*5],[a+24,top-35-j*5],[a+36,top-30-j*5],[a+12,top-20-j*5]],ink)
    }
    line([[29,top-38],[29,top-70]],null,1.5)
    line([[29,top-70],[47,top-64],[29,top-59]],ink)
    c.restore()
    if(!level){
      tag(n,x,y+44*zoom,model.mobile?18:16)
      hits.push({n,x,y:y+top*zoom/2,w:190*zoom,h:(105-top)*zoom})
    }
    traffic.push({n,x:x+15*zoom,y:y-3*zoom,s:zoom})
  }
  function campus(){
    const {children,all,mobile}=model
    const points=mobile?[[130,219],[386,245],[95,495],[414,495],[130,690],[386,730]]:
      [[450,208],[173,285],[727,285],[173,510],[727,510],[450,607]]
    const cx=mobile?258:450,cy=mobile?370:365
    for(const [x,y] of points){
      for(const d of [-11,11]){
        c.setLineDash([3,5]);line([[x+d,y],[cx+d,cy]],null,.9);c.setLineDash([])
      }
    }
    if(!mobile){
      for(const d of [0,7,23]){
        line([[450,37-d],[870+d,306],[870+d,440],[450,672+d],[30-d,440],[30-d,306],[450,37-d]],null,.7)
      }
    }
    for(let i=0;i<130;i++){
      const x=20+(i*137%(mobile?475:860)),y=35+(i*79%(mobile?730:615))
      if(points.some(([a,b])=>Math.abs(x-a)<109&&y>b-182&&y<b+56)||Math.hypot(x-cx,y-cy)<77)continue
      if(!mobile&&Math.abs(x-cx)*.64+Math.abs(y-cy)>335)continue
      tree(x,y,.5+i%5*.14)
    }
    const hall={id:'admin',label:['Administration','ساختمان اداری']}
    c.save()
    c.translate(cx,cy)
    line([[-55,18],[-55,-40],[55,-40],[55,18],[-55,18]],paper)
    for(let i=-42;i<=42;i+=14)line([[i-3,17],[i-3,-36],[i+3,-36],[i+3,17]],ink)
    line([[-64,-40],[0,-72],[64,-40],[-64,-40]],paper,2)
    dot(0,-53,6)
    for(let i=0;i<3;i++)line([[-59-i*4,19+i*4],[59+i*4,19+i*4]],null,2)
    c.restore()
    tag(hall,cx,cy+49,18,mobile?128:180)
    hits.push({n:hall,x:cx,y:cy-9,w:134,h:128})
    children.forEach((n,i)=>building(n,...points[i],all.filter(a=>a.parent===n.id),mobile?1:1.13))
  }
  function detail(){
    const {n,children,level,mobile,label,minute}=model
    const w=mobile?516:900,h=mobile?810:700
    if(level===4){
      const s=n.student
      // An individual desk. Each bend is a recorded grade, oldest at left.
      const cx=w/2,cy=h*.44
      line([[cx-155,cy+21],[cx-62,cy-28],[cx+155,cy+21],[cx+62,cy+70]],paper,2)
      for(const [x,y] of [[-155,21],[155,21],[62,70]])line([[cx+x,cy+y],[cx+x,cy+y+46]],null,4)
      person(cx-23,cy,11,n.id)
      line([[cx-68,cy+5],[cx-11,cy-18],[cx+68,cy+7],[cx+11,cy+32]],paper,2)
      line([[cx-30,cy-9],[cx+39,cy+20]],null,2)
      for(let j=0;j<5;j++)line([[cx-43+j*7,cy+5+j*2],[cx-20+j*7,cy-4+j*2]])
      const path=s.year.map((v,i)=>[70+(w-140)*i/Math.max(1,s.year.length-1),h*.94-v*1.35])
      if(path.length){
        line(path,null,2)
        for(const [x,y] of path)dot(x,y,path.length>60?1.5:4)
        const [x,y]=path.at(-1)
        text(model.latest,x,y-14,18)
      }
      text(label(n),w/2,h*.62,27)
      text(model.habit,w/2,h*.68,20,false)
      return
    }
    const cols=level===1?1:level===2?2:mobile?4:6
    const rows=Math.ceil(children.length/cols),dy=Math.min(145,(h-100)/rows),dx=(w-60)/cols
    children.forEach((a,i)=>{
      const x=30+dx*(i%cols+.5),y=h/2+dy*(Math.floor(i/cols)-(rows-1)/2)
      const active=activity(a,minute).awake
      if(level===1){
        const l=43,r=w-72
        line([[l,y+24],[l,y-26],[r,y-26],[r,y+24]],paper,2)
        line([[l,y-26],[l+28,y-44],[r+28,y-44],[r,y-26]],paper)
        line([[r,y+24],[r,y-26],[r+28,y-44],[r+28,y+6]],ink)
        rooms(model.all,a.id).forEach((room,j)=>{
          c.fillStyle=activity(room,minute).awake?'white':'#222'
          c.fillRect(r-149+j*36,y-17,30,31);c.strokeRect(r-149+j*36,y-17,30,31)
        })
        tag(a,x-82,y+6,mobile?15:19,w-265)
      }else if(level===2){
        line([[x-98,y+12],[x-98,y-53],[x+65,y-53],[x+98,y-28],[x+98,y+12]],active?paper:'#555',2)
        for(let k=0;k<5;k++)c.strokeRect(x-80+k*34,y-41,25,24)
        tag(a,x,y+39,19)
        text(label(model.all[a.parent]),x,y+61,16,false)
      }else{
        person(x,y-7,2.4,i)
        line([[x-31,y],[x-21,y-9],[x+31,y-9],[x+21,y]],paper,2)
        tag(a,x,y+21,mobile?15:16,dx-15)
      }
      hits.push({n:a,x,y,w:dx-4,h:dy-3})
      traffic.push({n:a,x:level===1?x+70:x,y:y+(level===1?26:5),s:level===3?.5:.8})
    })
  }
  function rebuild(){
    if(!model)return
    width=canvas.clientWidth;height=canvas.clientHeight
    const ratio=Math.min(devicePixelRatio,2)
    if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
    }
    model.mobile=width/height<.92
    const w=model.mobile?516:900,h=model.mobile?810:700
    scale=Math.min(canvas.width/w,canvas.height/h)
    ox=(canvas.width-w*scale)/2;oy=(canvas.height-h*scale)/2
    layer=document.createElement('canvas');layer.width=canvas.width;layer.height=canvas.height
    c=layer.getContext('2d');c.setTransform(scale,0,0,scale,ox,oy)
    ink=model.dark?'white':'black';paper=model.dark?'black':'white'
    hits=[];traffic=[];hover=null
    if(model.level)detail();else campus()
  }
  new ResizeObserver(rebuild).observe(canvas)
  function draw(now){
    if(!layer)return
    c=ctx;c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height)
    const u=transition?Math.min(1,(now-transition.start)/650):1
    if(u<1){
      const {old,x,y,reverse}=transition
      const k=u*u*(3-2*u),z=reverse?1-.6*k:1+2*k
      c.globalAlpha=1-k;c.setTransform(z,0,0,z,(canvas.width/2-z*x)*k,(canvas.height/2-z*y)*k)
      c.drawImage(old,0,0);c.resetTransform();c.globalAlpha=k
      const q=reverse?2-k:.5+k*.5
      c.setTransform(q,0,0,q,canvas.width*(1-q)/2,canvas.height*(1-q)/2)
    }else transition=null
    c.drawImage(layer,0,0);c.globalAlpha=1
    c.translate(ox,oy);c.scale(scale,scale)
    if(hover)c.strokeRect(hover.x-hover.w/2,hover.y-hover.h/2,hover.w,hover.h)
    const time=motion.matches?0:now/1000
    for(const {n,x,y,s} of traffic){
      const {awake,speed}=activity(n,model.minute)
      if(!awake)continue
      const phase=time*(.3+speed*4)+n.id
      if(model.level<3){
        for(let i=0;i<n.queue;i++){
          const count=model.level===1?32:20
          const a=(i%count-count*.4)*5,b=Math.floor(i/count)*3.2
          person(x+(a+Math.sin(phase+i)*3)*s,y+(b-a*.36+6)*s,s*.73,phase*6+i)
        }
        person(x+Math.sin(phase)*55*s,y+12-Math.sin(phase)*20*s,s,phase*8)
      }
      if(n.queue||n.at===model.minute){
        const p=phase%1,a=x+s*(p-.5)*68,b=y-s*(14+Math.sin(p*Math.PI)*42)
        dot(a,b,5,paper);line([[a-6,b],[a+6,b]],null,2);line([[a,b-6],[a,b+6]],null,2)
      }
    }
  }
  function frame(now){
    draw(now)
    if(!motion.matches||transition)requestAnimationFrame(frame)
  }
  motion.addEventListener?.('change',()=>{if(!motion.matches)requestAnimationFrame(frame)})
  requestAnimationFrame(frame)
  function pick(e){
    const r=canvas.getBoundingClientRect(),x=((e.clientX-r.left)*canvas.width/width-ox)/scale,y=((e.clientY-r.top)*canvas.height/height-oy)/scale
    return hits.find(h=>Math.abs(x-h.x)<h.w/2&&Math.abs(y-h.y)<h.h/2)
  }
  function enter(h){if(h?.n.id==='admin')return go('admin');if(h){focus=h;go(h.n.id)}}
  canvas.onpointermove=e=>{hover=pick(e);canvas.style.cursor=hover?'pointer':'default';if(motion.matches)draw(performance.now())}
  canvas.onpointerleave=()=>hover=null
  canvas.onclick=e=>enter(pick(e))
  let last=-Infinity
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||!e.deltaY||!model||!model.level&&e.deltaY<0||model.level===4&&e.deltaY>0)return
    e.preventDefault()
    if(e.timeStamp-last>700)e.deltaY>0?enter(pick(e)||hits[0]):back()
    last=e.timeStamp
  },{passive:false})
  return next=>{
    if(model&&next.n.id!==model.n.id&&!motion.matches){
      const h=focus||hits.find(a=>a.n.id===next.n.id)
      transition={old:layer,start:performance.now(),reverse:next.level<model.level,x:h?ox+h.x*scale:canvas.width/2,y:h?oy+h.y*scale:canvas.height/2}
      focus=null
    }
    model=next;rebuild();draw(performance.now())
  }
}
