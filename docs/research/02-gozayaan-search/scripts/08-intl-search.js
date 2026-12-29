const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'intl');
  // extra: save full successful legs responses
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

  const boxes = await page.evaluate(() => [...document.querySelectorAll('#searchbar [class*=box], #searchbar .field, #searchbar [class*=location]')].map(e => ({ cls: e.className, text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 80) })).slice(0, 20));
  console.log('BOXES', JSON.stringify(boxes));

  // click the TO box
  const toBox = page.locator('#searchbar [class*=box]', { hasText: "Cox's Bazar" }).first();
  console.log('TO box count', await toBox.count(), await toBox.getAttribute('class').catch(() => ''));
  await toBox.click();
  await sleep(800);
  // find focused input
  const focused = await page.evaluate(() => ({ tag: document.activeElement && document.activeElement.tagName, ph: document.activeElement && document.activeElement.placeholder, cls: document.activeElement && document.activeElement.className }));
  console.log('FOCUSED', focused);
  const inputs = page.locator('#searchbar input[placeholder="Type to search"]');
  console.log('INPUTS', await inputs.count());
  const inp = inputs.first();
  await inp.click().catch(() => {});
  await inp.fill('DXB').catch(async () => { await page.keyboard.type('DXB'); });
  await sleep(1500);
  await shot(page, '17-intl-airport-suggest-desktop.png');
  const sugg = await page.evaluate(() => [...document.querySelectorAll('#searchbar li, #searchbar [class*=suggest] *, .searchbar-visible [role=option]')].filter(e => e.offsetParent && /Dubai|DXB/i.test(e.innerText || '')).map(e => ({ tag: e.tagName, cls: String(e.className).slice(0, 60), text: (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 100) })).slice(0, 8));
  console.log('SUGG', JSON.stringify(sugg));
  // click the option containing DXB / Dubai
  const opt = page.locator('#searchbar li, #searchbar [class*=suggest] div, .searchbar-visible [role=option]').filter({ hasText: 'DXB' }).filter({ hasText: 'Dubai' }).first();
  console.log('OPT count', await opt.count());
  if (await opt.count()) { await opt.click(); } else { await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); }
  await sleep(1500);
  const destText = await page.evaluate(() => (document.querySelector('#searchbar') || document.body).innerText.slice(0, 600));
  console.log('AFTER DEST:\n', destText);

  // Set date to 20 Jan 2027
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
  const urlBefore = page.url();
  await page.locator('button.search-btn').first().click();
  await sleep(400);
  await shot(page, '18-intl-results-loading.png');

  // wait for results
  for (let i = 0; i < 40; i++) { await sleep(1000); const n = await page.locator('.flight-card-container').count(); if (n > 0) break; }
  await sleep(6000);
  console.log('URL AFTER SEARCH', page.url());
  const cb2 = page.locator('button:has-text("I Understand")').first();
  if (await cb2.count()) await cb2.click().catch(() => {});
  await sleep(600);
  await shot(page, '19-intl-results-desktop.png');

  const dump = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    nCards: document.querySelectorAll('.flight-card-container').length,
    bodyText: document.body.innerText.slice(0, 9000),
    firstCards: [...document.querySelectorAll('.flight-card-container')].slice(0, 4).map(c => c.innerText.replace(/\s+/g, ' ')),
    filterText: (document.querySelector('.flight-filter') || {}).innerText,
    sortText: (document.querySelector('.sort-selector') || {}).innerText,
  }));
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-intl-dom.json'), JSON.stringify(dump, null, 2));
  console.log('N CARDS', dump.nCards);
  console.log('BODY HEAD:\n', dump.bodyText.slice(0, 1800));
  console.log('FILTER:\n', (dump.filterText || '').slice(0, 600));
  console.log('SORT:\n', (dump.sortText || '').slice(0, 300));
  console.log('LEGS CALLS', nLegs);
  await browser.close();
})();
