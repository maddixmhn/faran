const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {resolve,sep}=require('node:path')
const {mkdtempSync}=require('node:fs')

async function check(){
  const {UNITS}=await import('../campus/university.mjs')
  const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})
  try{
    const out=mkdtempSync('.administration-shots-')
    console.log(out)
    const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.name))
    page.setDefaultTimeout(8000)
    await page.route('**/*',route=>{
      const url=new URL(route.request().url()),path=resolve('.'+url.pathname)
      if(url.origin!=='http://localhost'||!path.startsWith(process.cwd()+sep))return route.abort()
      if(url.pathname==='/state')return route.fulfill({status:404})
      return route.fulfill({path,...(path.endsWith('.mjs')?{contentType:'text/javascript'}:{})})
    })
    for(const width of [1300,390])for(const lang of ['en','fa']){
      const fa=lang==='fa'
      await page.setViewportSize({width,height:844})
      const shot=async name=>{
        await page.evaluate(()=>document.fonts.ready)
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        assert.deepEqual(errors,[])
        await page.screenshot({path:out+'/'+width+'-'+lang+'-'+name+'.png'})
      }
      await page.goto('http://localhost/index.html')
      await page.waitForSelector('#admin:not(:empty)')
      if(fa)await page.click('#language')
      await shot('campus')
      const box=await page.locator('canvas').boundingBox()
      await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
      await page.waitForSelector('#offices[open]')
      await page.click('#office-founders-floor > summary')
      await page.click('#office-trustees-unit > summary')
      await shot('floors')
      for(const u of UNITS){
        const el=page.locator('#office-'+u.id+'-unit')
        assert.ok((await el.locator('summary').textContent()).includes(u[lang]))
        assert.ok(await el.locator('p').count())
      }
      await page.click('#offices .close')
      await page.goto('http://localhost/desk/index.html'+(fa?'?fa':''))
      for(const index of [0,2,1]){
        const filter=page.locator('aside [aria-pressed]').nth(index)
        await filter.click()
        assert.equal(await filter.getAttribute('aria-pressed'),'true')
      }
      await page.locator('canvas').focus()
      await page.keyboard.press('ArrowRight')
      const pageLabel=await page.locator('canvas').getAttribute('aria-label')
      assert.ok(UNITS.some(u=>pageLabel.includes(u[lang])))
      await shot('map')
      if(width===390)await page.click('#menu')
      await page.click('nav button:first-child')
      await page.locator('nav').getByText(fa?'ساختار اداری':'Administration',{exact:true}).click()
      await page.click('#unit-trustees summary')
      await shot('tree')
      for(const u of UNITS)assert.equal(await page.textContent('#unit-'+u.id+' summary'),u[lang])
      await page.goto('http://localhost/university/about.html')
      await page.click('nav a[href="/university/administration.html"]')
      if(fa)await page.click('a[href="#fa"]')
      await shot('public')
      for(const u of UNITS)assert.ok(await page.isVisible('#'+lang+'-'+u.id))
    }
  }finally{await browser.close()}
}
check().catch(e=>{console.error(e.message.slice(0,230));process.exitCode=1})
