import {localize,workflows} from './locale.mjs'
const fa=location.search==='?fa'
const root=document.documentElement
root.lang=fa?'fa':'en'
root.dir=fa?'rtl':'ltr'
const translate=text=>localize(text,fa)
const mast=document.querySelector('.mast')
const mark=document.createElement('img')
mark.src='../../../tower.svg'
mark.alt='ARX'
mark.width=30
mast.querySelector('.brand').prepend(mark)
if(fa)for(const link of mast.querySelectorAll('a'))link.search='?fa'
const toggle=document.createElement('a')
toggle.href=location.pathname+(fa?'':'?fa')
toggle.textContent=fa?'English':'فارسی'
mast.append(toggle)

// Translate presentation only. Keep file columns, task titles, form values and exports intact.
const workflowNames=new Map()
function visit(node){
  if(node.nodeType===3){
    const parent=node.parentElement
    if(!parent||parent.closest('script,style,footer,#mapping option:not([value=""]),.task-row strong'))return
    if(parent.closest('#group-rows')&&parent.matches('td:first-child')&&document.querySelector('#group-by').value!=='status')return
    let text=node.data
    if(parent.matches('#workflow option')){
      const title=workflows[parent.index]?.[+fa]??text
      workflowNames.set(text,title)
      text=title
    }else if(parent.matches('.task-row small')){
      for(const [name,title] of workflowNames)if(text.endsWith(name))text=text.slice(0,-name.length)+title
    }else if(parent!==toggle)text=translate(text)
    if(node.data!==text)node.data=text
    return
  }
  if(node.nodeType!==1)return
  for(const key of ['aria-label','placeholder','content']){
    if(node.hasAttribute(key))node.setAttribute(key,translate(node.getAttribute(key)))
  }
  for(const child of node.childNodes)visit(child)
}
visit(root)
new MutationObserver(records=>{
  for(const record of records)for(const child of record.addedNodes)visit(child)
}).observe(document.body,{childList:true,subtree:true})
const canvas=document.querySelector('#queue-chart')
if(canvas){
  const ctx=canvas.getContext('2d')
  const draw=ctx.fillText.bind(ctx)
  ctx.fillText=(text,...args)=>draw(translate(text),...args)
}
