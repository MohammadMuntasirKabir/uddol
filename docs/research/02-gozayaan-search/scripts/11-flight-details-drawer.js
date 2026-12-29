const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,DXB,city,2027-01-20';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'intl-details');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 30; i++) { await sleep(1000); if (await page.locator('.flight-card-container').count() > 0) break; }
  await sleep(6000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(500);

  // 1) Flight Details expand
  await page.locator('.flight-card-container .flight-details-button').first().click();
  await sleep(1500);
  await shot(page, '22-flight-details-expanded.png');
  const fd = await page.evaluate(() => {
    const card = document.querySelector('.flight-card-container');
    const details = document.querySelector('#route-details, .route-details, [class*=details-wrapper], [class*=flight-details]:not(.flight-details-button)');
    return {
      cardText: card ? card.innerText.replace(/\n+/g, ' | ').slice(0, 1500) : null,
      cardHtmlTail: card ? card.outerHTML.slice(-5000) : null,
      detailsText: details ? details.innerText.slice(0, 2000) : null,
      detailsHtml: details ? details.outerHTML.slice(0, 5000) : null,
    };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'flight-details-expanded.json'), JSON.stringify(fd, null, 2));
  console.log('CARD AFTER FD:\n', fd.cardText);
  console.log('DETAILS TEXT:\n', fd.detailsText);

  // collapse
  await page.locator('.flight-card-container .flight-details-button').first().click().catch(() => {});
  await sleep(600);

  // 2) View Fares -> View More -> drawer
  await page.locator('.flight-card-container .select-flight-btn').first().click();
  await sleep(2500);
  const vm = page.locator('.fare-wrapper.fare-card .view-more').first();
  console.log('VM count', await vm.count());
  if (await vm.count()) {
    await vm.click();
    await sleep(1500);
    const drawer = page.locator('.flight-details-sidebar').first();
    console.log('DRAWER count', await drawer.count(), 'visible', await drawer.isVisible().catch(() => false));
    await shot(page, '23-fare-drawer-baggage.png');
    const dtext = await page.evaluate(() => {
      const d = document.querySelector('.flight-details-sidebar');
      return d ? { text: d.innerText.slice(0, 2500), buttons: [...d.querySelectorAll('button, [role=tab], .nav-link, a')].map(b => ({ t: (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40), cls: String(b.className).slice(0, 70) })).filter(b => b.t).slice(0, 20) } : null;
    });
    console.log('DRAWER:', JSON.stringify(dtext, null, 1).slice(0, 3000));

    // click Policies tab
    const pol = drawer.locator('text=Policies').first();
    if (await pol.count()) {
      await pol.click().catch(() => {});
      await sleep(1200);
      await shot(page, '24-fare-drawer-policies.png');
      const ptext = await page.evaluate(() => document.querySelector('.flight-details-sidebar')?.innerText.slice(0, 3000));
      console.log('POLICIES:\n', ptext);
    }
    // click Fare Breakdown tab
    const fb = drawer.locator('text=Fare Breakdown').first();
    if (await fb.count()) {
      await fb.click().catch(() => {});
      await sleep(1200);
      await shot(page, '25-fare-drawer-breakdown.png');
      const ftext = await page.evaluate(() => document.querySelector('.flight-details-sidebar')?.innerText.slice(0, 3000));
      console.log('BREAKDOWN:\n', ftext);
    }
  }
  await browser.close();
})();
