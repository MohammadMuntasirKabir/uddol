const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'intl3');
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

  await page.locator('#searchbar .box.location.to').first().click();
  await sleep(700);
  await page.keyboard.type('DXB', { delay: 100 });
  for (let i = 0; i < 12; i++) {
    await sleep(500);
    if (await page.locator('.suggestion-dropdown .suggestion, .suggestion-dropdown .suggestion-item').count() > 0) break;
  }
  const items = page.locator('.suggestion-dropdown .suggestion, .suggestion-dropdown .suggestion-item');
  const n = await items.count();
  console.log('SUGGESTION ITEMS', n);
  for (let i = 0; i < Math.min(n, 8); i++) console.log(' ', i, JSON.stringify((await items.nth(i).innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 120)));
  const target = items.filter({ hasText: 'Dubai International Airport' }).first();
  console.log('target count', await target.count());
  if (await target.count()) {
    await target.click({ position: { x: 30, y: 20 } });
  } else if (n) {
    await items.first().click({ position: { x: 30, y: 20 } });
  }
  await sleep(1800);
  // read destination without dropdown: input values + visible labels
  const st = await page.evaluate(() => {
    const to = document.querySelector('#searchbar .box.location.to');
    const clone = to ? to.cloneNode(true) : null;
    if (clone) clone.querySelectorAll('.suggestion-dropdown, ul, li').forEach(e => e.remove());
    return { toText: clone ? clone.innerText.replace(/\s+/g, ' ').slice(0, 200) : null, inputs: [...document.querySelectorAll('#searchbar input')].map(i => ({ type: i.type, ph: i.placeholder, val: i.value, disp: i.offsetParent ? 'vis' : 'hidden' })) };
  });
  console.log('STATE AFTER', JSON.stringify(st));
  await shot(page, '17-intl-airport-selected-desktop.png');
  if (!/Dubai/i.test(st.toText || '')) { console.log('ABORT: destination not set'); await browser.close(); process.exit(2); }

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

  for (let i = 0; i < 45; i++) { await sleep(1000); const c = await page.locator('.flight-card-container').count(); if (c > 0) break; }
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
  console.log('BODY HEAD:\n', dump.bodyText.slice(0, 1600));
  console.log('FIRST CARDS', JSON.stringify(dump.firstCards.slice(0, 3)));
  console.log('FILTER:\n', (dump.filterText || '').slice(0, 700));
  console.log('LEGS CALLS', nLegs);
  await browser.close();
})();
