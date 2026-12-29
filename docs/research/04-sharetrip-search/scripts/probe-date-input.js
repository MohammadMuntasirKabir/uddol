const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-search-domestic2.json'), { interesting: /api\.sharetrip\.net\/api\/v2\/flight/i });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  await page.getByText('One Way', { exact: true }).first().click();
  await page.waitForTimeout(500);

  const dateInput = page.locator('input[placeholder="Date"]').first();
  await dateInput.click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Control+A');
  await page.keyboard.type('01/20/2027', { delay: 80 });
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  await shot(page, 'raw-date-typed.png');
  const val = await dateInput.inputValue().catch(() => 'gone');
  console.log('DATE INPUT VALUE', val);
  const labels = await page.evaluate(() => document.body.innerText.slice(0, 600));
  console.log('BODY', labels);

  // close picker if open
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // click search button: last button inside the search form container
  const searchBtn = page.locator('button.MuiButton-root.MuiButton-contained').first();
  console.log('search btn count', await searchBtn.count());
  await searchBtn.click();
  await page.waitForTimeout(8000);
  console.log('URL AFTER SEARCH', page.url());
  await shot(page, '04-results-domestic-2027-01-20.png');
  net.save();
  for (const r of net.records) console.log(r.method, r.status, r.url.slice(0, 260), '\n POST:', (r.postData || '').slice(0, 300));
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-url-domestic.txt'), page.url());
  await browser.close();
})();
