// No caller-supplied fields, IDs, roster or evaluation records cross this boundary.
export function bridge(mode = process.env.FARAN_PAPERCLIP, request = fetch) {
  const name = 'Faran Campus Demo'
  let issue, creating = false
  async function api(path, body) {
    const response = await request('http://127.0.0.1:3100/api' + path, {
      redirect: 'error', signal: AbortSignal.timeout(4000),
      ...(body && {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})
    })
    if (!response.ok) throw Error('Paperclip unavailable')
    return response.json()
  }
  function id(value) {
    if (!/^[a-zA-Z0-9-]+$/.test(value?.id ?? '')) throw Error('Invalid response')
    return value.id
  }
  return async function handle(req, res) {
    const send = (code, data) => res.writeHead(code).end(JSON.stringify(data))
    const post = req.method === 'POST'
    if (post) {
      if (mode !== 'on' || req.headers.origin !== 'http://' + req.headers.host ||
          req.headers['x-room'] !== '1') return send(403,{})
      if (req.headers['transfer-encoding'] || Number(req.headers['content-length'] || 0)) return send(400,{})
      if (creating) return send(409,{})
      creating = true
    } else if (req.method !== 'GET') return send(405,{})
    let healthy = false
    try {
      if (!mode) return send(200,{state:'notInstalled'})
      if ((await api('/health')).status !== 'ok') throw Error('Not ready')
      healthy = true
      const data = {state:'connected', enabled:mode === 'on'}
      if (post) {
        const company = (await api('/companies')).find(c => c.name === name) || await api('/companies',{name})
        issue = id(await api('/companies/'+id(company)+'/issues',{
          title:'Demo: count classroom seats', description:'Demo room has two rows of three seats. Reply with the total.', status:'todo'
        }))
      }
      if (issue) {
        const task = await api('/issues/'+issue)
        if (id(task) !== issue || typeof task.status !== 'string') throw Error('Invalid task')
        const comments = await api('/issues/'+issue+'/comments')
        const latest = comments.sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt))[0]
        data.task = {id:issue,status:task.status,result:latest?.body ?? null}
      }
      return send(200,data)
    } catch {
      return healthy ? send(502,{state:'connected',enabled:mode==='on',error:true}) : send(503,{state:'stopped'})
    } finally {
      if (post) creating = false
    }
  }
}
