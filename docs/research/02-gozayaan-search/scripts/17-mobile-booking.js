const { launch, attachNet, shot, sleep, ROOT } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20';
const MOB_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: MOB_UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'mobile-booking');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 25; i++) { await sleep(1000); if (/Starting from/.test(await page.evaluate(() => document.body.innerText))) break; }
  await sleep(5000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(600);
  await shot(page, '26-results-domestic-mobile.png');

  // tap first card to expand fares
  const tap = await page.evaluate(() => {
    const card = document.querySelector('.flight-card-container');
    if (!card) return null;
    card.scrollIntoView({ block: 'center' });
    const r = card.getBoundingClientRect();
    return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + 25) };
  });
  if (tap) { await page.mouse.click(tap.x, tap.y); await sleep(2200); }
  await shot(page, '28-fare-selection-mobile.png');
  const fareInfo = await page.evaluate(() => ({
    nFare: document.querySelectorAll('.fare-wrapper.fare-card').length,
    cards: [...document.querySelectorAll('.fare-wrapper.fare-card')].slice(0, 4).map(c => c.innerText.replace(/\n+/g, ' | ').slice(0, 300)),
    selectBtn: !!document.querySelector('.select-btn'),
    rect: (() => { const b = document.querySelector('.select-btn'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) }; })(),
  }));
  console.log('MOBILE FARES', JSON.stringify(fareInfo, null, 1).slice(0, 2200));
  // click first Select via JS
  const sel = await page.evaluate(() => {
    const b = document.querySelector('.select-btn');
    if (!b) return 'none';
    b.scrollIntoView({ block: 'center' });
    b.click();
    return b.innerText;
  });
  console.log('SELECT CLICKED', sel);
  await page.waitForURL('**/flight/booking**', { timeout: 15000 }).catch(() => {});
  await sleep(4000);
  console.log('MOBILE BOOKING URL', page.url());
  await shot(page, '29-booking-review-mobile.png');
  const b = await page.evaluate(() => ({
    url: location.href,
    visibleInputs: [...document.querySelectorAll('input, select, textarea')].filter(e => e.offsetParent).map(e => e.type || e.tagName),
    buttons: [...document.querySelectorAll('button, a.btn')].filter(e => e.offsetParent).map(e => (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean).slice(0, 20),
    bodyText: document.body.innerText.slice(0, 1200),
  }));
  console.log('MOBILE BOOKING', JSON.stringify(b, null, 1).slice(0, 2200));
  await browser.close();
})();
