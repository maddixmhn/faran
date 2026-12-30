import {UNITS,WORK} from './university.mjs'

const floors=[
  ['founders','Trustees and founders','هیئت امنا و مؤسسان'],
  ['president','President and council','ریاست و شورای دانشگاه'],
  ['deputy','Deputy president and offices','قائم‌مقام و دفترها'],
  ['academic-office','Academic','آموزش'],
  ['research-office','Research','پژوهش'],
  ['student-affairs','Student affairs','امور دانشجویی'],
  ['finance-office','Administration and finance','اداری و مالی'],
  ['technical','Technical','فنی']
]
const chart=new Map(UNITS.map(u=>[u.id,u]))
const roots=new Set(floors.map(([id])=>id))
function floorOf(unit){
  while(!roots.has(unit.id))unit=chart.get(unit.parent)
  return unit.id
}
const sum=(rows,key)=>rows.reduce((n,row)=>n+row[key],0)
export function administration(view){
  const units=UNITS.map(u=>{
    const people=view.agents.filter(a=>a.unit===u.id)
    const desks=view.desks.filter(d=>d.unit===u.id)
    const roles=new Set(desks.map(d=>d.desk.split(':')[0]))
    const work=Object.values(WORK).filter(([role])=>roles.has(role))
    const ended=sum(desks,'ended'),late=sum(desks,'late')
    return {...u,people,work,staff:people.length,working:people.filter(a=>a.working).length,
      waiting:sum(desks,'waiting'),late,share:ended?late/ended:null,
      load:people.length?sum(people,'load')/people.length:0}
  })
  return floors.map(([id,en,fa])=>{
    const rows=units.filter(u=>floorOf(u)===id)
    return {id,en,fa,units:rows,working:sum(rows,'working'),waiting:sum(rows,'waiting'),late:sum(rows,'late')}
  })
}
