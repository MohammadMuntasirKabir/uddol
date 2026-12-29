// Select gate: click Select on first flight card (fresh page), block non-allowlisted POSTs. No booking.
const fs = require('fs');
const path = require('path');
const { launch, newContext, sleep, shoot, OUT } = require('./lib');
const RESULTS = 'https://takeoffbd.com/flights?type=2&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=&adults=1&travel_class=1&fare_type=1';
(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  const blocked = []; const posts = [];
  await page.route('**/*', (route) => {
    const req = route.request(); const m = req.method();
    if (m !== 'GET' && m !== 'OPTIONS' && req.url().includes('b2c-api') && !req.url().includes('/Search') && !req.url().includes('/BrandedFare')) {
      blocked.push({ m, u: req.url(), post: (req.postData() || '').slice(0, 1500) });
      return route.abort();
    }
    return route.continue();
  });
  page.on('request', (req) => { if (req.method() !== 'GET' && req.url().includes('b2c-api')) posts.push({ m: req.method(), u: req.url(), post: (req.postData() || '').slice(0, 1500) }); });
  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
  await sleep(4500);
  const card = page.locator('[data-testid="flight_card_0"]');
  const out = {};
  try {
    await card.locator('[data-testid="select-button"]').filter({ hasText: /^Select$/ }).first().click({ timeout: 5000 });
    await sleep(3000);
    out.afterClick = { url: page.url() };
    await shoot(page, 'results-desktop-select-gate.png');
    out.afterClick.text = (await page.evaluate(() => document.body.innerText)).slice(0, 1800);
    // inspect any dialog
    out.dialog = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? d.innerText.slice(0, 1500) : null; });
    await sleep(2000);
    out.afterWait = { url: page.url(), text: (await page.evaluate(() => document.body.innerText)).slice(0, 1000) };
  } catch (e) { out.err = String(e).slice(0, 400); }
  out.blocked = blocked; out.posts = posts;
  fs.writeFileSync(path.join(OUT, 'data', 'select-gate.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2).slice(0, 6000));
  await ctx.close(); await browser.close();
})();
