// Full-page (JPEG, capped) + footer-viewport captures for each homepage.
const path = require('path');
const fs = require('fs');
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
const SITES = [
  ['gozayaan', 'https://gozayaan.com/?search=flight', 7000],
  ['sharetrip', 'https://sharetrip.net/', 6000],
  ['firsttrip', 'https://firsttrip.com/', 6000],
  ['takeoffbd', 'https://takeoffbd.com/', 6000],
  ['flyghuri', 'https://flyghuri.com/', 5000],
];
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  for (const [site, url, wait] of SITES) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
    const page = await ctx.newPage();
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(wait);
      // dismiss cookie banners
      for (const t of ['I Understand', 'Accept All', 'Accept', 'Got it']) {
        const b = page.getByRole('button', { name: t, exact: true }).first();
        if (await b.count().catch(() => 0)) { await b.click({ timeout: 1500 }).catch(() => {}); break; }
      }
      await page.evaluate(async () => {
        const h = document.body.scrollHeight;
        for (let y = 0; y < Math.min(h, 7000); y += 800) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 180)); }
      });
      await page.waitForTimeout(1200);
      const h = await page.evaluate(() => document.body.scrollHeight);
      const cap = Math.min(h, 5200);
      await page.screenshot({ path: path.join(ROOT, 'screens', `${site}-home-full-1440.jpg`), fullPage: true, type: 'jpeg', quality: 55, clip: { x: 0, y: 0, width: 1440, height: cap } }).catch(async () => {
        await page.screenshot({ path: path.join(ROOT, 'screens', `${site}-home-full-1440.jpg`), fullPage: true, type: 'jpeg', quality: 50 });
      });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(ROOT, 'screens', `${site}-home-footer-1440.png`) });
      console.log('OK', site, 'height', h, 'cap', cap);
    } catch (e) { console.log('ERR', site, String(e).slice(0, 150)); }
    await ctx.close();
  }
  await browser.close();
})();
