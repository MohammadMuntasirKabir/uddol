// From fare modal -> Continue -> booking gate. Blocks non-allowlisted POSTs. Stops at passenger details.
const fs = require('fs');
const path = require('path');
const { launch, newContext, sleep, shoot, OUT } = require('./lib');
const RESULTS = 'https://takeoffbd.com/flights?type=2&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=&adults=1&travel_class=1&fare_type=1';
(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  const blocked = []; const api = [];
  page.on('request', (req) => { if (req.url().includes('b2c-api')) api.push({ m: req.method(), u: req.url().replace(/(sxsrf=)[^&]+/, '$1[REDACTED]'), post: (req.postData() || '').slice(0, 500) }); });
  await page.route('**/*', (route) => {
    const req = route.request(); const m = req.method();
    if (m !== 'GET' && m !== 'OPTIONS' && req.url().includes('b2c-api') && !req.url().includes('/Search') && !req.url().includes('/BrandedFare')) {
      blocked.push({ m, u: req.url(), post: (req.postData() || '').slice(0, 1000) });
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
  await sleep(4500);
  const out = {};
  const card = page.locator('[data-testid="flight_card_0"]');
  await card.locator('[data-testid="select-button"]').filter({ hasText: 'View Prices' }).first().click({ timeout: 5000 });
  // wait for modal Continue button
  const cont = page.getByRole('button', { name: /^Continue$/ }).first();
  await cont.waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
  await sleep(1000);
  out.beforeContinue = { url: page.url(), hasContinue: await cont.count() };
  try {
    await cont.click({ timeout: 5000 });
    await sleep(2500);
    out.afterContinue = { url: page.url() };
    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    await sleep(3000);
    out.afterContinue.url = page.url();
    out.afterContinue.text = (await page.evaluate(() => document.body.innerText)).slice(0, 2500);
    await shoot(page, 'booking-gate-desktop.png');
    // If on flight-booking, inspect login gate
    out.afterContinue.inputs = await page.evaluate(() => [...document.querySelectorAll('input')].filter((i) => i.getBoundingClientRect().width > 0).map((i) => ({ type: i.type, name: i.name, ph: i.placeholder, testid: i.getAttribute('data-testid') })).slice(0, 20));
    await sleep(1500);
    out.finalUrl = page.url();
    out.finalTextHead = (await page.evaluate(() => document.body.innerText)).slice(0, 700);
  } catch (e) { out.err = String(e).slice(0, 400); }
  out.blocked = blocked;
  out.api = api;
  fs.writeFileSync(path.join(OUT, 'data', 'fare-continue.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ beforeContinue: out.beforeContinue, afterContinue: out.afterContinue && { url: out.afterContinue.url, text: out.afterContinue.text.slice(0, 900), inputs: out.afterContinue.inputs }, finalUrl: out.finalUrl, err: out.err, blocked: out.blocked, api: out.api.slice(-8) }, null, 2).slice(0, 7000));
  await ctx.close(); await browser.close();
})();
