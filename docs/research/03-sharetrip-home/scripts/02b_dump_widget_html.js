const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs'); const path = require('path');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  const html = await page.evaluate(() => {
    const tl = document.querySelector('[role=tablist]');
    let root = tl;
    for (let i=0;i<6 && root.parentElement;i++){ root=root.parentElement; if (root.querySelector('input[type=radio]')) break; }
    return root.outerHTML;
  });
  fs.writeFileSync(path.join(__dirname,'..','data','flight-widget.html'), html);
  console.log('len', html.length);
  await browser.close();
})();
