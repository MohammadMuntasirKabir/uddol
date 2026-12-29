const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');
const DOM_URL = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20';
const INTL_URL = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,DXB,city,2027-01-20';
const MOB_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

(async () => {
  const browser = await launch();

  // (a) mobile international results
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: MOB_UA, locale: 'en-US' });
    const page = await ctx.newPage();
    attachNet(page, 'mobile-intl');
    await page.goto(INTL_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    for (let i = 0; i < 30; i++) { await sleep(1000); if (/Starting from/.test(await page.evaluate(() => document.body.innerText))) break; }
    await sleep(5000);
    const cb = page.locator('button:has-text("I Understand")').first();
    if (await cb.count()) await cb.click().catch(() => {});
    await sleep(600);
    await shot(page, '38-intl-results-mobile.png');
    const txt = await page.evaluate(() => document.body.innerText.slice(0, 900));
    console.log('MOBILE INTL:\n', txt.replace(/\n+/g, ' | ').slice(0, 700));
    await ctx.close();
  }

  // (b) booking Sign In click
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
    const page = await ctx.newPage();
    attachNet(page, 'signin-click');
    await page.goto(DOM_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    for (let i = 0; i < 30; i++) { await sleep(1000); if (await page.locator('.flight-card-container').count() > 0) break; }
    await sleep(5000);
    const cb = page.locator('button:has-text("I Understand")').first();
    if (await cb.count()) await cb.click().catch(() => {});
    await sleep(500);
    await page.locator('.flight-card-container .select-flight-btn').first().click();
    await sleep(2200);
    await page.locator('.fare-wrapper.fare-card .select-btn').first().click();
    await page.waitForURL('**/flight/booking**', { timeout: 15000 }).catch(() => {});
    await sleep(4000);
    console.log('BOOKING URL', page.url());
    const clicked = await page.evaluate(() => {
      const b = document.querySelector('.sign-in-btn');
      if (!b) return 'no .sign-in-btn';
      b.click();
      return 'clicked ' + b.className + ' :: ' + b.innerText.trim();
    });
    console.log('SIGNIN JS', clicked);
    await sleep(3500);
    console.log('AFTER SIGNIN URL', page.url());
    await shot(page, '39-signin-wall-after-booking.png');
    const info = await page.evaluate(() => ({ url: location.href, title: document.title, bodyText: document.body.innerText.slice(0, 700), inputs: [...document.querySelectorAll('input')].filter(e => e.offsetParent).map(e => ({ type: e.type, name: e.name, ph: e.placeholder, label: (e.labels && e.labels[0] ? e.labels[0].innerText : '').slice(0, 40) })) }));
    console.log('SIGNIN PAGE', JSON.stringify(info).slice(0, 1500));
    await ctx.close();
  }

  // (c) multi-city add another city
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
    const page = await ctx.newPage();
    attachNet(page, 'multicity');
    await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(5000);
    const cb = page.locator('button:has-text("I Understand")').first();
    if (await cb.count()) await cb.click().catch(() => {});
    await sleep(400);
    await page.locator('input[value="Multi City"]').check({ force: true });
    await sleep(1000);
    const res = await page.evaluate(() => {
      const els = [...document.querySelectorAll('#searchbar *')].filter(e => (e.innerText || '').trim() === 'Add Another City');
      if (!els.length) return 'no add';
      const e = els[els.length - 1];
      e.click();
      return 'clicked ' + e.tagName + '.' + e.className;
    });
    console.log('ADD CITY', res);
    await sleep(1200);
    await shot(page, '37-home-multicity-added.png');
    const st = await page.evaluate(() => ({
      nFrom: document.querySelectorAll('#searchbar .box.location.from').length,
      nDate: document.querySelectorAll('#searchbar .box.date').length,
      text: (document.querySelector('#searchbar') || document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 900),
      buttons: [...document.querySelectorAll('#searchbar button, #searchbar [role=button], #searchbar a')].filter(b => b.getBoundingClientRect().width > 0).map(b => (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean),
    }));
    console.log('MULTICITY 3 LEGS', JSON.stringify(st).slice(0, 1200));
    await ctx.close();
  }
  await browser.close();
})();
