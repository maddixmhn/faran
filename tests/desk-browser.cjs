// Optional local smoke check with an existing Playwright and Chrome.
const {chromium}=require('playwright')
const {resolve,sep}=require('node:path')
const assert=require('node:assert/strict')
const {mkdtempSync}=require('node:fs')

async function check(){
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const out=mkdtempSync('.desk-shots-')
    const page=await browser.newPage({reducedMotion:'no-preference'})
    page.setDefaultTimeout(45000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.name))
    await page.route('**/*',route=>{
      const url=new URL(route.request().url())
      const path=resolve('.'+url.pathname)
      if(url.origin!=='http://localhost'||!path.startsWith(process.cwd()+sep))return route.abort()
      return route.fulfill({path,...(path.endsWith('.mjs')?{contentType:'text/javascript'}:{})})
    })
    for(const width of [1300,390])for(const fa of [false,true]){
      await page.setViewportSize({width,height:844})
      const open=file=>page.goto('http://localhost/desk/'+file+(fa?'?fa':''))
      const click=label=>page.getByRole('button',{name:label,exact:true}).click()
      async function shot(name){
        await page.evaluate(()=>document.fonts.ready)
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        assert.equal(await page.locator('html').getAttribute('dir'),fa?'rtl':'ltr')
        await page.screenshot({path:out+'/'+width+'-'+(fa?'fa':'en')+'-'+name+'.png'})
      }
      await open('index.html')
      await click(fa?'مکث':'Pause')
      await shot('campus')
      await click(fa?'ادامه':'Resume')
      await page.locator('aside button').first().click()
      await page.locator('.row').first().click()
      await shot('finding')
      await click(fa?'بازگشت به دیرکردها':'Back to late requests')
      await page.locator('#filters button').click()
      if(width===390)await page.locator('#menu').click()
      await click('X-RAY ⌄')
      await click(fa?'اجراها':'Runs')
      await click(fa?'آزمون‌های من':'Own cases')
      await click(fa?'اجرای چهار عمل':'Run all operations')
      await page.locator('.step').first().waitFor()
      await shot('runs')
      await open('capacity.html')
      await page.locator('#queue-form button').first().click()
      await page.locator('#queue-results').waitFor()
      await shot('capacity')
      await open('lab.html')
      await page.locator('#archived').click()
      await page.locator('#calculate').click()
      await page.locator('#results').waitFor()
      await shot('lab')
      await page.locator('#show-university').click()
      await page.locator('#role-nodes button').first().click()
      await shot('roles')
      assert.deepEqual(errors,[])
    }
  }finally{await browser.close()}
}
check().catch(error=>{console.error(error.message.split('\n')[0]);process.exitCode=1})
