const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  const out = await page.evaluate(() => {
    const res = {};
    // find search container by placeholder
    const inp = document.querySelector('input[placeholder="Flying from Airport/City"]');
    let root = inp;
    for (let i = 0; i < 8 && root.parentElement; i++) root = root.parentElement;
    res.containerHtml = root.outerHTML.slice(0, 20000);
    res.radios = [...document.querySelectorAll('input[type=radio]')].map(r => ({
      name: r.name, value: r.value, checked: r.checked,
      label: (r.closest('label')?.innerText || r.parentElement?.innerText || '').trim().slice(0, 80),
      html: r.outerHTML.slice(0, 300),
      parentHtml: r.parentElement?.outerHTML.slice(0, 500),
    }));
    return res;
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'form-dom.json'), JSON.stringify(out, null, 2));
  console.log('RADIOS', JSON.stringify(out.radios, null, 1));
  await browser.close();
})();
