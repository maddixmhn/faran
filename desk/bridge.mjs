import {evaluate} from './xray/room/evaluate.mjs'
import {analyze} from './xray/core.mjs'

const pick=(row,fields)=>Object.fromEntries(fields.split(' ').map(key=>{
  const value=row[key]
  if(value!==null && !['string','number','boolean'].includes(typeof value)) throw Error('Invalid public field '+key)
  return [key,value]
}))

export function inspect(view,events){
  const publicView={
    ...pick(view,'at source staff mood'),
    total:pick(view.total,'ended failed late'),
    agents:view.agents.map(a=>pick(a,'id unit desk fa en done failed pace')),
    desks:view.desks.map(d=>pick(d,'desk unit active waiting ended late load'))
  }
  const audit=analyze(events.map(e=>pick(e,'event_id occurred_at agent_id task_id status policy_version duration_ms')))
  return {...evaluate(publicView),audit}
}
