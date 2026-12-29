const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext } = require('./lib');

(async () => {
  const url = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-domestic.txt'), 'utf8').trim();
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  const apis = [];
  const docs = [];
  page.on('console', m => { if (/error|fail|login|auth/i.test(m.text())) console.log('CONSOLE', m.type(), m.text().slice(0, 200)); });
  ctx.on('response', async resp => {
    const req = resp.request();
    const u = req.url();
    if (/api\.sharetrip\.net/.test(u)) {
      let body = null; try { body = (await resp.text()).slice(0, 500); } catch (e) {}
      apis.push({ method: req.method(), status: resp.status(), url: u.slice(0, 300), postData: (req.postData() || '').slice(0, 300), body, type: req.resourceType() });
    }
    if (req.resourceType() === 'document') docs.push({ status: resp.status(), url: u.slice(0, 300) });
  });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(8000);
  apis.length = 0; docs.length = 0;
  const link = page.locator('a').filter({ hasText: /^Select$/ }).first();
  await link.click();
  for (let i = 0; i < 14; i++) {
    await page.waitForTimeout(700);
    let cur = '';
    try { cur = await page.evaluate(() => ({ path: location.pathname, title: document.title, h: document.body.innerText.length, first: document.body.innerText.slice(0, 130).replace(/\n+/g, ' | ') })); } catch (e) { cur = { err: 1 }; }
    console.log('T', (i + 1) * 700, cur.path, '| inputs', cur.h, '|', cur.first);
    if ([1, 2, 3, 5, 8, 12].includes(i)) await page.screenshot({ path: path.join(ROOT, 'screens', `select-api-${(i + 1) * 0.7}s.png`) });
  }
  console.log('FINAL URL', page.url());
  console.log('DOCS', JSON.stringify(docs, null, 1));
  console.log('APIS:');
  for (const a of apis) console.log(a.method, a.status, a.type, a.url, '|', a.postData, '|', (a.body || '').slice(0, 220));
  fs.writeFileSync(path.join(ROOT, 'raw', 'select-cta-apis.json'), JSON.stringify({ apis, docs }, null, 2));
  await browser.close();
})();
