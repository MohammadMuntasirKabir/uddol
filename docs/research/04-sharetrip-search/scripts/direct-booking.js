const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, shot } = require('./lib');

(async () => {
  const target = process.argv[2] || 'https://sharetrip.net/flight-booking';
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  const net = [];
  ctx.on('response', async resp => {
    const req = resp.request();
    if (req.resourceType() === 'document' || /api\.sharetrip\.net/.test(req.url())) {
      let body = null;
      if (/api\.sharetrip\.net/.test(req.url())) { try { body = (await resp.text()).slice(0, 300); } catch (e) {} }
      net.push({ method: req.method(), status: resp.status(), type: req.resourceType(), url: req.url().slice(0, 240), body });
    }
  });
  await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(1000);
    console.log('T', (i + 1) * 1000, await page.evaluate(() => location.pathname + location.search.slice(0, 60)), '| len', await page.evaluate(() => document.body.innerText.length));
  }
  console.log('FINAL', page.url());
  console.log('TEXT', (await page.evaluate(() => document.body.innerText.slice(0, 1200))).replace(/\n+/g, ' | '));
  await shot(page, '15-direct-flight-booking.png');
  console.log('NET:');
  for (const n of net) console.log(n.method, n.status, n.type, n.url, '|', (n.body || '').slice(0, 120));
  await browser.close();
})();
