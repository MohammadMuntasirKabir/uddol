const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext } = require('./lib');

(async () => {
  const url = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-domestic.txt'), 'utf8').trim();
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  const trace = [];
  let phase = 'pre';
  ctx.on('request', req => { if (/login|flight-booking|register|signin/i.test(req.url())) trace.push({ phase, ev: 'req', m: req.method(), url: req.url().slice(0, 200) }); });
  ctx.on('response', resp => {
    const u = resp.url();
    if (/login|flight-booking/i.test(u)) trace.push({ phase, ev: 'resp', status: resp.status(), url: u.slice(0, 200), loc: resp.headers()['location'] || '', ct: resp.headers()['content-type'] || '' });
  });
  page.on('framenavigated', f => { if (f === page.mainFrame()) trace.push({ phase, ev: 'nav', url: f.url().slice(0, 200) }); });

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(8000);
  const link = page.locator('a').filter({ hasText: /^Select$/ }).first();
  const href = await link.getAttribute('href');
  console.log('href', href);

  phase = 'click';
  await link.click();
  const t0 = Date.now();
  const snaps = [];
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250);
    let st;
    try {
      st = await page.evaluate(() => ({
        url: location.pathname + location.search.slice(0, 60),
        title: document.title,
        text: document.body ? document.body.innerText.slice(0, 220).replace(/\n+/g, ' | ') : '',
        inputs: document.querySelectorAll('input').length,
        h: document.body ? document.body.innerText.length : 0,
      }));
    } catch (e) { st = { err: String(e).slice(0, 80) }; }
    snaps.push({ ms: Date.now() - t0, ...st });
    if (i === 1) await page.screenshot({ path: path.join(ROOT, 'screens', '14d-select-0.5s.png') });
    if (i === 5) await page.screenshot({ path: path.join(ROOT, 'screens', '14e-select-1.5s.png') });
    if (i === 11) await page.screenshot({ path: path.join(ROOT, 'screens', '14f-select-3s.png') });
    if (i === 23) await page.screenshot({ path: path.join(ROOT, 'screens', '14g-select-6s.png') });
  }
  fs.writeFileSync(path.join(ROOT, 'raw', 'select-cta-trace.json'), JSON.stringify({ href, trace, snaps }, null, 2));
  console.log('TRACE', JSON.stringify(trace, null, 1));
  console.log('SNAP URLS/TITLES:');
  for (const s of snaps) console.log(s.ms, s.url, '|', s.title, '|', (s.text || '').slice(0, 120), '| inputs', s.inputs, 'h', s.h);
  await browser.close();
})();
