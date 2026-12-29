// Exploratory: what happens when opening the Flight search page and the date pickers.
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
  await page.waitForTimeout(3500);
  await page.locator('a[href="/flight"]').first().click().catch(async () => {
    await page.locator('[data-testid="search-form-tab-Flight"]').click();
  });
  await page.waitForTimeout(6000);
  console.log('URL:', page.url());
  await shot(page, 'x-flight-page-1440.png');
  const info = await page.evaluate(() => ({
    title: document.title,
    testids: [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))],
    btn: [...document.querySelectorAll('button')].map((b) => b.innerText.trim().slice(0, 40) + ' | ' + (b.getAttribute('data-testid') || '')).slice(0, 40),
    text: document.body.innerText.slice(0, 4000),
  }));
  fs.writeFileSync(path.join(raw, 'flight-page-probe.json'), JSON.stringify(info, null, 1));
  fs.writeFileSync(path.join(raw, 'net-flight-page.json'), JSON.stringify(net, null, 1));
  console.log(info.text.slice(0, 1500));
  await browser.close();
})();
