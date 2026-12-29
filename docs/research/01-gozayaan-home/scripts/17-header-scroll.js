// Header scroll behaviour, app banner, trust text, tutorial modal
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  const hdr = async () => page.evaluate(() => {
    const h = document.querySelector('#brand-header');
    const nav = document.querySelector('.brand-nav');
    const r = h.getBoundingClientRect();
    const c = getComputedStyle(h), n = nav ? getComputedStyle(nav) : null;
    return {
      cls: h.className, top: Math.round(r.top), h: Math.round(r.height), pos: c.position, bg: c.backgroundColor, shadow: c.boxShadow,
      navDisplay: n ? n.display : null, navVis: nav ? nav.getBoundingClientRect().width : 0, navLinks: nav ? [...nav.querySelectorAll('.nav-link')].map((a) => a.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean) : [],
      links: [...h.querySelectorAll('a')].filter((a) => a.getBoundingClientRect().height > 0).map((a) => ({ t: a.innerText.replace(/\s+/g, ' ').trim(), h: a.getAttribute('href') })),
    };
  });
  const out = { top: await hdr() };
  await page.evaluate(() => scrollTo(0, 900)); await page.waitForTimeout(1200);
  out.midScrolled = await hdr();
  await page.screenshot({ path: OUT + '/screens/raw/d-scrolled.png' });
  await page.evaluate(() => scrollTo(0, 3000)); await page.waitForTimeout(1200);
  out.bottomScrolled = await hdr();
  out.bodyTrust = await page.evaluate(() => {
    const t = document.body.innerText;
    return { hits: [...new Set((t.match(/(IATA|ATAB|TOAB|licen[cs]e[sd]?|registered|Tourism Board|ISO|SSL|secure|trusted)[^\n]{0,60}/gi) || []))].slice(0, 15) };
  });
  // mobile app banner + tutorial modal
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
  const mp = await mctx.newPage();
  await mp.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mp.waitForTimeout(6000);
  out.appBanner = await mp.evaluate(() => {
    const a = document.querySelector('.app-banner');
    if (!a) return null;
    const r = a.getBoundingClientRect();
    return { top: Math.round(r.top), h: Math.round(r.height), pos: getComputedStyle(a).position, bg: getComputedStyle(a).backgroundColor, text: a.innerText.replace(/\s+/g, ' ').trim(), html: a.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, '[SVG]').slice(0, 2500), links: [...a.querySelectorAll('a')].map((x) => ({ t: x.innerText.trim(), h: x.getAttribute('href') })) };
  });
  out.mobileHero = await mp.evaluate(() => ({ heroH: Math.round(document.querySelector('.home-banner').getBoundingClientRect().height), tabs: [...document.querySelectorAll('.search-type-tab')].map((t) => ({ t: t.innerText.trim(), active: t.classList.contains('active') })), activeTabColor: getComputedStyle(document.querySelector('.search-type-tab.active')).color }));
  await mp.screenshot({ path: OUT + '/screens/raw/m-top-clean.png' });

  // tutorial modal iframe src on desktop
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('.tutorials-container').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(600);
  await page.locator('.tutorials-container .tutorial').first().click();
  await page.waitForTimeout(1800);
  out.tutorialModal = await page.evaluate(() => {
    const m = document.querySelector('.modal.show');
    return m ? { cls: m.className, iframes: [...m.querySelectorAll('iframe')].map((f) => f.src), text: m.innerText.replace(/\s+/g, ' ').trim().slice(0, 200), html: m.outerHTML.replace(/<svg[\s\S]*?<\/svg>/g, '[SVG]').slice(0, 1500) } : null;
  });
  await page.screenshot({ path: OUT + '/screens/raw/d-tutorial-modal.png' });
  fs.writeFileSync(OUT + '/data/header-misc.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 6000));
  await browser.close();
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
