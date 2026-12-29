const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,DXB,city,2027-01-20';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'fare-drawer');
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
  const tabs = await page.evaluate(() => {
    const d = document.querySelector('.flight-details-sidebar');
    if (!d) return null;
    return {
      text: d.innerText.slice(0, 1200),
      clickables: [...d.querySelectorAll('button, a, [role=tab], li, span')].filter(e => e.offsetParent).map(e => ({ tag: e.tagName, t: (e.innerText || '').trim().slice(0, 40), cls: String(e.className).slice(0, 50) })).filter(x => x.t).slice(0, 30),
    };
  });
  console.log('DRAWER TABS', JSON.stringify(tabs && tabs.clickables, null, 1).slice(0, 2500));

  for (const name of ['Policies', 'Fare Breakdown']) {
    const t = page.locator('.flight-details-sidebar').getByText(name, { exact: false }).first();
    console.log(name, 'count', await t.count());
    if (await t.count()) {
      await t.click({ force: true }).catch((e) => console.log('click err', String(e).slice(0, 100)));
      await sleep(1500);
      await shot(page, name === 'Policies' ? '24-fare-drawer-policies.png' : '25-fare-drawer-breakdown.png');
      const txt = await page.evaluate(() => document.querySelector('.flight-details-sidebar')?.innerText.slice(0, 3000));
      console.log('==', name, '\n', txt);
    }
  }
  // close button
  const close = await page.evaluate(() => {
    const d = document.querySelector('.flight-details-sidebar');
    if (!d) return null;
    const c = [...d.querySelectorAll('button, .close, [class*=close]')].filter(e => e.offsetParent).map(e => ({ tag: e.tagName, cls: String(e.className).slice(0, 80), t: (e.innerText || '').trim().slice(0, 30), html: e.outerHTML.slice(0, 200) }));
    return c.slice(0, 8);
  });
  console.log('CLOSE CANDIDATES', JSON.stringify(close, null, 1).slice(0, 1500));
  await browser.close();
})();
