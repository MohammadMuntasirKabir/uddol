// Homepage dynamic section inventory (offers, destinations, partners) + mobile bottom nav.
const fs = require('fs');
const path = require('path');
const { launch, shot, raw } = require('./pw_common');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
  const page = await ctx.newPage();
  await page.goto('https://firsttrip.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(9000);

  const data = await page.evaluate(() => {
    const out = {};
    const hs = [...document.querySelectorAll('h2')];
    out.sections = hs.map((h) => ({ text: h.innerText.trim().slice(0, 120), cls: (h.className || '').toString().slice(0, 80) }));
    // hot deal cards: find buttons with data-testid hotdeals-blog-*
    out.hotdeals = [...document.querySelectorAll('[data-testid^="hotdeals-blog"]')].map((e) => ({ dt: e.getAttribute('data-testid'), text: e.innerText.trim().replace(/\s+/g, ' ').slice(0, 160), href: e.getAttribute('href'), img: e.querySelector('img')?.getAttribute('src')?.slice(0, 120) }));
    out.categories = [...document.querySelectorAll('[data-testid^="hotdeal-slide-tab"]')].map((e) => e.innerText.trim());
    out.destinations = [...document.querySelectorAll('[data-testid^="popular-destination-"]')].map((e) => e.innerText.trim().replace(/\s+/g, ' ').slice(0, 120));
    out.ads = [...document.querySelectorAll('[data-testid^="ads-"]')].map((e) => ({ text: e.innerText.trim().replace(/\s+/g, ' ').slice(0, 120), href: e.getAttribute('href'), img: e.querySelector('img')?.getAttribute('src')?.slice(0, 140) }));
    // footer blocks
    const footerLinks = [...document.querySelectorAll('[data-testid^="footer-item-link"]')].map((e) => ({ t: e.innerText.trim(), dt: e.getAttribute('data-testid'), href: e.getAttribute('href') }));
    out.footerLinks = footerLinks;
    out.payments = document.querySelector('img[alt="Payment Method"]')?.getAttribute('src');
    out.heroVideo = (() => { const v = document.querySelector('video'); return v ? { poster: v.getAttribute('poster'), src: (v.querySelector('source')?.getAttribute('src') || v.getAttribute('src') || '').slice(0, 120) } : null; })();
    // text of main
    const main = document.querySelector('main') || document.body;
    out.mainTextLen = main.innerText.length;
    out.chunks = main.innerText.split('\n').map((s) => s.trim()).filter((s) => s.length > 1).slice(0, 160);
    return out;
  });
  fs.writeFileSync(path.join(raw, 'home-sections.json'), JSON.stringify(data, null, 1));
  console.log('SECTIONS:', JSON.stringify(data.sections));
  console.log('HOTDEALS:', JSON.stringify(data.hotdeals).slice(0, 1200));
  console.log('CATEGORIES:', JSON.stringify(data.categories));
  console.log('DESTINATIONS:', JSON.stringify(data.destinations).slice(0, 700));
  console.log('ADS:', JSON.stringify(data.ads).slice(0, 700));
  console.log('FOOTER:', JSON.stringify(data.footerLinks));
  console.log('VIDEO:', JSON.stringify(data.heroVideo));
  await ctx.close();

  // Mobile: bottom nav labels + hamburger sheet
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
  const m = await mctx.newPage();
  await m.goto('https://firsttrip.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await m.waitForTimeout(7000);
  const mob = await m.evaluate(() => ({
    fixedBottom: [...document.querySelectorAll('div, nav')].filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return s.position === 'fixed' && r.bottom > 700 && r.height < 120; }).map((e) => e.innerText.trim().replace(/\s+/g, ' ').slice(0, 120)),
    imgs: [...document.querySelectorAll('img[src*="bottomNavigation"]')].map((i) => i.alt),
    headerButtons: [...document.querySelectorAll('header button, [aria-label]')].map((b) => b.getAttribute('aria-label')).filter(Boolean).slice(0, 10),
  }));
  console.log('MOBILE:', JSON.stringify(mob));
  // open hamburger if exists
  const ham = m.locator('[aria-label="Open menu"]').first();
  if (await ham.count()) {
    await ham.click().catch(() => {});
    await m.waitForTimeout(2500);
    await shot(m, '15-home-mobile-menu-390.png');
    const menu = await m.evaluate(() => document.body.innerText.slice(0, 700));
    fs.writeFileSync(path.join(raw, 'mobile-menu.txt'), menu);
    console.log('MOBILE MENU:', menu.slice(0, 500));
  }
  fs.writeFileSync(path.join(raw, 'home-mobile-nav.json'), JSON.stringify(mob, null, 1));
  await browser.close();
})();
