// Discover GoZayaan's Sign In surface (modal vs route). Read-only: opens modal, never submits.
const path = require('path');
const fs = require('fs');
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(7000);
  const clicked = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('button, a, div, span'));
    const t = els.find(e => (e.innerText || '').trim() === 'Sign In' || (e.innerText || '').trim() === 'Sign in');
    if (t) { t.click(); return t.tagName + '|' + (t.className || ''); }
    return null;
  });
  await page.waitForTimeout(3500);
  const info = await page.evaluate(() => ({
    url: location.href,
    dialogs: Array.from(document.querySelectorAll('[role="dialog"], [class*="modal" i], [class*="login" i], [class*="auth" i]')).slice(0, 6).map(e => ({ tag: e.tagName, cls: String(e.className).slice(0, 100), txt: (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 700) })),
    inputs: Array.from(document.querySelectorAll('input')).map(i => ({ type: i.type, name: i.name, placeholder: i.placeholder, id: i.id })).slice(0, 20),
    buttons: Array.from(document.querySelectorAll('[role="dialog"] button, [class*="modal" i] button')).map(b => (b.innerText || '').trim()).slice(0, 20),
    bodyText: document.body.innerText.replace(/\n+/g, '\n').slice(0, 2500),
  }));
  fs.writeFileSync(path.join(ROOT, 'data', 'gozayaan-auth-probe.json'), JSON.stringify({ clicked, info }, null, 1));
  await page.screenshot({ path: path.join(ROOT, 'screens', 'gozayaan-signin-probe-1440.png') });
  console.log(JSON.stringify({ clicked, url: info.url, dialogs: info.dialogs, inputs: info.inputs, buttons: info.buttons }, null, 1));
  await browser.close();
})();
