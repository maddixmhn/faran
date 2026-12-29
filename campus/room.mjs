import {createUniversity} from './sim.mjs'
import {GROUPS} from './university.mjs'

const names='Computer engineering|Software engineering|E-commerce|Computer networks|Online learning|Industrial management|Commerce|Business administration|Banking|Financial management|Technology management|Law|Private law|International law|Criminal law and criminology|Economics|Energy economics|Accounting|English translation|English teaching|Social work'.split('|')
export function createRoom(now=new Date()){
  const {people,programs}=createUniversity()
  const labels=[['Faran University','دانشگاه فاران']]
  const nodes=[{label:labels[0],parent:-1}]
  function add(parent,label){
    nodes.push({parent,label})
    return nodes.length-1
  }
  const faculties=new Map(GROUPS.map(g=>[g.id,add(0,[g.en,g.fa])]))
  const classes=new Map(programs.map((p,i)=>{
    const dept=add(faculties.get(p.group),[names[i],p.fa])
    return [p.id,[1,2].map(n=>{
      const prof=add(dept,['Professor '+(2*i+n),'استاد '+(2*i+n)])
      return [1,2].map(k=>add(prof,['Class '+k,'کلاس '+k]))
    }).flat()]
  }))
  const counts=new Map()
  const students=people.map((p,i)=>{
    const count=counts.get(p.program)||0
    counts.set(p.program,count+1)
    const id=add(classes.get(p.program)[count%4],['Student '+(i+1),'دانشجوی '+(i+1)])
    const s={pace:Math.round(p.effort*100),money:Math.round((1-p.money)*100),family:(i*37)%101,
      habit:i%3,gap:20+i%61,present:0,grade:null,year:[],history:[],plan:null}
    nodes[id].student=s
    return id
  })
  const state={nodes,minute:0,day:0,enabled:false,report:null}
  const pending=new Map()
  function record(id,act,delta=0,wait=null){
    for(;id>=0;id=nodes[id].parent){
      const n=nodes[id]
      n.queue+=delta
      if(wait!==null){n.done++;n.wait+=wait}
      n.act=act
      n.at=state.minute
    }
  }
  for(const n of nodes) Object.assign(n,{queue:0,done:0,wait:0,act:0,at:0})
  function tick(){
    state.minute++
    for(const [id,due] of pending){
      if(due>state.minute)continue
      const n=nodes[id]
      record(id,2,-1,state.minute-n.asked)
      pending.delete(id)
    }
    for(let i=state.minute%37;i<students.length;i+=37){
      const id=students[i],n=nodes[id]
      n.asked=state.minute
      pending.set(id,state.minute+1+(id+state.minute)%19)
      record(id,1,1)
    }
  }
  function review(){
    const day=++state.day
    let support=0,total=0
    for(const id of students){
      const s=nodes[id].student
      const attended=(day*31+id*13)%100 < 98-(s.money+s.family)/5
      s.present+=Number(attended)
      const benefit=s.plan===1?6:s.plan===0?2:0
      s.gap=Math.max(0,Math.min(100,s.gap+(attended?-1:4)-benefit))
      s.grade=Math.round((100-s.gap)*.6+s.pace*.25+15*s.present/day)
      s.plan=Number(s.grade<65)
      support+=s.plan
      total+=s.grade
      s.year.push(s.grade)
      if(s.year.length>365)s.year.shift()
      s.history.push({day,attended,grade:s.grade,plan:s.plan,benefit})
      if(s.history.length>30)s.history.shift()
      record(id,3+s.plan)
    }
    state.report={day,support,average:Math.round(total/students.length)}
  }
  let date=now.toDateString()
  function clock(time=new Date()){
    if(date!==time.toDateString() && state.enabled)review()
    date=time.toDateString()
  }
  tick()
  return {state,tick,review,clock}
}

// Floor and window activity only. Keep learner records on the selected branch.
export function architecture(nodes){
  return nodes.flatMap(({parent,student,queue,at,done,wait,label},id)=>
    student?[]:[{id,parent,queue,at,done,wait,label}])
}
