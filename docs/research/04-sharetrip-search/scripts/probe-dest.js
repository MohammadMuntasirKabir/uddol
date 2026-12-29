const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, shot } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  const reqs = [];
  ctx.on('request', r => { if (/api\.sharetrip\.net/.test(r.url())) reqs.push(r.method() + ' ' + r.url().slice(0, 220)); });
  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);

  // click the destination box (the CXB label container)
  const cxb = page.locator('#search-label-container').filter({ hasText: 'CXB' }).first();
  console.log('cxb count', await cxb.count());
  const bb = await cxb.boundingBox();
  console.log('cxb box', bb);
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForTimeout(1200);
  const state1 = await page.evaluate(() => ({
    inputs: [...document.querySelectorAll('input[role=combobox]')].map(i => ({ value: i.value, focused: document.activeElement === i, rect: (() => { const r = i.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })(), vis: getComputedStyle(i).display })),
    poppers: [...document.querySelectorAll('[class*=MuiAutocomplete-popper], [class*=MuiPopper-root]')].map(p => ({ text: p.innerText.slice(0, 300), rect: (() => { const r = p.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })() })),
    active: document.activeElement ? document.activeElement.outerHTML.slice(0, 200) : null,
  }));
  console.log('STATE1', JSON.stringify(state1, null, 1).slice(0, 1800));

  // type via keyboard
  await page.keyboard.type('Dubai', { delay: 120 });
  await page.waitForTimeout(2500);
  const state2 = await page.evaluate(() => ({
    inputs: [...document.querySelectorAll('input[role=combobox]')].map(i => ({ value: i.value, focused: document.activeElement === i, vis: getComputedStyle(i).display })),
    listboxes: [...document.querySelectorAll('[role=listbox]')].map(l => l.innerText.slice(0, 500)),
    opts: [...document.querySelectorAll('li, [role=option]')].map(l => l.innerText.replace(/\n+/g, ' | ').slice(0, 100)).slice(0, 30),
    poppers: document.querySelector('body > div[id*=popper], .MuiAutocomplete-popper')?.innerHTML?.slice(0, 1500),
    bodySnippet: document.body.innerText.slice(0, 600),
  }));
  console.log('STATE2', JSON.stringify(state2, null, 1).slice(0, 3500));
  await shot(page, 'raw-dest-autocomplete2.png');
  console.log('REQS', reqs.slice(-14).join('\n'));
  fs.writeFileSync(path.join(ROOT, 'raw', 'dest-probe.json'), JSON.stringify({ state1, state2, reqs }, null, 2));
  await browser.close();
})();
