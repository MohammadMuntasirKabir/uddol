const { launch, shot, sleep, ROOT, UA } = require('./lib');
(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(400);
  await page.locator('#searchbar label', { hasText: 'Multi City' }).first().click();
  await sleep(1000);
  const res = await page.evaluate(() => {
    const els = [...document.querySelectorAll('#searchbar *')].filter(e => (e.innerText || '').trim() === 'Add Another City');
    if (!els.length) return 'no add';
    const e = els[els.length - 1];
    e.click();
    return 'clicked ' + e.tagName + '.' + e.className;
  });
  console.log('ADD CITY', res);
  await sleep(1200);
  await shot(page, '37-home-multicity-added.png');
  const st = await page.evaluate(() => ({
    nFrom: document.querySelectorAll('#searchbar .box.location.from').length,
    nDate: document.querySelectorAll('#searchbar .box.date').length,
    text: (document.querySelector('#searchbar') || document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 1100),
    buttons: [...document.querySelectorAll('#searchbar button, #searchbar [role=button], #searchbar a')].filter(b => b.getBoundingClientRect().width > 0).map(b => (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean),
  }));
  console.log('MULTICITY 3 LEGS', JSON.stringify(st).slice(0, 1400));
  await browser.close();
})();
