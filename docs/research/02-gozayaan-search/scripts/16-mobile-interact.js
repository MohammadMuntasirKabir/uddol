const { launch, attachNet, shot, sleep, ROOT } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20';
const MOB_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: MOB_UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'mobile3');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 25; i++) { await sleep(1000); if (/Starting from/.test(await page.evaluate(() => document.body.innerText))) break; }
  await sleep(5000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(600);

  const probe = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight * 2; };
    const hits = [];
    const words = ['Sort By', 'Filter', 'Edit', 'Flight Details', 'Apply', 'Select', 'View Fares'];
    for (const w of words) {
      const els = [...document.querySelectorAll('button, [role=button], a, div, span, p')].filter(e => vis(e) && (e.innerText || '').trim().startsWith(w));
      for (const e of els.slice(0, 3)) { const r = e.getBoundingClientRect(); hits.push({ w, tag: e.tagName, cls: String(e.className).slice(0, 70), t: (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), wd: Math.round(r.width), ht: Math.round(r.height) }); }
    }
    const card = document.querySelector('.flight-card-container');
    return { hits, cardHtml: card ? card.outerHTML.slice(0, 5000) : null, cardRect: card ? (() => { const r = card.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })() : null };
  });
  console.log('PROBE', JSON.stringify(probe.hits, null, 1).slice(0, 4000));
  console.log('MOBILE CARD HTML:\n', (probe.cardHtml || '').slice(0, 2500));
  fs.writeFileSync(path.join(ROOT, 'raw', 'mobile-probe.json'), JSON.stringify(probe, null, 2));

  // 1) Sort: click element starting with Sort By
  const sortClick = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button, [role=button], div, span')].find(e => (e.innerText || '').trim().startsWith('Sort By') && e.getBoundingClientRect().height > 0);
    if (!el) return 'none';
    el.click();
    return el.tagName + '.' + el.className + ' :: ' + el.innerText.slice(0, 50);
  });
  console.log('SORT CLICK', sortClick);
  await sleep(1200);
  await shot(page, '30-mobile-sort-sheet.png');
  const sortSheet = await page.evaluate(() => document.body.innerText.slice(-500));
  console.log('SORT SHEET TAIL:', sortSheet.replace(/\n+/g, ' | ').slice(0, 400));
  // try close any bottom sheet dialog
  await page.evaluate(() => { const d = [...document.querySelectorAll('.modal, .offcanvas, [role=dialog], .b-sidebar-outer')].find(e => e.getBoundingClientRect().width > 0); if (d) { const c = d.querySelector('button, .close, [class*=close]'); if (c) c.click(); } });
  await sleep(900);

  // 2) Filter button
  const filt = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button, [role=button]')].find(e => /Filter/i.test((e.innerText || '').trim()) && e.getBoundingClientRect().width > 0);
    if (!el) return 'none';
    el.click();
    return el.tagName + '.' + el.className + ' :: ' + el.innerText.replace(/\n/g, ' ').slice(0, 50);
  });
  console.log('FILTER CLICK', filt);
  await sleep(1500);
  await shot(page, '27-filters-mobile.png');
  const filterPanel = await page.evaluate(() => {
    const cands = [...document.querySelectorAll('.offcanvas, .modal, [class*=filter-sheet], [class*=drawer], [class*=bottom-sheet], .flight-filter')].filter(e => e.getBoundingClientRect().width > 250 && /Stops/.test(e.innerText || ''));
    const p = cands.sort((a, b) => a.innerText.length - b.innerText.length)[0];
    return p ? { cls: p.className, text: p.innerText.slice(0, 700), buttons: [...p.querySelectorAll('button')].filter(b => b.getBoundingClientRect().width > 0).map(b => b.innerText.trim().slice(0, 30)) } : null;
  });
  console.log('FILTER PANEL', JSON.stringify(filterPanel));
  // Apply/close
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /^Apply$/i.test((b.innerText || '').trim()) && b.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sleep(1200);

  // 3) Open card by tapping airline name (or card center)
  const tap = await page.evaluate(() => {
    const card = document.querySelector('.flight-card-container');
    if (!card) return 'noc';
    card.scrollIntoView({ block: 'center' });
    const r = card.getBoundingClientRect();
    return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + 25), cls: card.className, html: card.outerHTML.slice(0, 1500) };
  });
  console.log('CARD TAP', JSON.stringify(tap).slice(0, 1200));
  if (tap && tap.x) {
    await page.mouse.click(tap.x, tap.y);
    await sleep(2000);
    await shot(page, '28-fare-selection-mobile.png');
    const after = await page.evaluate(() => ({ url: location.href, nFare: document.querySelectorAll('.fare-wrapper.fare-card, [class*=fare-card]').length, nSelect: document.querySelectorAll('.select-btn, .select-flight-btn').length, text: document.body.innerText.slice(400, 1600) }));
    console.log('AFTER CARD TAP', JSON.stringify({ url: after.url, nFare: after.nFare, nSelect: after.nSelect }));
    console.log('TEXT', after.text.replace(/\n+/g, ' | ').slice(0, 700));
  }
  await browser.close();
})();
