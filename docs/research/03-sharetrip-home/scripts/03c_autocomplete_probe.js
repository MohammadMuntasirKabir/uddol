const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs'); const path = require('path');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const reqs=[]; page.on('request', r=>{ if(r.url().includes('airport')) reqs.push(r.url()); });
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  const input = page.locator('#auto-complete-wrapper input').first();
  await input.click();
  await input.press('Control+A');
  await input.type('dhaka', { delay: 120 });
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => {
    const out = { inputVal: document.querySelector('#auto-complete-wrapper input').value };
    const all = Array.from(document.querySelectorAll('body *'));
    const hits = all.filter(e => e.children.length === 0 && /Dhaka|DAC/.test(e.textContent||'') && e.getBoundingClientRect().height>0);
    out.hits = hits.slice(0,10).map(e => ({ tag:e.tagName, cls:e.className.toString().slice(0,80), text:e.textContent.slice(0,80), parent: e.parentElement.parentElement.outerHTML.slice(0,800) }));
    // any role=listbox/option anywhere
    out.listboxes = document.querySelectorAll('[role=listbox]').length;
    out.options = document.querySelectorAll('[role=option]').length;
    out.poppers = Array.from(document.querySelectorAll('.MuiPopper-root, .MuiAutocomplete-popper, .MuiPopover-root')).map(e=>e.outerHTML.slice(0,200));
    out.autocompleteAttrs = (()=>{ const ac=document.querySelector('.MuiAutocomplete-root'); return ac? ac.outerHTML.slice(0,1200):null; })();
    return out;
  });
  await page.screenshot({ path: path.join(__dirname, '..', 'screens', '03-airport-suggest-desktop.png') });
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'autocomplete-probe.json'), JSON.stringify({reqs, info}, null, 2));
  console.log('reqs', reqs);
  console.log(JSON.stringify(info, null, 1).slice(0, 3500));
  await browser.close();
})();
