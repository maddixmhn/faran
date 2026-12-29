const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 require('node:fs').mkdirSync('www',{recursive:true})
 const server=(await import('../room.mjs')).serve(0)
 await require('node:events').once(server,'listening')
 let browser
 try{
 browser=await chromium.launch({channel:'chrome'})
 for(const width of [1300,390])for(const lang of ['en','fa']){
 const page=await browser.newPage({viewport:{width,height:900},permissions:['clipboard-write','clipboard-read'],hasTouch:width===390})
 page.setDefaultTimeout(4000)
 await page.goto('http://127.0.0.1:'+server.address().port)
 await page.waitForSelector('.row',{state:'attached'})
 if(lang==='fa')await page.click('#language')
 assert.equal(await page.locator('html').getAttribute('lang'),lang)
 const check=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await check()
 await page.screenshot({path:'www/room-'+width+lang+'.png'})
 assert.equal(await page.locator('table').isVisible(),false)
 const fps=await page.evaluate(()=>new Promise(resolve=>{
   let count=0,start
   function sample(now){
     start??=now
     if(now-start>=1500)return resolve(Math.round(count*1000/(now-start)))
     count++
     requestAnimationFrame(sample)
   }
   requestAnimationFrame(sample)
 }))
 console.log(width,lang,fps,'animation frames per second')
 const canvas=await page.locator('canvas').boundingBox()
 const narrow=canvas.width/canvas.height<.92
 const k=Math.min(canvas.width/(narrow?516:900),canvas.height/(narrow?810:700))
 const x=canvas.x+canvas.width/2+(narrow?-128:0)*k,y=canvas.y+canvas.height/2+(narrow?-240:-210)*k
 if(width===390)await page.touchscreen.tap(x,y)
 else await page.mouse.click(x,y)
 await page.waitForSelector('nav button')
 await page.keyboard.press('Escape')
 await page.waitForFunction(()=>!document.querySelector('nav button'))
 await page.click('#table')
 for(let i=1;i<=4;i++){
 await page.locator('.row').first().click()
 await page.waitForFunction(i=>document.querySelectorAll('nav button').length===i,i)
 await check()
 }
 await page.click('#ledger .close')
 await page.click('[data-key=run]')
 await page.waitForSelector('body.dark')
 await page.waitForSelector('body:not(.dark)')
 await page.waitForSelector('#tree circle')
 await page.screenshot({path:'www/student-'+width+lang+'.png'})
 await page.waitForFunction(()=>document.querySelector('#tree').innerText.match(/Grade|نمره/))
 for(const value of [true,false]){
 await page.click('input')
 await page.waitForFunction(async v=>(await (await fetch('/state')).json()).enabled===v,value)
 }
 await page.locator('nav button').first().click()
 await page.waitForSelector('.row',{state:'attached'})
 await page.click('#menu')
 assert.match(await page.getAttribute('#download','href'),/faran\/releases$/)
 for(let i=0;i<3;i++){
 await page.click('[data-os="'+i+'"]')
 await check()
 for(const b of await page.locator('[data-copy]').all()){
 await b.click()
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),await b.evaluate(el=>el.previousElementSibling.textContent))
 }
 }
 await page.click('#landing .close')
 assert.equal(await page.textContent('#error'),'')
 console.log(width,lang,'passed')
 await page.close()
 }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e.message.slice(0,250));process.exitCode=1})
