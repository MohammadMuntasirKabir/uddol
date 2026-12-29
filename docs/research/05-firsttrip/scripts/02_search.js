// Public anonymous flight search DAC -> CXB, 2027-01-20. Captures URL, network, results DOM.
const fs = require('fs');
const path = require('path');
const { launch, logNet, shot, raw } = require('./pw_common');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const page = await ctx.newPage();
  const net = [];
  logNet(page, net);

  await page.goto('https://firsttrip.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);

  // Defaults are already Dhaka (DAC) -> Cox's Bazar (CXB); record them.
  const defaults = await page.evaluate(() => ({
    from: document.querySelector('[data-testid="searchForm-0"]')?.innerText.slice(0, 160),
    form: document.querySelector('[data-testid="flight-search-form"], form')?.innerText.slice(0, 400),
  }));

  // Open departure calendar (opening also triggers the fare-calendar request)
  await page.locator('button[data-testid="departure-date-input-form-1"]').first().click();
  await page.waitForTimeout(3500);
  await shot(page, '05-search-datepicker.png');
  const calText = await page.evaluate(() => {
    const c = document.querySelector('.react-datepicker');
    return c ? c.innerText.slice(0, 1500) : null;
  });
  fs.writeFileSync(path.join(raw, 'datepicker-text.txt'), calText || 'none');

  // Click Jan 20 2027
  const day = page.locator('.react-datepicker__day[aria-label*="January 20th, 2027"]').first();
  console.log('day count', await day.count(), await day.getAttribute('aria-label').catch(() => ''));
  await day.click({ timeout: 8000 }).catch((e) => console.log('day click err', e.message));
  await page.waitForTimeout(1500);
  // If return calendar opens, pick Jan 24 or close
  const retDay = page.locator('.react-datepicker__day[aria-label*="January 24th, 2027"]').first();
  if (await retDay.count()) { await retDay.click().catch(() => {}); await page.waitForTimeout(1000); }
  await page.screenshot({ path: path.join(__dirname, '..', 'screens', '06-search-form-filled.png') });
  const afterDate = await page.evaluate(() => document.querySelector('[data-testid="select-traveller-input"]')?.parentElement?.parentElement?.innerText.slice(0, 400));
  fs.writeFileSync(path.join(raw, 'search-form-state.json'), JSON.stringify({ defaults, afterDate, url: page.url() }, null, 1));

  // Click search
  await page.locator('[data-testid="search-flight-button"]').click();
  await page.waitForTimeout(12000);
  console.log('URL after search:', page.url());
  await shot(page, '07-results-desktop-1440.png');
  try { await page.waitForLoadState('networkidle', { timeout: 15000 }); } catch (e) {}
  await page.waitForTimeout(2000);
  const bodyText = await page.evaluate(() => document.body.innerText);
  fs.writeFileSync(path.join(raw, 'results-bodytext.txt'), bodyText);
  fs.writeFileSync(path.join(raw, 'results.html'), await page.content());
  fs.writeFileSync(path.join(raw, 'net-search.json'), JSON.stringify(net, null, 1));
  console.log('URL final:', page.url());
  console.log('len', bodyText.length);
  console.log(bodyText.slice(0, 2500));
  await browser.close();
})();
