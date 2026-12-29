// Capture /Search response envelope + walk fare selection & logged-out gate (no submission).
const fs = require('fs');
const path = require('path');
const { launch, logNet, shot, raw } = require('./pw_common');

const RESULTS = 'https://firsttrip.com/flights?type=1&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=2027-01-24&adults=1&travel_class=1&fare_type=1';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const page = await ctx.newPage();
  const net = [];
  logNet(page, net);
  const api = {};
  page.on('response', async (res) => {
    const u = res.url();
    if (!/b2c-api\.firsttrip\.com/.test(u)) return;
    const key = res.request().method() + ' ' + new URL(u).pathname;
    if (api[key]) return;
    try {
      const txt = await res.text();
      api[key] = { status: res.status(), ct: res.headers()['content-type'], len: txt.length, body: txt.slice(0, 26000) };
    } catch (e) { api[key] = { err: String(e) }; }
  });
  const nav = [];
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) nav.push(f.url()); });

  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 70000 });
  await page.waitForTimeout(15000);

  // Fare panel: first "View Prices"
  const vp = page.locator('button:has-text("View Prices")').first();
  console.log('View Prices count', await page.locator('button:has-text("View Prices")').count());
  if (await vp.count()) {
    await vp.click();
    await page.waitForTimeout(3500);
    await shot(page, '08-results-fare-panel-1440.png');
    const panel = await page.evaluate(() => {
      const el = [...document.querySelectorAll('div')].find((d) => /Fare|Saver|Flexi|Refundable|Baggage/i.test(d.innerText) && d.innerText.length < 1500 && d.getBoundingClientRect().height > 100 && d.getBoundingClientRect().width > 250);
      return el ? el.innerText.slice(0, 1200) : null;
    });
    fs.writeFileSync(path.join(raw, 'fare-panel.txt'), panel || 'none');
    console.log('FARE PANEL:', (panel || '').slice(0, 800));
  }

  // Modify search / dropdown contents
  const mod = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) => /Modify/i.test(b.innerText));
    return el ? el.innerText : null;
  });
  console.log('modify btn:', mod);

  // Now click Select on first card (logged-out gate test)
  const sel = page.locator('[data-testid="flight_card_0"] [data-testid="select-button"]').first();
  const selAlt = page.locator('button:has-text("Select")').first();
  const target = (await sel.count()) ? sel : selAlt;
  console.log('select count', await target.count(), 'before url', page.url());
  if (await target.count()) {
    await target.click().catch((e) => console.log('select click err', e.message));
    await page.waitForTimeout(6000);
    await shot(page, '09-gate-after-select-1440.png');
    console.log('after select url:', page.url());
    const t = await page.evaluate(() => document.body.innerText.slice(0, 1500));
    fs.writeFileSync(path.join(raw, 'gate-after-select.txt'), t);
    console.log('AFTER SELECT TEXT:', t.slice(0, 900));
  }
  fs.writeFileSync(path.join(raw, 'api-bodies-2.json'), JSON.stringify(api, null, 1));
  fs.writeFileSync(path.join(raw, 'net-results-2.json'), JSON.stringify(net, null, 1));
  fs.writeFileSync(path.join(raw, 'nav-results.json'), JSON.stringify(nav, null, 1));
  console.log('nav:', nav);
  console.log('api keys:', Object.keys(api));
  await browser.close();
})();
