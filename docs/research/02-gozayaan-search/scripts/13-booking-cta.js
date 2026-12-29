const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'booking');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 30; i++) { await sleep(1000); if (await page.locator('.flight-card-container').count() > 0) break; }
  await sleep(5000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(500);
  await page.locator('.flight-card-container .select-flight-btn').first().click();
  await sleep(2500);
  await page.locator('.fare-wrapper.fare-card .select-btn').first().click();
  await page.waitForURL('**/flight/booking**', { timeout: 20000 }).catch(() => {});
  await sleep(5000);
  console.log('BOOKING URL', page.url());
  await shot(page, '16-after-select-desktop.png');

  const info = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    bodyText: document.body.innerText.slice(0, 4000),
    headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(e => e.offsetParent).map(e => ({ tag: e.tagName, cls: String(e.className).slice(0, 50), t: e.innerText.trim().replace(/\s+/g, ' ').slice(0, 80) })),
    buttons: [...document.querySelectorAll('button, a.btn, [role=button]')].filter(e => e.offsetParent).map(e => ({ tag: e.tagName, t: (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60), cls: String(e.className).slice(0, 60), href: e.getAttribute && e.getAttribute('href') })),
    inputs: [...document.querySelectorAll('input, select, textarea')].map(e => ({ tag: e.tagName, type: e.type, name: e.name, ph: e.placeholder, vis: !!e.offsetParent })),
    steps: [...document.querySelectorAll('[class*=step], [class*=Step]')].filter(e => e.offsetParent).map(e => (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 80)),
  }));
  fs.writeFileSync(path.join(ROOT, 'raw', 'booking-page-dom.json'), JSON.stringify(info, null, 2));
  console.log('HEADINGS', JSON.stringify(info.headings));
  console.log('BUTTONS', JSON.stringify(info.buttons, null, 1).slice(0, 3000));
  console.log('INPUTS', JSON.stringify(info.inputs));
  console.log('STEPS', JSON.stringify(info.steps));
  console.log('BODY:\n', info.bodyText.slice(0, 1500));

  // Click the Sign In button in the "Sign In for Exclusive Benefits" block (not logging in)
  const signInBtns = page.locator('button:has-text("Sign In"), a:has-text("Sign In")');
  const n = await signInBtns.count();
  console.log('SIGNIN BTN COUNT', n);
  for (let i = 0; i < n; i++) console.log(' signin', i, JSON.stringify((await signInBtns.nth(i).innerText().catch(() => '')).trim()), await signInBtns.nth(i).getAttribute('class'));
  // pick the one inside benefits area if distinguishable; else last
  if (n > 0) {
    const btn = signInBtns.nth(n - 1);
    await btn.click().catch((e) => console.log('click err', String(e).slice(0, 100)));
    await sleep(4000);
    console.log('URL AFTER SIGNIN CLICK', page.url());
    await shot(page, '17-signin-from-booking.png');
    const after = await page.evaluate(() => ({
      url: location.href, title: document.title,
      bodyText: document.body.innerText.slice(0, 2000),
      inputs: [...document.querySelectorAll('input, select')].filter(e => e.offsetParent).map(e => ({ tag: e.tagName, type: e.type, name: e.name, ph: e.placeholder, label: (e.labels && e.labels[0] ? e.labels[0].innerText : '').slice(0, 40) })),
    }));
    console.log('AFTER SIGNIN URL', after.url, 'TITLE', after.title);
    console.log('AFTER BODY:\n', after.bodyText.slice(0, 1200));
    console.log('AFTER INPUTS', JSON.stringify(after.inputs));
  }
  await browser.close();
})();
