export async function checkUpdate(ask,open,request=fetch){
  const res=await request('https://api.github.com/repos/maddixmhn/faranlms/releases/latest',{signal:AbortSignal.timeout(10000)})
  if(!res.ok)throw Error()
  const {tag_name:tag,assets}=await res.json()
  const match=/^(?:android-)?v?(\d+)\.(\d+)\.(\d+)$/.exec(tag)
  if(!match)throw Error()
  const diff=match.slice(1).map((v,i)=>Number(v)-[1,4,0][i]).find(v=>v!==0)
  if(!diff||diff<0)return 'current'
  const apk=assets.find(a=>/^[\w.-]+\.apk$/i.test(a.name))
  if(!apk)throw Error()
  if(!ask(tag))return 'cancel'
  open('https://github.com/maddixmhn/faranlms/releases/download/'+tag+'/'+apk.name)
  return 'opened'
}
