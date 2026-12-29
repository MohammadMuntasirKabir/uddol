// Definitive logged-out gate test: open fare modal, choose a fare, press Continue; also test card Select.
const fs = require('fs');
const path = require('path');
const { launch, shot, raw } = require('./pw_common');

const RESULTS = 'https://firsttrip.com/flights?type=1&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=2027-01-24&adults=1&travel_class=1&fare_type=1';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const page = await ctx.newPage();
  const events = [];
  ctx.on('page', async (p) => { events.push('NEW PAGE ' + p.url()); await p.waitForTimeout(6000); events.push('NEW PAGE URL ' + p.url()); await p.screenshot({ path: path.join(__dirname, '..', 'screens', '10-gate-newpage-1440.png') }).catch(() => {}); });
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) events.push('NAV ' + f.url()); });
  const toasts = [];
  page.on('response', async (res) => {
    const u = res.url();
    if (/login|signin|sign-in|authenticate/i.test(u) && !/static/.test(u)) toasts.push(res.status() + ' ' + u.slice(0, 200));
  });

  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 70000 });
  await page.waitForTimeout(15000);

  // open modal
  await page.locator('button:has-text("View Prices")').first().click();
  await page.waitForTimeout(4500);

  // find modal root = nearest ancestor of 'More fare options' heading that has role dialog or fixed positioning
  const modalIdx = await page.evaluate(() => {
    const all = [...document.querySelectorAll('div')].filter((d) => /More fare options/.test(d.innerText || ''));
    return all.length;
  });
  console.log('elements containing modal heading:', modalIdx);

  // click 2nd Select inside modal: buttons whose text is exactly 'Select' and are inside fixed overlay
  const modalSelect = page.locator('div.fixed button:has-text("Select"), [role="dialog"] button:has-text("Select")').first();
  const cnt = await modalSelect.count();
  console.log('modal select count', cnt);
  if (cnt) { await modalSelect.click().catch((e) => console.log('msel err', e.message)); await page.waitForTimeout(2500); }
  await shot(page, '09-fare-selected-1440.png');

  // Continue
  const cont = page.locator('button:has-text("Continue")').first();
  console.log('continue count', await cont.count(), 'disabled?', await cont.isDisabled().catch(() => 'n/a'));
  await cont.click({ timeout: 6000 }).catch((e) => console.log('cont err', e.message));
  await page.waitForTimeout(9000);
  console.log('URL after Continue:', page.url());
  await shot(page, '10-gate-after-continue-1440.png');
  const t = await page.evaluate(() => document.body.innerText);
  fs.writeFileSync(path.join(raw, 'gate-after-continue.txt'), t);
  console.log('EVENTS', JSON.stringify(events, null, 1));
  console.log('toast-ish:', toasts.slice(0, 10));
  console.log('page text head:', t.slice(0, 500));
  await browser.close();
})();
