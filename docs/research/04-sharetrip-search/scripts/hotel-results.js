const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  const apis = [];
  page.on('response', async resp => {
    const req = resp.request();
    if (!/api\.sharetrip\.net/.test(req.url())) return;
    if (!/hotel|place|search/i.test(req.url())) return;
    let body = null; try { body = (await resp.text()).slice(0, 4000); } catch (e) {}
    apis.push({ method: req.method(), status: resp.status(), url: req.url().slice(0, 400), postData: (req.postData() || '').slice(0, 1500), body });
  });
  await page.goto('https://sharetrip.net/hotel', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5500);
  const clicked = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 40 && r.width < 70 && r.height > 45; });
    if (btns.length) { btns[btns.length - 1].click(); return btns.length; }
    return 0;
  });
  console.log('clicked', clicked);
  await page.waitForTimeout(3000);
  await shot(page, '41-hotel-after-search-click.png');
  for (let i = 0; i < 15; i++) {
    await page.waitForTimeout(2000);
    const url = page.url();
    if (!/\/hotel$/.test(url)) { console.log('URL NOW', url); break; }
  }
  await page.waitForTimeout(7000);
  console.log('FINAL URL', page.url());
  await shot(page, '42-hotel-results-desktop.png');
  const dom = await page.evaluate(() => ({ text: document.body.innerText.slice(0, 4000) }));
  console.log('TEXT:\n', dom.text.slice(0, 3000));
  fs.writeFileSync(path.join(ROOT, 'raw', 'hotel-results-url.txt'), page.url());
  fs.writeFileSync(path.join(ROOT, 'raw', 'hotel-results-dom.json'), JSON.stringify(dom, null, 2));
  fs.writeFileSync(path.join(ROOT, 'raw', 'hotel-api-calls.json'), JSON.stringify(apis, null, 2));
  console.log('APIS:');
  for (const a of apis) console.log(a.method, a.status, a.url.slice(0, 260), '| post:', a.postData.slice(0, 300), '\n   body:', (a.body || '').slice(0, 350));
  await browser.close();
})();
