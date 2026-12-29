const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'intl2');
  const fullDir = path.join(ROOT, 'raw', 'legs-intl');
  fs.mkdirSync(fullDir, { recursive: true });
  let nLegs = 0;
  page.on('response', async (res) => {
    try {
      if (res.url().includes('/search/legs/') && res.request().method() === 'POST') {
        const t = await res.text();
        nLegs++;
        fs.writeFileSync(path.join(fullDir, `legs-${String(nLegs).padStart(2, '0')}.json`), t);
      }
    } catch (e) {}
  });

  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(400);

  const toBox = page.locator('#searchbar .box.location.to').first();
  await toBox.click();
  await sleep(700);
  await page.keyboard.type('DXB', { delay: 80 });
  await sleep(1800);
  await shot(page, '17-intl-airport-suggest-desktop.png');
  const sugg = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    return [...document.querySelectorAll('#searchbar *')].filter(e => e.children.length <= 2 && vis(e) && /Dubai/i.test(e.textContent || '')).map(e => ({ tag: e.tagName, cls: String(e.className).slice(0, 80), text: (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 100), x: Math.round(e.getBoundingClientRect().x + e.getBoundingClientRect().width / 2), y: Math.round(e.getBoundingClientRect().y + e.getBoundingClientRect().height / 2) })).slice(0, 10);
  });
  console.log('SUGG', JSON.stringify(sugg, null, 1));
  // click the suggestion containing Dubai + DXB (deepest small element)
  const clicked = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const cands = [...document.querySelectorAll('#searchbar *')].filter(e => vis(e) && /Dubai/i.test(e.textContent || '') && /DXB/i.test(e.textContent || ''));
    // choose the deepest
    cands.sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length);
    if (!cands.length) return false;
    cands[0].click();
    return cands[0].innerText.slice(0, 100);
  });
  console.log('CLICKED SUGG', clicked);
  await sleep(1500);
  const dest = await page.locator('#searchbar .box.location.to').innerText();
  console.log('TO BOX NOW:', dest.replace(/\n/g, ' | '));
  if (!/DXB|Dubai/i.test(dest)) { console.log('DEST CHANGE FAILED'); await shot(page, 'dbg-dest-failed.png'); await browser.close(); process.exit(2); }

  await page.locator('.box.date.depart').first().click();
  await sleep(900);
  const picked = await page.evaluate(() => {
    const cal = document.querySelector('.datepicker .calendar.left');
    if (!cal) return false;
    for (const el of cal.querySelectorAll('.month .day')) {
      const t = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
      if (t === '20' && !el.classList.contains('disabled')) { el.click(); return true; }
    }
    return false;
  });
  console.log('DATE PICKED', picked);
  await sleep(700);
  await page.locator('button.search-btn').first().click();
  await sleep(400);
  await shot(page, '18-intl-results-loading.png');

  for (let i = 0; i < 45; i++) { await sleep(1000); const n = await page.locator('.flight-card-container').count(); if (n > 0) break; }
  await sleep(7000);
  console.log('URL AFTER SEARCH', page.url());
  const cb2 = page.locator('button:has-text("I Understand")').first();
  if (await cb2.count()) await cb2.click().catch(() => {});
  await sleep(800);
  await shot(page, '19-intl-results-desktop.png');

  const dump = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    nCards: document.querySelectorAll('.flight-card-container').length,
    bodyText: document.body.innerText.slice(0, 9000),
    firstCards: [...document.querySelectorAll('.flight-card-container')].slice(0, 5).map(c => c.innerText.replace(/\s+/g, ' ')),
    filterText: (document.querySelector('.flight-filter') || {}).innerText,
    sortText: (document.querySelector('.sort-selector') || {}).innerText,
  }));
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-intl-dom.json'), JSON.stringify(dump, null, 2));
  console.log('N CARDS', dump.nCards);
  console.log('BODY HEAD:\n', dump.bodyText.slice(0, 1500));
  console.log('FIRST CARDS', JSON.stringify(dump.firstCards.slice(0, 3)));
  console.log('FILTER:\n', (dump.filterText || '').slice(0, 500));
  console.log('LEGS CALLS', nLegs);
  await browser.close();
})();
