const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,DXB,city,2027-01-20';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'intl-fare');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 30; i++) { await sleep(1000); if (await page.locator('.flight-card-container').count() > 0) break; }
  await sleep(6000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(500);

  // Airlines More
  const more = page.locator('.filter-group.airlines', { hasText: 'More' }).locator('text=More').first();
  if (await more.count()) { await more.click().catch(() => {}); await sleep(1000); }
  const airlines = await page.evaluate(() => [...document.querySelectorAll('.filter-group.airlines .airline-name')].map(e => e.innerText.trim()));
  console.log('AIRLINES AFTER MORE', JSON.stringify(airlines));

  // View Fares on first card
  await page.locator('.flight-card-container .select-flight-btn').first().click();
  await sleep(3500);
  await shot(page, '20-intl-fare-selection-desktop.png');
  const fareCards = await page.evaluate(() => [...document.querySelectorAll('.fare-wrapper.fare-card')].slice(0, 8).map(c => ({
    text: c.innerText.replace(/\n+/g, ' | ').slice(0, 700),
    cls: c.className,
    styles: (() => { const s = getComputedStyle(c); const r = c.getBoundingClientRect(); return { bg: s.backgroundColor, border: s.borderColor, radius: s.borderRadius, w: Math.round(r.width), h: Math.round(r.height) }; })(),
  })));
  console.log('FARE CARDS', JSON.stringify(fareCards, null, 1).slice(0, 4000));
  const heading = await page.evaluate(() => { const e = [...document.querySelectorAll('*')].find(x => /Select Your Fare/i.test(x.textContent || '') && x.children.length <= 2); return e ? { tag: e.tagName, cls: e.className, text: e.innerText.slice(0, 100) } : null; });
  console.log('HEADING', JSON.stringify(heading));
  fs.writeFileSync(path.join(ROOT, 'raw', 'intl-fare-cards.json'), JSON.stringify({ fareCards, heading, airlines }, null, 2));

  // View More on first fare card
  const vm = page.locator('.fare-wrapper.fare-card .view-more, .fare-wrapper.fare-card [class*=view-more]').first();
  console.log('VIEWMORE count', await vm.count());
  if (await vm.count()) {
    await vm.click();
    await sleep(1200);
    await shot(page, '21-intl-fare-rules-viewmore.png');
    const vtext = await page.evaluate(() => document.querySelector('.fare-wrapper.fare-card')?.innerText.replace(/\n+/g, ' | ').slice(0, 2000));
    console.log('FARE CARD AFTER VIEWMORE:\n', vtext);
  }

  // Flight Details on first card
  const fd = page.locator('.flight-card-container .flight-details-button').first();
  console.log('FD count', await fd.count());
  if (await fd.count()) {
    await fd.click();
    await sleep(1500);
    await shot(page, '22-flight-details-expanded.png');
    const dtext = await page.evaluate(() => document.querySelector('.flight-card-container')?.innerText.replace(/\n+/g, ' | ').slice(0, 1800));
    console.log('CARD AFTER FD:\n', dtext);
  }
  await browser.close();
})();
