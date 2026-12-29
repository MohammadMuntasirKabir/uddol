const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20';
(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'empty');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 30; i++) { await sleep(1000); if (await page.locator('.flight-card-container').count() > 0) break; }
  await sleep(5000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(500);
  await page.locator('.filter-group.stops label', { hasText: '1 Stop' }).first().click();
  for (const wait of [2000, 5000, 8000]) {
    await sleep(wait === 2000 ? 2000 : wait - (wait === 5000 ? 2000 : 5000));
    const st = await page.evaluate(() => {
      const vis = [...document.querySelectorAll('.flight-card-container')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none' && e.offsetParent !== null; }).length;
      const skel = [...document.querySelectorAll('.search-card-loader, .search-card-loader-wrapper, [class*=skeleton]')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).length;
      return { visCards: vis, totalCards: document.querySelectorAll('.flight-card-container').length, skeletons: skel, text: document.body.innerText.match(/no flights[^\n]*|no result[^\n]*|not found[^\n]*|sorry[^\n]*|try again[^\n]*|hang tight[^\n]*/ig) };
    });
    console.log('WAIT', wait, JSON.stringify(st));
  }
  await shot(page, '12-results-filter-1stop.png');
  // Then click Explore Fares to see what it does
  const ef = page.locator('text=Explore Fares').first();
  console.log('EXPLORE count', await ef.count());
  if (await ef.count()) {
    await ef.click().catch((e) => console.log('ef err', String(e).slice(0, 100)));
    await sleep(2500);
    await shot(page, '41-explore-fares.png');
    const t = await page.evaluate(() => ({ url: location.href, dialog: [...document.querySelectorAll('.modal, [role=dialog], .offcanvas, [class*=modal]')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.innerText.slice(0, 500)), bodyTail: document.body.innerText.slice(0, 400) }));
    console.log('EXPLORE', JSON.stringify(t).slice(0, 1200));
  }
  await browser.close();
})();
