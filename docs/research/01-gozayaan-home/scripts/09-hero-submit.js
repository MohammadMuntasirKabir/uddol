// Search submit URL patterns for each hero tab (Flight handled separately)
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const out = {};
  for (const tab of ['Hotel', 'Tour', 'Visa']) {
    await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(4500);
    await page.locator(`.search-type-tab:has-text("${tab}")`).click();
    await page.waitForTimeout(1500);
    let url = null;
    try {
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }),
        page.locator('#searchbar .search-btn').click(),
      ]);
      url = page.url();
    } catch (e) { url = page.url(); out[tab + 'Err'] = e.message.slice(0, 120); }
    await page.waitForTimeout(3500);
    out[tab] = { url, title: await page.title(), bodyStart: (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').trim().slice(0, 700) };
    await page.screenshot({ path: `/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/screens/raw/d-result-${tab.toLowerCase()}.png` });
  }
  fs.writeFileSync('/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/data/hero-submit.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
