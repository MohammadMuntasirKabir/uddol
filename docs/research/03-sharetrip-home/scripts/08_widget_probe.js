const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4500);
  const out = {};
  // click the From display block (DAC label) instead of input
  try {
    await page.locator('#auto-complete-wrapper').first().getByText('Dhaka', { exact: true }).click({ timeout: 3000 });
    await sleep(1200);
    out.afterClickDhaka = await page.evaluate(() => {
      const dlg = Array.from(document.querySelectorAll('[role=dialog]')).filter(d => d.getBoundingClientRect().width > 100 && getComputedStyle(d).visibility !== 'hidden')[0];
      return { dialog: dlg ? dlg.innerText.slice(0, 500) : null, focused: document.activeElement && document.activeElement.tagName + '#' + document.activeElement.id };
    });
    await page.screenshot({ path: path.join(OUT, 'screens', '03h-airport-click-label.png') });
  } catch (e) { out.dhakaErr = e.message.slice(0, 150); }

  // cabin class button (second button after traveller-count-button)
  try {
    const btn = page.locator('#traveller-count-button').locator('xpath=following::button[1]');
    await btn.click({ timeout: 3000 });
    await sleep(800);
    out.classMenu = await page.evaluate(() => {
      const cands = Array.from(document.querySelectorAll('.MuiPopover-paper, .MuiPopper-root, [role=menu], .MuiMenu-paper')).filter(e => e.getBoundingClientRect().width > 60);
      const el = cands[cands.length - 1];
      return el ? el.innerText : null;
    });
    await page.screenshot({ path: path.join(OUT, 'screens', '07-class-menu.png') });
    await page.keyboard.press('Escape'); await sleep(400);
  } catch (e) { out.classErr = e.message.slice(0, 200); }

  // traveller popover: click + on adults, see if traveller button label updates; then check cap message
  try {
    await page.locator('#traveller-count-button').click(); await sleep(700);
    const pop = page.locator('.MuiPopover-paper').filter({ hasText: 'Adults' }).first();
    const plus = pop.locator('button').nth(1);
    for (let i = 0; i < 9; i++) { await plus.click({ catch: true }).catch(() => {}); await sleep(120); }
    await sleep(500);
    out.travelerAfterPlus = await pop.innerText();
    await page.keyboard.press('Escape');
  } catch (e) { out.travErr = e.message.slice(0, 150); }

  fs.writeFileSync(path.join(OUT, 'data', 'widget-probe.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 1).slice(0, 1600));
  await browser.close();
})();
