const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs'); const path = require('path');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  const input = page.locator('#auto-complete-wrapper input').first();
  await input.click();
  await input.press('Control+A');
  await input.type('dhaka', { delay: 120 });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => {
    const poppers = Array.from(document.querySelectorAll('.MuiAutocomplete-popper, .MuiPopper-root, [role=listbox]'));
    const popper = document.querySelector('.MuiAutocomplete-popper');
    return {
      popperCount: poppers.length,
      popperText: popper ? popper.innerText : null,
      popperHTML: popper ? popper.outerHTML.slice(0, 3000) : null,
      bodyTail: document.body.innerText.slice(0, 400),
    };
  });
  await page.screenshot({ path: path.join(__dirname, '..', 'screens', '03-airport-suggest-desktop.png') });
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'autocomplete-probe.json'), JSON.stringify(info, null, 2));
  console.log(JSON.stringify(info).slice(0, 1500));
  await browser.close();
})();
