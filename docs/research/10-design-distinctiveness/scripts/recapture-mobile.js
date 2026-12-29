// Recapture mobile homepages at top (no scrolling) for sites whose sticky header hid.
const path = require('path');
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
const SITES = [
  ['sharetrip', 'https://sharetrip.net/'],
  ['takeoffbd', 'https://takeoffbd.com/'],
  ['flyghuri', 'https://flyghuri.com/'],
  ['gozayaan', 'https://gozayaan.com/?search=flight'],
];
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  for (const [site, url] of SITES) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(site === 'gozayaan' ? 8000 : 6000);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(ROOT, 'screens', `${site}-home-390.png`) });
    await ctx.close();
    console.log('ok', site);
  }
  await browser.close();
})();
