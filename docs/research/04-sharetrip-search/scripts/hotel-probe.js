const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-hotel-landing.json'), { interesting: /api\.sharetrip\.net\/api\/v[12]\/hotel/i });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/hotel', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  console.log('URL', page.url(), 'TITLE', await page.title());
  await shot(page, '40-hotel-landing-desktop.png');
  const info = await page.evaluate(() => ({
    bodyText: document.body.innerText.slice(0, 1500),
    inputs: [...document.querySelectorAll('input')].map(i => ({ type: i.type, ph: i.placeholder, value: i.value, aria: i.getAttribute('aria-label'), rect: (() => { const r = i.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })() })),
    buttons: [...document.querySelectorAll('button')].filter(b => b.getBoundingClientRect().width > 0).map(b => ({ t: b.innerText.trim().slice(0, 40), aria: b.getAttribute('aria-label') })).slice(0, 30),
  }));
  console.log(JSON.stringify(info, null, 1).slice(0, 4000));
  net.save();
  await browser.close();
})();
