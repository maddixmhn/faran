// The live lab with a real mouse: run, draw a line, agents, map, services, and a Linux that answers.
// BASE=http://localhost:4881 PW=... CHROME=... node tests/lab-browser.cjs [width] [en|fa] [folder for pictures]
const { chromium } = require(process.env.PW || 'playwright-core'), assert = require('node:assert/strict')
const base = process.env.BASE, width = +(process.argv[2] || 1300), lang = process.argv[3] || 'en', dir = process.argv[4]
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME }), page = await (await browser.newContext({ viewport: { width, height: 820 }, acceptDownloads: true })).newPage(), bad = []
  setTimeout(async () => { console.error('too slow'); await browser.close(); process.exit(1) }, 110000).unref()   // never leaves a browser behind
  page.setDefaultTimeout(15000); page.on('pageerror', e => bad.push(e.message)); page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) bad.push(r.status() + ' ' + r.url()) })
  const shot = async n => { if (dir) await page.screenshot({ path: `${dir}/lab-${width}-${lang}-${n}.png` }) }
  const go = h => page.evaluate(x => { location.hash = x }, h)
  await page.addInitScript(l => { localStorage['demo-admin'] = 'yes'; localStorage.lang = l }, lang)
  await page.goto(base + '/lab/'); await page.waitForSelector('.node')
  assert.equal(new URL(page.url()).hash, '#workflow')
  await page.click('.bar .main'); await page.waitForSelector('.runs li'); await page.waitForFunction(() => !document.querySelector('.bar .main').disabled)
  assert.equal(await page.locator('.node[data-state=error]').count(), 0); assert.ok(await page.locator('.node[data-state=done]').count() >= 4); await shot('workflow')
  const before = await page.locator('.node').count()
  await page.locator('.panel .add button').last().click(); assert.equal(await page.locator('.node').count(), before + 1)
  await page.locator('.zoom button').last().click()
  const a = page.locator('.node').first(), b = page.locator('.node').last(), cuts = await page.locator('.line.hit').count()
  await b.scrollIntoViewIfNeeded(); const p = await a.locator('.port.out').boundingBox(), q = await b.boundingBox()
  await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2); await page.mouse.down(); await page.mouse.move(q.x + 20, q.y + 20, { steps: 8 }); await page.mouse.up()
  assert.equal(await page.locator('.line.hit').count(), cuts + 1, 'a line drawn with the mouse')
  const m0 = await b.boundingBox(); await page.mouse.move(m0.x + m0.width / 2, m0.y + m0.height / 2); await page.mouse.down(); await page.mouse.move(m0.x + m0.width / 2 - 30, m0.y + m0.height / 2 + 24, { steps: 5 }); await page.mouse.up()
  assert.ok(Math.abs((await b.boundingBox()).x - m0.x + 30) < 3, 'a step follows the mouse')
  const [d] = await Promise.all([page.waitForEvent('download'), page.locator('.bar button', { hasText: /Export|خروجی/ }).click()]); assert.match(d.suggestedFilename(), /\.json$/)
  await page.reload(); await page.waitForSelector('.node'); assert.equal(await page.locator('.node').count(), before + 1, 'kept after a reload')
  await go('#agents'); await page.click('.bar .main'); await page.waitForFunction(() => +document.querySelectorAll('.lab tbody tr').length === 12); await page.waitForTimeout(5000)
  assert.ok(await page.locator('.board section p').count() > 2); await shot('agents')
  await page.locator('tbody button').first().click(); await page.waitForSelector('tbody .tag.stop'); await page.locator('tbody button').first().click()
  await go('#map'); await page.waitForSelector('.box.up'); await page.waitForTimeout(1500); assert.equal(await page.locator('.box').count(), 9); await shot('map')
  await go('#services'); await page.waitForFunction(() => document.querySelectorAll('.lab .tag.up').length >= 6); await shot('services')
  await go('#machine'); await page.click('.bar .main'); await page.waitForFunction(() => /% $/.test(document.querySelector('.term').textContent), null, { timeout: 45000 })
  await page.locator('.panel .add button').nth(1).click(); await page.waitForFunction(() => /-rw-------.*note/.test(document.querySelector('.term').textContent)); await shot('machine')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1); assert.deepEqual(bad, [])
  console.log('ok', width, lang); await browser.close()
})().catch(e => { console.error(String(e.stack).slice(0, 700)); process.exit(1) })
