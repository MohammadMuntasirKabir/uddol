const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,DXB,city,2027-01-20';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'fare-drawer3');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 30; i++) { await sleep(1000); if (await page.locator('.flight-card-container').count() > 0) break; }
  await sleep(6000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(500);
  await page.locator('.flight-card-container .select-flight-btn').first().click();
  await sleep(2500);
  await page.locator('.fare-wrapper.fare-card .view-more').first().click();
  await sleep(1500);

  const getSidebar = () => {
    const list = [...document.querySelectorAll('.flight-details-sidebar')];
    return list.sort((a, b) => (b.innerText || '').length - (a.innerText || '').length)[0];
  };
  for (const tabName of ['Policies', 'Fare Breakdown']) {
    const res = await page.evaluate((name) => {
      const list = [...document.querySelectorAll('.flight-details-sidebar')];
      const el = list.sort((a, b) => (b.innerText || '').length - (a.innerText || '').length)[0];
      if (!el) return 'no sidebar';
      const cands = [...el.querySelectorAll('*')].filter(e => (e.textContent || '').trim() === name && e.children.length === 0);
      if (!cands.length) return 'no tab';
      const c = cands[cands.length - 1];
      c.click();
      // also try parent
      if (c.parentElement) c.parentElement.click();
      return 'clicked ' + c.tagName + '.' + c.className + ' parent=' + (c.parentElement && c.parentElement.className);
    }, tabName);
    console.log('CLICK', tabName, res);
    await sleep(1800);
    await shot(page, tabName === 'Policies' ? '24-fare-drawer-policies.png' : '25-fare-drawer-breakdown.png');
    const txt = await page.evaluate(() => {
      const list = [...document.querySelectorAll('.flight-details-sidebar')];
      const el = list.sort((a, b) => (b.innerText || '').length - (a.innerText || '').length)[0];
      return el ? el.innerText.slice(0, 2500) : null;
    });
    console.log('TEXT', tabName, '\n', txt);
  }
  await browser.close();
})();
