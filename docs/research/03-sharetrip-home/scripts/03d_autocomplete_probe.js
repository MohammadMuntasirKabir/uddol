const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs'); const path = require('path');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const api=[]; page.on('response', async r=>{ if(r.url().includes('/flight/search/airport')) { try{ api.push({url:r.url(), body: await r.text()}); }catch(e){} } });
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  const out = {};
  // Click the popup indicator (Open) button of the first autocomplete
  const openBtn = page.locator('#auto-complete-wrapper button[aria-label="Open"]').first();
  console.log('openBtns', await page.locator('#auto-complete-wrapper button[aria-label="Open"]').count());
  await openBtn.click();
  await page.waitForTimeout(2000);
  out.afterOpen = await page.evaluate(() => {
    const lb = document.querySelector('[role=listbox]');
    const pop = document.querySelector('.MuiAutocomplete-popper');
    return {
      listboxCount: document.querySelectorAll('[role=listbox]').length,
      popText: pop ? pop.innerText.slice(0, 800) : null,
      popHTML: pop ? pop.outerHTML.slice(0, 1500) : null,
      lbText: lb ? lb.innerText.slice(0, 800) : null,
      lbOptions: lb ? Array.from(lb.querySelectorAll('[role=option]')).slice(0,12).map(o=>o.innerText.replace(/\s+/g,' ')) : null,
    };
  });
  await page.screenshot({ path: path.join(__dirname, '..', 'screens', '03d-airport-open-list.png') });
  // type dhaka slowly while open
  const input = page.locator('#auto-complete-wrapper input').first();
  await input.click(); await input.press('Control+A'); await input.type('dhaka', { delay: 150 });
  await page.waitForTimeout(2500);
  out.afterType = await page.evaluate(() => {
    const lb = document.querySelector('[role=listbox]');
    const pop = document.querySelector('.MuiAutocomplete-popper');
    return {
      listboxCount: document.querySelectorAll('[role=listbox]').length,
      popText: pop ? pop.innerText.slice(0, 800) : null,
      lbOptions: lb ? Array.from(lb.querySelectorAll('[role=option]')).slice(0,12).map(o=>o.innerText.replace(/\s+/g,' ')) : null,
      popDisplay: pop ? getComputedStyle(pop).display + '/' + getComputedStyle(pop).visibility + '/' + getComputedStyle(pop).opacity : null,
    };
  });
  await page.screenshot({ path: path.join(__dirname, '..', 'screens', '03e-airport-typed-list.png') });
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'autocomplete-probe2.json'), JSON.stringify({api, out}, null, 2));
  console.log(JSON.stringify(out, null, 1).slice(0, 3000));
  await browser.close();
})();
