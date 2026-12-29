import {words} from './words.mjs'

const escapePattern=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const phrases=new RegExp(Object.keys(words).sort((a,b)=>b.length-a.length).map(escapePattern).join('|'),'gu')
export function localize(text,fa){
  if(fa)return text.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d])
  return text.replace(phrases,key=>words[key]).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replaceAll('٬',',').replaceAll('←','→').replace(/ \.$/,'.')
}

export const workflows=[
  ['Role status','وضعیت نقش‌ها'],['Run history','تاریخچهٔ اجرا'],['Paperclip health','سلامت Paperclip'],
  ['Term management','ادارهٔ نیمسال'],['System status','وضعیت سامانه'],['Task monitoring','پایش کارها']
]
