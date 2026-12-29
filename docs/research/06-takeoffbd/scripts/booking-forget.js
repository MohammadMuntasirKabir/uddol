// Direct /flight-booking (logged out) + /forget-password (client-rendered) probes.
const fs = require('fs');
const path = require('path');
const { launch, newContext, sleep, shoot, OUT } = require('./lib');
(async () => {
  const browser = await launch();
  const out = {};
  // booking page direct
  let ctx = await newContext(browser, { mobile: false });
  let page = await ctx.newPage();
  const resp = await page.goto('https://takeoffbd.com/flight-booking?flightId=invalid&travel_class=Y', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await sleep(3000);
  out.booking = { status: resp && resp.status(), url: page.url(), title: await page.title(), text: (await page.evaluate(() => document.body.innerText)).slice(0, 1200) };
  await shoot(page, 'booking-invalid-desktop.png');
  await ctx.close();

  // forget-password page
  ctx = await newContext(browser, { mobile: false });
  page = await ctx.newPage();
  const net = [];
  page.on('request', (r) => { if (r.resourceType() === 'document' || r.resourceType() === 'fetch' || r.resourceType() === 'xhr') net.push(r.method() + ' ' + r.url().split('?')[0]); });
  await page.goto('https://takeoffbd.com/forget-password', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await sleep(1800);
  await shoot(page, 'forget-password-desktop.png');
  out.forget = {
    url: page.url(),
    text: (await page.evaluate(() => document.body.innerText)).split('MoCAT')[0].slice(0, 600),
    inputs: await page.evaluate(() => [...document.querySelectorAll('input')].filter((i) => i.getBoundingClientRect().width > 0).map((i) => ({ type: i.type, name: i.name, ph: i.placeholder, testid: i.getAttribute('data-testid') }))),
    net: net.slice(0, 10),
  };
  await ctx.close();
  fs.writeFileSync(path.join(OUT, 'data', 'booking-forget.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2).slice(0, 3500));
  await browser.close();
})();
