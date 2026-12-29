const { launch, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');
(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(400);
  await page.locator('#searchbar .box.traveler').click();
  await sleep(1200);
  await shot(page, '40-home-traveler-popover.png');
  const info = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('#searchbar *, .modal, [class*=popover], [class*=dropdown]')].filter(e => e.getBoundingClientRect().width > 100 && /Adult|Child|Infant|Economy|Business|Cabin|Class/i.test(e.innerText || ''));
    const el = vis.sort((a, b) => a.innerText.length - b.innerText.length)[0];
    if (!el) return null;
    const opts = [...el.querySelectorAll('option, [role=option], button, label, .vs__dropdown-option')].map(o => (o.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean);
    return { cls: el.className, text: el.innerText.replace(/\n{2,}/g, '\n').slice(0, 800), opts: [...new Set(opts)].slice(0, 30) };
  });
  console.log('TRAVELER POPOVER', JSON.stringify(info, null, 1));
  fs.writeFileSync(path.join(ROOT, 'raw', 'traveler-popover.json'), JSON.stringify(info, null, 2));
  await browser.close();
})();
