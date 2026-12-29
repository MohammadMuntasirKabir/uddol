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
  await page.locator('#searchbar .box.traveler').click();
  await sleep(1200);
  const info = await page.evaluate(() => {
    const bodyText = (document.body.innerText || '');
    const els = [...document.querySelectorAll('div, section')].filter(e => {
      const r = e.getBoundingClientRect(); const t = e.innerText || '';
      return r.width > 150 && r.width < 600 && /Adult/.test(t) && /Child/.test(t) && t.length < 800;
    }).sort((a, b) => a.innerText.length - b.innerText.length);
    const el = els[0];
    return {
      found: !!el,
      cls: el ? el.className : null,
      text: el ? el.innerText.replace(/\n{2,}/g, '\n') : null,
      bodySnippet: bodyText.slice(0, 900),
    };
  });
  console.log(JSON.stringify(info, null, 1).slice(0, 2500));
  await browser.close();
})();
