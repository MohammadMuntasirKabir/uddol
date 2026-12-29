const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,DXB,city,2027-01-20';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'fare-drawer2');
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

  const info = await page.evaluate(() => {
    const all = [...document.querySelectorAll('.flight-details-sidebar')].map((e, i) => ({ i, cls: e.className, vis: !!e.offsetParent, len: (e.innerText || '').length, text: (e.innerText || '').slice(0, 300) }));
    const vis = [...document.querySelectorAll('.flight-details-sidebar')].find(e => e.offsetParent && (e.innerText || '').trim().length > 5);
    const clickables = vis ? [...vis.querySelectorAll('button, a, [role=tab], li, span, div')].filter(e => e.offsetParent && (e.innerText || '').trim().length < 30 && (e.innerText || '').trim().length > 1).map(e => ({ tag: e.tagName, t: e.innerText.trim(), cls: String(e.className).slice(0, 70) })).slice(0, 30) : [];
    return { all, clickables };
  });
  console.log('SIDEBARS', JSON.stringify(info.all, null, 1));
  console.log('CLICKABLES', JSON.stringify(info.clickables, null, 1).slice(0, 3000));

  // Click tab using evaluate inside visible sidebar
  for (const tabName of ['Policies', 'Fare Breakdown']) {
    const ok = await page.evaluate((name) => {
      const vis = [...document.querySelectorAll('.flight-details-sidebar')].find(e => e.offsetParent && (e.innerText || '').trim().length > 5);
      if (!vis) return 'no sidebar';
      const els = [...vis.querySelectorAll('*')].filter(e => e.offsetParent && (e.innerText || '').trim() === name);
      if (!els.length) return 'no tab';
      // prefer deepest
      els.sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length);
      els[0].click();
      return 'clicked ' + els[0].tagName + '.' + els[0].className;
    }, tabName);
    console.log('CLICK', tabName, ok);
    await sleep(1600);
    await shot(page, tabName === 'Policies' ? '24-fare-drawer-policies.png' : '25-fare-drawer-breakdown.png');
    const txt = await page.evaluate(() => {
      const vis = [...document.querySelectorAll('.flight-details-sidebar')].find(e => e.offsetParent && (e.innerText || '').trim().length > 5);
      return vis ? vis.innerText.slice(0, 3000) : null;
    });
    console.log('TEXT', tabName, '\n', txt);
  }
  await browser.close();
})();
