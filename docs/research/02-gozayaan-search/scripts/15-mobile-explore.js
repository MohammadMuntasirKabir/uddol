const { launch, attachNet, shot, sleep, ROOT } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20';
const MOB_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: MOB_UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'mobile2');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 25; i++) { await sleep(1000); if (/Starting from/.test(await page.evaluate(() => document.body.innerText))) break; }
  await sleep(5000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(600);

  const classes = await page.evaluate(() => {
    const cc = {};
    document.querySelectorAll('*').forEach(e => { if (typeof e.className === 'string') e.className.split(/\s+/).forEach(c => { if (/card|flight|result|fare|search/i.test(c)) cc[c] = (cc[c] || 0) + 1; }); });
    const top = Object.entries(cc).sort((a, b) => b[1] - a[1]).slice(0, 50);
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    // find candidate card containing 'Starting from'
    const cands = [...document.querySelectorAll('div')].filter(e => vis(e) && /Starting from/.test(e.innerText || '') && (e.innerText || '').length < 400);
    const smallest = cands.sort((a, b) => a.innerText.length - b.innerText.length)[0];
    let chain = [];
    if (smallest) { let e = smallest; for (let i = 0; i < 8 && e; i++) { chain.push(e.tagName + '.' + String(e.className).slice(0, 80)); e = e.parentElement; } }
    return { top, cardText: smallest ? smallest.innerText.slice(0, 300) : null, chain, cardHtml: smallest ? smallest.outerHTML.slice(0, 2500) : null };
  });
  console.log('TOP CLASSES', JSON.stringify(classes.top));
  console.log('CARD CHAIN', JSON.stringify(classes.chain));
  console.log('CARD TEXT', classes.cardText);
  console.log('CARD HTML', (classes.cardHtml || '').slice(0, 1200));
  fs.writeFileSync(path.join(ROOT, 'raw', 'mobile-classes.json'), JSON.stringify(classes, null, 2));

  // Click Sort By trigger
  const sortBtn = page.locator('button, [role=button]').filter({ hasText: /Sort By/ }).first();
  console.log('SORT BTN', await sortBtn.count(), (await sortBtn.innerText().catch(() => '')).replace(/\n/g, ' '));
  if (await sortBtn.count()) { await sortBtn.click().catch(() => {}); await sleep(1200); await shot(page, '30-mobile-sort-sheet.png'); const txt = await page.evaluate(() => document.body.innerText.slice(-1200)); console.log('AFTER SORT TAP tail:', txt.slice(0, 600)); await page.keyboard.press('Escape').catch(() => {}); await sleep(800); }

  // Click Filter
  const filt = page.locator('button.filter-button, button').filter({ hasText: /^Filter$/ }).first();
  console.log('FILTER BTN', await filt.count());
  if (await filt.count()) { await filt.click().catch(() => {}); await sleep(1500); await shot(page, '27-filters-mobile.png'); const panel = await page.evaluate(() => { const p = [...document.querySelectorAll('.offcanvas, .modal, [class*=filter-sheet], [class*=filter-modal], [class*=filters]')].filter(e => e.getBoundingClientRect().width > 300 && /Stops/.test(e.innerText || '')).sort((a, b) => a.innerText.length - b.innerText.length)[0]; return p ? { cls: p.className, text: p.innerText.slice(0, 600), buttons: [...p.querySelectorAll('button')].map(b => b.innerText.trim()).slice(0, 10) } : null; }); console.log('FILTER PANEL', JSON.stringify(panel)); if (panel) { const applyBtn = page.locator('button:has-text("Apply")').last(); await applyBtn.click().catch(() => {}); await sleep(1200); } }

  // Tap first mobile card
  const clicked = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const cands = [...document.querySelectorAll('div')].filter(e => vis(e) && /Starting from/.test(e.innerText || '') && (e.innerText || '').length < 400);
    const smallest = cands.sort((a, b) => a.innerText.length - b.innerText.length)[0];
    if (!smallest) return 'none';
    smallest.scrollIntoView({ block: 'center' });
    smallest.click();
    return smallest.innerText.slice(0, 80);
  });
  console.log('TAPPED CARD', clicked);
  await sleep(2500);
  await shot(page, '28-fare-selection-mobile.png');
  const afterTap = await page.evaluate(() => ({ url: location.href, text: document.body.innerText.slice(0, 1500), nFareCards: document.querySelectorAll('.fare-wrapper.fare-card, [class*=fare-card]').length, buttons: [...document.querySelectorAll('button')].filter(e => e.offsetParent).map(e => (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean).slice(0, 25) }));
  console.log('AFTER TAP URL', afterTap.url);
  console.log('AFTER TAP TEXT:\n', afterTap.text.slice(0, 900));
  console.log('AFTER TAP BUTTONS', JSON.stringify(afterTap.buttons), 'fareCards', afterTap.nFareCards);
  await browser.close();
})();
