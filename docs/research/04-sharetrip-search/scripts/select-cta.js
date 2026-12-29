const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

(async () => {
  const url = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-domestic.txt'), 'utf8').trim();
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  const events = [];
  const t0 = Date.now();
  const log = (kind, data) => events.push({ t: Date.now() - t0, kind, data });
  ctx.on('request', req => { if (req.resourceType() === 'document' || /api\.sharetrip\.net\/api\/v[12]\/flight/.test(req.url())) log('req', req.method() + ' ' + req.url().slice(0, 260)); });
  ctx.on('response', async resp => {
    const req = resp.request();
    if (req.resourceType() === 'document') log('doc', resp.status() + ' ' + resp.url().slice(0, 260) + ' loc=' + (resp.headers()['location'] || ''));
    else if (/api\.sharetrip\.net\/api\/v[12]\/flight/.test(req.url())) log('api', req.method() + ' ' + resp.status() + ' ' + req.url().slice(0, 200) + ' body=' + (req.postData() || '').slice(0, 200));
  });
  page.on('framenavigated', f => { if (f === page.mainFrame()) log('nav', f.url().slice(0, 260)); });
  page.on('dialog', async d => { log('dialog', d.message()); await d.dismiss(); });

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(8000);
  const link = page.locator('a').filter({ hasText: /^Select$/ }).first();
  console.log('href', await link.getAttribute('href'));

  await link.click();
  await page.waitForTimeout(600);
  await shot(page, '14a-after-select-0.6s.png');
  await page.waitForTimeout(1400);
  await shot(page, '14b-after-select-2s.png');
  await page.waitForTimeout(4000);
  await shot(page, '14c-after-select-6s.png');
  console.log('FINAL URL', page.url());
  const info = await page.evaluate(() => ({
    text: document.body.innerText.slice(0, 2500),
    dialogs: [...document.querySelectorAll('[role=dialog]')].map(d => ({ vis: d.getBoundingClientRect().width > 0, text: d.innerText.slice(0, 500) })),
    loginPrompts: [...document.querySelectorAll('*')].filter(e => /log ?in to continue|please log ?in|sign in to continue/i.test(e.childElementCount ? '' : e.textContent) && e.getBoundingClientRect().width > 0).map(e => e.textContent.slice(0, 100)).slice(0, 10),
    url: location.href,
  }));
  console.log('AFTER:', JSON.stringify({ text: info.text.slice(0, 700), dialogs: info.dialogs, loginPrompts: info.loginPrompts, url: info.url }, null, 1));
  fs.writeFileSync(path.join(ROOT, 'raw', 'select-cta-events.json'), JSON.stringify({ events, info }, null, 2));
  console.log('EVENTS:\n' + events.map(e => `${e.t}ms ${e.kind} ${e.data}`).join('\n'));
  await browser.close();
})();
