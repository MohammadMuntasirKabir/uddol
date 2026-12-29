// Retry: fare modal -> Continue -> booking page. Robust waiting + diagnostics. Blocks non-allowlisted POSTs.
const fs = require('fs');
const path = require('path');
const { launch, newContext, sleep, shoot, OUT } = require('./lib');
const RESULTS = 'https://takeoffbd.com/flights?type=2&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=&adults=1&travel_class=1&fare_type=1';
(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  const blocked = []; const gets = [];
  page.on('request', (req) => { const u = req.url(); if (u.includes('SetUrlData') || u.includes('GetUrlData')) gets.push({ m: req.method(), u: u.replace(/(sxsrf=)[^&]+/, '$1[R]') }); });
  await page.route('**/*', (route) => {
    const req = route.request(); const m = req.method();
    if (m !== 'GET' && m !== 'OPTIONS' && req.url().includes('b2c-api') && !req.url().includes('/Search') && !req.url().includes('/BrandedFare')) {
      blocked.push({ m, u: req.url(), post: (req.postData() || '').slice(0, 800) });
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
  await sleep(4500);
  const out = {}; const card = page.locator('[data-testid="flight_card_0"]');
  await card.locator('[data-testid="select-button"]').filter({ hasText: 'View Prices' }).first().click({ timeout: 5000 });
  let txt = '';
  for (let i = 0; i < 40; i++) {
    await sleep(700);
    txt = await page.evaluate(() => { const b = [...document.querySelectorAll('div')].filter((d) => { const r = d.getBoundingClientRect(); const c = getComputedStyle(d); return r.width > 500 && r.height > 300 && (c.position === 'fixed' || c.position === 'absolute') && (d.innerText || '').length > 60; }); b.sort((a, c) => (c.innerText || '').length - (a.innerText || '').length); return b[0] ? b[0].innerText : ''; });
    if (/More fare options|Something went wrong|No data/i.test(txt)) break;
  }
  out.modalHead = txt.slice(0, 200);
  await sleep(1200);
  await shoot(page, 'results-desktop-fares.png');
  const btnInfo = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => ({ t: (b.innerText || '').trim(), r: b.getBoundingClientRect().toJSON() })).filter((b) => /Continue/i.test(b.t)));
  out.continueButtons = btnInfo;
  // click Continue by coordinates if exists
  if (btnInfo.length) {
    const b = btnInfo[0].r;
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await sleep(3500);
    out.afterContinueUrl = page.url();
    out.afterContinueText = (await page.evaluate(() => document.body.innerText)).slice(0, 1500);
    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    await sleep(3000);
    out.finalUrl = page.url();
    await shoot(page, 'booking-gate-desktop.png');
    out.finalText = (await page.evaluate(() => document.body.innerText)).slice(0, 1800);
    out.inputs = await page.evaluate(() => [...document.querySelectorAll('input, select')].filter((i) => i.getBoundingClientRect().width > 0).map((i) => ({ tag: i.tagName, type: i.type, name: i.name, ph: i.placeholder, testid: i.getAttribute('data-testid') })).slice(0, 25));
    await sleep(1200);
    out.finalUrl2 = page.url();
  } else { out.noContinue = true; }
  out.gets = gets; out.blocked = blocked;
  fs.writeFileSync(path.join(OUT, 'data', 'fare-continue2.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2).slice(0, 6000));
  await ctx.close(); await browser.close();
})();
