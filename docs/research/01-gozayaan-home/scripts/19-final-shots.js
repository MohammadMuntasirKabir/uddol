// Clean final screenshots: desktop top/footer; mobile top/menu/deals
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/screens';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars'] });
  // Desktop
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6500);
  try { const b = page.locator('button:has-text("I Understand")').first(); if (await b.isVisible({ timeout: 800 })) { await b.click(); await page.waitForTimeout(500); } } catch (e) {}
  await page.screenshot({ path: path.join(OUT, '01-desktop-home-top.png') });
  await page.evaluate(() => document.querySelector('#footer').scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, '02-desktop-footer.png') });
  await ctx.close();

  // Mobile with Google GSI blocked to avoid one-tap sheet
  const mctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  await mctx.route(/accounts\.google\.com|gsi\/client|googleusercontent/, (r) => r.abort());
  const mp = await mctx.newPage();
  await mp.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mp.waitForTimeout(6500);
  try { const b = mp.locator('button:has-text("I Understand")').first(); if (await b.isVisible({ timeout: 800 })) { await b.click(); await mp.waitForTimeout(500); } } catch (e) {}
  // close any google one tap if present via its close button
  await mp.waitForTimeout(600);
  await mp.screenshot({ path: path.join(OUT, '10-mobile-home.png') });
  // menu
  await mp.locator('.user-auth button.btn-link').last().click().catch(() => {});
  await mp.waitForTimeout(1000);
  await mp.screenshot({ path: path.join(OUT, '11-mobile-menu.png') });
  await mp.locator('.menu-wrapper .menu-header button').first().click().catch(() => {});
  await mp.waitForTimeout(700);
  // deals
  await mp.evaluate(() => document.querySelector('.promotions')?.scrollIntoView({ block: 'start' }));
  await mp.waitForTimeout(900);
  await mp.screenshot({ path: path.join(OUT, '12-mobile-deals.png') });
  await browser.close();
  console.log('done');
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
