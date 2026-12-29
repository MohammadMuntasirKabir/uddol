const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, shot } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  const apis = [];
  page.on('response', async resp => {
    const req = resp.request();
    if (!/api\.sharetrip\.net\/api\/v2\/hotel/.test(req.url())) return;
    try { apis.push({ method: req.method(), status: resp.status(), url: req.url(), postData: req.postData(), body: await resp.text() }); } catch (e) {}
  });
  await page.goto('https://sharetrip.net/hotel', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5500);
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 40 && r.width < 70 && r.height > 45; });
    if (btns.length) btns[btns.length - 1].click();
  });
  for (let i = 0; i < 15; i++) { await page.waitForTimeout(2000); if (!/\/hotel$/.test(page.url())) break; }
  await page.waitForTimeout(7000);
  const url = page.url();
  console.log('HOTEL URL', url);
  fs.writeFileSync(path.join(ROOT, 'raw', 'hotel-api-full.json'), JSON.stringify(apis, null, 2));
  for (const a of apis) {
    console.log(a.method, a.status, a.url);
    console.log('  post', (a.postData || '').slice(0, 500));
    console.log('  body', a.body.slice(0, 240));
  }

  // mobile peek
  const mctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    locale: 'en-US', timezoneId: 'Asia/Dhaka',
  });
  const mp = await mctx.newPage();
  await mp.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mp.waitForTimeout(9000);
  await shot(mp, '43-mobile-hotel-results.png');
  const mt = await mp.evaluate(() => document.body.innerText.slice(0, 500));
  console.log('MOBILE HOTEL TEXT', mt.replace(/\n+/g, ' | '));
  await browser.close();
})();
