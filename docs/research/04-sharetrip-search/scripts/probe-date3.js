const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  await page.getByText('One Way', { exact: true }).first().click();
  await page.waitForTimeout(400);
  const dec = page.getByText('December', { exact: true }).first();
  const bb = await dec.boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForSelector('.SingleDatePicker_picker', { timeout: 10000 });
  await page.waitForTimeout(800);
  const out = await page.evaluate(() => {
    const p = document.querySelector('.SingleDatePicker_picker');
    const labels = [...p.querySelectorAll('[aria-label], button')].map(e => ({
      tag: e.tagName, role: e.getAttribute('role'), aria: e.getAttribute('aria-label'), cls: (e.className || '').toString().slice(0, 80), text: (e.innerText || '').trim().slice(0, 40),
      disabled: e.getAttribute('aria-disabled') || e.disabled || null,
    }));
    return { labels: labels.slice(0, 80), html: p.outerHTML.slice(0, 6000) };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'datepicker-html.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out.labels, null, 1).slice(0, 5000));
  console.log('--- HTML ---');
  console.log(out.html.slice(0, 4000));
  await browser.close();
})();
