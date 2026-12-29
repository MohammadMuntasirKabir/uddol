const { launch, attachNet, shot, sleep, ROOT } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20';
const MOB_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: MOB_UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'mobile');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 30; i++) { await sleep(1000); if (await page.locator('.flight-card-container').count() > 0) break; }
  await sleep(5000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(600);
  await shot(page, '26-results-domestic-mobile.png');

  const state = await page.evaluate(() => ({
    url: location.href,
    width: innerWidth,
    bodyText: document.body.innerText.slice(0, 2500),
    buttons: [...document.querySelectorAll('button, [role=button], a.btn')].filter(e => e.offsetParent).map(e => ({ t: (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50), cls: String(e.className).slice(0, 60) })).filter(x => x.t).slice(0, 40),
    hasFilterSheet: !!document.querySelector('.filters.show, .offcanvas.show, .modal.show'),
  }));
  console.log('MOBILE BUTTONS', JSON.stringify(state.buttons));
  fs.writeFileSync(path.join(ROOT, 'raw', 'mobile-results-dom.json'), JSON.stringify(state, null, 2));

  // open filter trigger if present
  const trigger = page.locator('button, [role=button]').filter({ hasText: /^Filters?$/ }).first();
  console.log('FILTER TRIGGER count', await trigger.count());
  if (await trigger.count()) {
    await trigger.click().catch((e) => console.log('filter click err', String(e).slice(0, 120)));
    await sleep(1500);
    await shot(page, '27-filters-mobile.png');
    const f = await page.evaluate(() => {
      const cands = [...document.querySelectorAll('[class*=filter], .offcanvas, .modal')].filter(e => e.offsetParent && /Stops|Airlines/i.test(e.innerText || ''));
      const el = cands.sort((a, b) => b.innerText.length - a.innerText.length)[0];
      return el ? { cls: el.className, text: el.innerText.slice(0, 1200) } : null;
    });
    console.log('MOBILE FILTER PANEL', JSON.stringify(f));
    // close via JS: find close button inside panel
    await page.evaluate(() => {
      const panel = [...document.querySelectorAll('[class*=filter], .offcanvas, .modal')].filter(e => e.offsetParent && /Stops|Airlines/i.test(e.innerText || '')).sort((a, b) => b.innerText.length - a.innerText.length)[0];
      if (!panel) return;
      const btns = [...panel.querySelectorAll('button, .close, [class*=close], [class*=apply]')].filter(e => e.offsetParent);
      if (btns.length) btns[btns.length - 1].click();
    });
    await sleep(1200);
  }

  // View Fares on mobile
  const vf = page.locator('.flight-card-container .select-flight-btn').first();
  console.log('VF count', await vf.count(), await vf.innerText().catch(() => ''));
  await vf.scrollIntoViewIfNeeded().catch(() => {});
  await vf.click().catch((e) => console.log('vf err', String(e).slice(0, 120)));
  await sleep(2500);
  await shot(page, '28-fare-selection-mobile.png');
  const fare = await page.evaluate(() => ({
    nFareCards: document.querySelectorAll('.fare-wrapper.fare-card').length,
    firstFare: (document.querySelector('.fare-wrapper.fare-card') || {}).innerText,
    heading: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,div,span')].filter(e => e.offsetParent && /Select Your Fare/i.test(e.textContent || '') && e.children.length === 0).map(e => e.innerText.slice(0, 60)).slice(0, 3),
  }));
  console.log('MOBILE FARE', JSON.stringify(fare));

  // Tap Select on first fare -> booking page (stop at review, no data entry)
  const sel = page.locator('.fare-wrapper.fare-card .select-btn').first();
  console.log('SEL count', await sel.count());
  if (await sel.count()) {
    await sel.scrollIntoViewIfNeeded().catch(() => {});
    await sel.click().catch((e) => console.log('sel err', String(e).slice(0, 120)));
    await page.waitForURL('**/flight/booking**', { timeout: 15000 }).catch(() => {});
    await sleep(4000);
    console.log('MOBILE BOOKING URL', page.url());
    await shot(page, '29-booking-review-mobile.png');
    const b = await page.evaluate(() => ({ url: location.href, visibleInputs: [...document.querySelectorAll('input, select, textarea')].filter(e => e.offsetParent).length, bodyText: document.body.innerText.slice(0, 1500) }));
    console.log('MOBILE BOOKING', JSON.stringify(b).slice(0, 1800));
  }
  await browser.close();
})();
