const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

(async () => {
  const url = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-international.txt'), 'utf8').trim();
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-international-interact.json'), { interesting: /api\.sharetrip\.net\/api\/v[12]\/(flight|airport)/i });
  const page = await ctx.newPage();

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  await shot(page, '18b-international-loader-desktop.png');
  let loaded = false;
  for (let i = 0; i < 25; i++) {
    await page.waitForTimeout(4000);
    const n = await page.evaluate(() => [...document.querySelectorAll('a')].filter(a => a.innerText.trim() === 'Select').length);
    if (n > 0) { loaded = true; console.log('loaded after', (i + 1) * 4 + 3, 's, selects', n); break; }
  }
  if (!loaded) { console.log('NOT LOADED'); await browser.close(); return; }
  await page.waitForTimeout(2500);
  await shot(page, '19-results-international-desktop.png');

  const selectHrefs = await page.evaluate(() => [...document.querySelectorAll('a')].filter(a => a.innerText.trim() === 'Select').slice(0, 6).map(a => a.getAttribute('href')));
  console.log('SELECT HREFS', JSON.stringify(selectHrefs, null, 1));

  const cardHtml = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('a')].find(a => a.innerText.trim() === 'Select');
    let n = btn;
    for (let i = 0; i < 14 && n.parentElement; i++) { n = n.parentElement; const r = n.getBoundingClientRect(); if (r.width > 700 && r.height > 100) break; }
    return n.outerHTML.slice(0, 60000);
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'first-card-international.html'), cardHtml);
  console.log('card html len', cardHtml.length);
  // look for fare-ish keywords
  for (const kw of ['Fare', 'fare', 'Cabin', 'Brand', 'Option', 'FLYSIDE', 'CBCINT', 'Refund', 'Baggage']) {
    const m = cardHtml.match(new RegExp('.{0,60}' + kw + '.{0,80}', 'g'));
    if (m) console.log('KW', kw, JSON.stringify(m.slice(0, 4)));
  }

  // View Detail
  const vd = page.getByText('View Detail', { exact: true }).first();
  await vd.click();
  await page.waitForTimeout(2000);
  await shot(page, '20-international-card-detail-desktop.png');
  const detail = await page.evaluate(() => {
    const t = document.body.innerText;
    const i = t.indexOf('Departure from');
    return i >= 0 ? t.slice(i, i + 1200) : '';
  });
  console.log('DETAIL:\n', detail);
  fs.writeFileSync(path.join(ROOT, 'raw', 'international-card-detail.txt'), detail);
  const hide = page.getByText('Hide Detail', { exact: true }).first();
  if (await hide.count()) { await hide.click(); await page.waitForTimeout(700); }

  // try Select
  const link = page.locator('a').filter({ hasText: /^Select$/ }).first();
  await link.click();
  await page.waitForTimeout(8000);
  console.log('URL AFTER SELECT', page.url());
  await shot(page, '21-international-after-select-desktop.png');
  const after = await page.evaluate(() => ({ path: location.pathname, text: document.body.innerText.slice(0, 800) }));
  console.log('AFTER SELECT', JSON.stringify(after).slice(0, 900));
  net.save();
  await browser.close();
})();
