// Date picker detailed DOM + behavior; also verify Support click destination
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const out = { navLog: [] };
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) out.navLog.push(f.url()); });
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  // dismiss cookie if exists
  try { const b = page.locator('button:has-text("I Understand")').first(); if (await b.isVisible({ timeout: 600 })) await b.click(); } catch (e) {}
  await page.locator('#searchbar .box.date.depart').click();
  await page.waitForTimeout(1500);
  out.dp = await page.evaluate(() => {
    const cands = [...document.querySelectorAll('div')].filter((d) => (d.innerText || '').includes('Select journey date'));
    const el = cands.sort((a, b) => a.outerHTML.length - b.outerHTML.length)[0];
    if (!el) return null;
    // climb one level if tiny
    let box = el; let r = box.getBoundingClientRect();
    let hops = 0;
    while (box.parentElement && (r.width < 600 || r.height < 280) && hops < 5) { box = box.parentElement; r = box.getBoundingClientRect(); hops++; }
    return { cls: (box.className || '').toString().slice(0, 100), w: Math.round(r.width), h: Math.round(r.height), text: box.innerText.replace(/\s+/g, ' ').trim().slice(0, 1500), html: box.outerHTML.slice(0, 18000) };
  });
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-datepicker.png') });
  // click next month arrow inside popup: locate by class
  out.nextBtns = await page.evaluate(() => {
    const cands = [...document.querySelectorAll('div')].filter((d) => (d.innerText || '').includes('Select journey date'));
    const box = cands.sort((a, b) => a.outerHTML.length - b.outerHTML.length)[0]?.parentElement;
    return box ? [...box.querySelectorAll('button, [class*="arrow"], [class*="chevron"], [class*="next"], [class*="prev"], svg')].slice(0, 14).map((e) => ({ tag: e.tagName, cls: (e.className && e.className.toString ? e.className.toString() : '').slice(0, 80), html: e.outerHTML.slice(0, 200) })) : null;
  });
  // select date '15' if clickable
  out.beforeSelect = await page.evaluate(() => document.querySelector('#searchbar .box.date.depart').innerText.replace(/\s+/g, ' ').trim());
  const day = page.locator('.vc-day, [class*="day"]').filter({ hasText: /^15$/ }).first();
  try { if (await day.count()) { await day.click({ timeout: 2000 }); await page.waitForTimeout(1200); out.afterSelect = await page.evaluate(() => ({ depart: document.querySelector('#searchbar .box.date.depart').innerText.replace(/\s+/g, ' ').trim(), ret: document.querySelector('#searchbar .box.date.return')?.innerText.replace(/\s+/g, ' ').trim(), pickerOpen: !!document.querySelector('.vc-container') })); } } catch (e) { out.selectErr = e.message.slice(0, 150); }
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-datepicker-selected.png') });
  await page.mouse.click(1300, 400);
  await page.waitForTimeout(600);
  // Fare type? look for text around searchbar
  out.fareType = await page.evaluate(() => {
    const t = document.querySelector('#searchbar').innerText;
    return { hasFareType: /fare type|regular fare|student|senior|flexi/i.test(t), text: t.replace(/\s+/g, ' ').trim().slice(0, 300) };
  });
  // Support click behavior fresh
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5500);
  out.navLog.length = 0;
  await page.locator('.user-auth button.chat').click().catch((e) => out.supportErr = e.message);
  await page.waitForTimeout(3000);
  out.supportClick = { url: page.url(), navLog: [...out.navLog], body: (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').trim().slice(0, 300) };
  // Support maybe opens in new tab?
  fs.writeFileSync(path.join(OUT, 'data/datepicker-support.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ dpCls: out.dp?.cls, dpText: out.dp?.text?.slice(0, 700), nextBtns: out.nextBtns, beforeSelect: out.beforeSelect, afterSelect: out.afterSelect, selectErr: out.selectErr, fareType: out.fareType, supportClick: out.supportClick, supportErr: out.supportErr }, null, 1));
  await browser.close();
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
