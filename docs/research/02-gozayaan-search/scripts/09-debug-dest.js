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
  await sleep(500);

  const toBox = page.locator('#searchbar .box', { hasText: "Cox's Bazar" }).first();
  console.log('toBox count', await toBox.count(), await toBox.evaluate(e => e.className));
  await toBox.click();
  await sleep(1000);
  console.log('FOCUS', await page.evaluate(() => ({ tag: document.activeElement.tagName, ph: document.activeElement.placeholder, cls: document.activeElement.className, outer: document.activeElement.outerHTML.slice(0, 300) })));
  await shot(page, 'dbg-to-open.png');
  // dump dropdown area
  const dd = await page.evaluate(() => {
    const inp = [...document.querySelectorAll('#searchbar input')].find(i => i.type === 'text');
    if (!inp) return 'no input';
    const box = inp.closest('.box') || inp.parentElement.parentElement;
    return { cls: box.className, html: box.outerHTML.slice(0, 4000), text: box.innerText };
  });
  console.log('DD', typeof dd === 'string' ? dd : dd.cls + '\n' + dd.text);
  fs.writeFileSync(path.join(ROOT, 'raw', 'dbg-to-box.html'), typeof dd === 'string' ? dd : dd.html);

  const inp = page.locator('#searchbar input[placeholder="Type to search"]').first();
  await inp.fill('DXB');
  await sleep(2000);
  await shot(page, 'dbg-to-typed.png');
  const after = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#searchbar *').forEach(e => { if (e.children.length === 0 && /Dubai|DXB|United Arab/i.test(e.textContent || '')) { const r = e.getBoundingClientRect(); out.push({ tag: e.tagName, cls: String(e.className).slice(0, 60), text: e.textContent.trim().slice(0, 80), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) }); } });
    return { matches: out.slice(0, 15), html: (document.querySelector('#searchbar .box.open, #searchbar [class*=suggest], #searchbar [class*=dropdown]') || {}).outerHTML?.slice(0, 3000) };
  });
  console.log('AFTER TYPE', JSON.stringify(after.matches, null, 1));
  console.log('SUGG HTML', (after.html || '').slice(0, 1200));
  await browser.close();
})();
