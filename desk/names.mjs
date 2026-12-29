import {GROUPS,UNITS} from '../campus/university.mjs'

const ROLES={teacher:['Lecturers, ','استادان '],head:['Head, ','مدیر گروه '],lead:['Programme lead, ','مدیر رشته ']}

// A desk id ("finance-office", "teacher:law") as people read it.
export function nameOf(desk,fa){
  const id=String(desk?.desk??desk??''),[kind,key]=id.split(':')
  if(key){const group=GROUPS.find(g=>g.id===key);return (ROLES[kind]?.[fa?1:0]||'')+(group?group[fa?'fa':'en']:key)}
  const unit=UNITS.find(u=>u.id===id)||UNITS.find(u=>u.id===desk?.unit)
  return unit?unit[fa?'fa':'en']:id
}

// Milliseconds as hours and minutes.
export function timeOf(ms,fa){
  const all=Math.round(ms/60000),h=Math.floor(all/60),m=all%60
  return [h?h+(fa?' ساعت':' h'):'',m||!h?m+(fa?' دقیقه':' min'):''].filter(Boolean).join(fa?' و ':' ')
}
