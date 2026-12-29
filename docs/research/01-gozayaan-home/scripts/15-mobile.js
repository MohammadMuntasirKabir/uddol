// Mobile (390x844) homepage, menu, sections
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home';
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  const out = {};
  out.initial = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
    const hdr = document.querySelector('#brand-header');
    return {
      scrollH: document.documentElement.scrollHeight, vw: innerWidth,
      headerText: hdr ? hdr.innerText.replace(/\s+/g, ' ').trim() : null,
      headerLinks: hdr ? [...hdr.querySelectorAll('a')].filter(vis).map((a) => ({ t: a.innerText.replace(/\s+/g, ' ').trim(), h: a.getAttribute('href'), cls: a.className })).slice(0, 20) : [],
      buttons: hdr ? [...hdr.querySelectorAll('button')].filter(vis).map((b) => ({ t: b.innerText.replace(/\s+/g, ' ').trim(), cls: b.className })) : [],
      appBanner: (() => { const a = document.querySelector('.app-banner'); if (!a) return null; const r = a.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), text: a.innerText.replace(/\s+/g, ' ').trim().slice(0, 200) }; })(),
      mobileBottomBar: [...document.querySelectorAll('[class*="bottom"], [class*="sticky"], [class*="fixed"]')].filter(vis).slice(0, 8).map((e) => ({ cls: (e.className || '').toString().slice(0, 70), text: e.innerText.replace(/\s+/g, ' ').trim().slice(0, 100) })),
      heroText: document.querySelector('#searchbar')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 500),
    };
  });
  await page.screenshot({ path: path.join(OUT, 'screens/raw/m-top.png') });
  await page.screenshot({ path: path.join(OUT, 'screens/raw/m-full.jpg'), fullPage: true, type: 'jpeg', quality: 72 });

  // scroll positions
  const pos = await page.evaluate(() => {
    const y = (e) => e ? Math.round(e.getBoundingClientRect().top + scrollY) : null;
    return { tutorials: y(document.querySelector('.tutorials-container')), campaigns: y(document.querySelector('.hero-campaign-banner')), deals: y(document.querySelectorAll('.promotion-wrapper')[0]), offers: y(document.querySelectorAll('.promotion-wrapper')[1]), third: y(document.querySelectorAll('.promotion-wrapper')[2]), footer: y(document.querySelector('#footer')) };
  });
  out.positions = pos;

  const shotAt = async (name, selOrY) => {
    if (typeof selOrY === 'string') await page.evaluate((s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'start' }); }, selOrY);
    else await page.evaluate((yy) => scrollTo(0, yy), selOrY);
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, `screens/raw/${name}.png`) });
  };
  await shotAt('m-deals', '.promotions');
  await shotAt('m-offers', '.promotion-wrapper:nth-of-type(2)');
  await shotAt('m-footer', '#footer');

  // open mobile menu
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.locator('.user-auth button.btn-link').last().click().catch((e) => out.menuErr = e.message);
  await page.waitForTimeout(1200);
  out.menu = await page.evaluate(() => {
    const m = document.querySelector('.menu-wrapper');
    const r = m.getBoundingClientRect();
    return { top: Math.round(r.top), h: Math.round(r.height), text: m.innerText.replace(/\s+/g, ' ').trim().slice(0, 600) };
  });
  await page.screenshot({ path: path.join(OUT, 'screens/raw/m-menu.png') });
  // maybe drawer is different on mobile: check any visible nav overlay
  out.menuAlt = await page.evaluate(() => [...document.querySelectorAll('[class*="mobile"], [class*="drawer"], [class*="nav-offcanvas"], .offcanvas, [class*="sidebar"]')].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 100 && r.width > 100; }).slice(0, 5).map((e) => ({ cls: (e.className || '').toString().slice(0, 80), text: e.innerText.replace(/\s+/g, ' ').trim().slice(0, 300) })));

  fs.writeFileSync(path.join(OUT, 'data/mobile.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 4000));
  await browser.close();
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
