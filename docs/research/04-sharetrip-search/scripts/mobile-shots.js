const fs = require('fs');
const path = require('path');
const { ROOT, launch, attachNetLogger, shot } = require('./lib');
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    locale: 'en-US', timezoneId: 'Asia/Dhaka',
  });
  const page = await ctx.newPage();
  const domRes = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-domestic.txt'), 'utf8').trim();
  const intlRes = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-international.txt'), 'utf8').trim();

  // 1 landing
  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  await shot(page, '30-mobile-flight-landing.png');
  const formBox = await page.evaluate(() => {
    const el = document.querySelector('#search-label-container');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { y: r.y + window.scrollY };
  });
  if (formBox) { await page.evaluate(y => window.scrollTo(0, Math.max(0, y - 80)), formBox.y); await page.waitForTimeout(800); }
  await shot(page, '31-mobile-search-form.png');

  // 2 domestic results
  await page.goto(domRes, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(9000);
  await shot(page, '32-mobile-results-domestic.png');
  const btns = await page.evaluate(() => [...document.querySelectorAll('button,[role=button]')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map(b => ({ t: (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60), aria: b.getAttribute('aria-label'), r: (() => { const r = b.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })() })).slice(0, 40));
  console.log('MOBILE BUTTONS', JSON.stringify(btns, null, 1).slice(0, 3500));

  // try to open filter/sort sheet
  const candidates = ['Filters', 'Filter', 'Sort', 'Sort By', 'Filter & Sort'];
  let opened = false;
  for (const c of candidates) {
    const loc = page.getByText(new RegExp('^' + c + '$', 'i')).first();
    if (await loc.count()) {
      const vis = await loc.isVisible().catch(() => false);
      if (vis) {
        await loc.click();
        await page.waitForTimeout(1800);
        await shot(page, '33-mobile-filter-sheet.png');
        opened = true;
        const sheetText = await page.evaluate(() => [...document.querySelectorAll('[role=dialog], .MuiDrawer-paper, .MuiModal-root')].map(d => d.innerText.slice(0, 1200)).join('\n---\n'));
        console.log('SHEET TEXT for', c, ':\n', sheetText.slice(0, 2000));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(800);
        break;
      }
    }
  }
  console.log('opened filter/sort:', opened);

  // card detail
  const vd = page.getByText('View Detail', { exact: true }).first();
  if (await vd.count()) {
    await vd.click();
    await page.waitForTimeout(2000);
    await shot(page, '34-mobile-card-detail.png');
  }

  // 3 international results
  await page.goto(intlRes, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  await shot(page, '35-mobile-international-loading.png');
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(4000);
    const n = await page.evaluate(() => [...document.querySelectorAll('a')].filter(a => a.innerText.trim() === 'Select').length);
    if (n > 0) { console.log('mobile intl loaded at', (i + 1) * 4 + 4); break; }
  }
  await page.waitForTimeout(2500);
  await shot(page, '36-mobile-results-international.png');
  await browser.close();
})();
