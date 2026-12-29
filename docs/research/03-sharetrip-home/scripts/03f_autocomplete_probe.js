const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  const input = page.locator('#auto-complete-wrapper input').first();
  for (const q of ['d','lon','dha']) {
    await input.click();
    await input.press('Control+A');
    await input.type(q, { delay: 120 });
    await page.waitForTimeout(2200);
    const r = await page.evaluate(() => {
      const lb = document.querySelector('[role=listbox]');
      const inp = document.querySelector('#auto-complete-wrapper input');
      return { lb: !!lb, lbText: lb ? lb.innerText.slice(0,300) : null, opts: document.querySelectorAll('[role=option]').length, exp: inp.getAttribute('aria-expanded'), val: inp.value };
    });
    console.log(q, JSON.stringify(r));
  }
  await page.screenshot({ path: '/home/rownak/Projects/uddol/docs/research/03-sharetrip-home/screens/03g-probe.png' });
  await browser.close();
})();
