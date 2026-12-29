// GoZayaan homepage scan — desktop + mobile structure dump & screenshots
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');

const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home';
const URL = process.argv[2] || 'https://gozayaan.com/?search=flight';
const MODE = process.argv[3] || 'desktop';

(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars'],
  });
  const mobile = MODE === 'mobile';
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    userAgent: mobile
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      : undefined,
  });
  const page = await ctx.newPage();
  const reqls = [];
  page.on('request', (r) => {
    const u = r.url();
    if (/gozayaan\.com|\/api\//.test(u) && !/\.(png|jpg|jpeg|webp|svg|woff2?|css|js)(\?|$)/.test(u)) {
      reqls.push({ m: r.method(), u: u.replace(/(token|key|secret)=([^&]+)/gi, '$1=[REDACTED]') });
    }
  });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 160)));

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  // dismiss cookie / popup if any
  for (const txt of ['Accept', 'Accept All', 'Got it', 'OK', 'Close']) {
    const loc = page.locator(`button:has-text("${txt}")`).first();
    try { if (await loc.isVisible({ timeout: 400 })) { await loc.click({ timeout: 1000 }); await page.waitForTimeout(400); } } catch (e) {}
  }
  await page.waitForTimeout(1500);

  // scroll to trigger lazy loads
  let h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 700) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(180);
    h = await page.evaluate(() => document.body.scrollHeight);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1000);

  const data = await page.evaluate(() => {
    const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
    };
    const link = (a) => ({ text: clean(a.innerText).slice(0, 120), href: a.getAttribute('href'), aria: a.getAttribute('aria-label') });
    const header = document.querySelector('header') || document.querySelector('[class*="header"]');
    const footer = document.querySelector('footer') || document.querySelector('[class*="footer"]');
    const sections = [...document.querySelectorAll('main section, main > div > section, section')].filter(visible);
    const imgs = [...document.querySelectorAll('img')].filter(visible).map((i) => ({ alt: i.alt, src: (i.currentSrc || i.src || '').slice(0, 220), w: Math.round(i.getBoundingClientRect().width), h: Math.round(i.getBoundingClientRect().height) }));
    return {
      title: document.title,
      url: location.href,
      lang: document.documentElement.lang,
      bodyText: clean(document.body.innerText).slice(0, 12000),
      headerHTML: header ? header.outerHTML.slice(0, 14000) : null,
      headerText: header ? clean(header.innerText) : null,
      headerLinks: header ? [...header.querySelectorAll('a')].filter(visible).map(link) : [],
      navHTML: header ? header.querySelector('nav') ? header.querySelector('nav').outerHTML.slice(0, 8000) : null : null,
      footerText: footer ? clean(footer.innerText) : null,
      footerHTML: footer ? footer.outerHTML.slice(0, 16000) : null,
      footerLinks: footer ? [...footer.querySelectorAll('a')].filter(visible).map(link) : [],
      sections: sections.map((s) => ({ cls: s.className.slice(0, 120), id: s.id, top: Math.round(s.getBoundingClientRect().top + scrollY), h: Math.round(s.getBoundingClientRect().height), text: clean(s.innerText).slice(0, 900) })),
      headings: [...document.querySelectorAll('h1,h2,h3,h4')].filter(visible).map((e) => ({ tag: e.tagName, text: clean(e.innerText).slice(0, 140), cls: e.className.slice(0, 80) })),
      imgs,
      scrollH: document.body.scrollHeight,
      innerW: innerWidth,
    };
  });
  fs.writeFileSync(path.join(OUT, 'data', `scan-${MODE}.json`), JSON.stringify({ ...data, requests: reqls.slice(0, 60) }, null, 1));
  console.log('TITLE', data.title, '| scrollH', data.scrollH, '| sections', data.sections.length, '| headerLinks', data.headerLinks.length, '| footerLinks', data.footerLinks.length);

  if (!mobile) {
    await page.screenshot({ path: path.join(OUT, 'screens/raw/d-home-top.png') });
    // full page JPEG
    await page.screenshot({ path: path.join(OUT, 'screens/raw/d-full.jpg'), fullPage: true, type: 'jpeg', quality: 70 });
    const pos = await page.evaluate(() => {
      const out = [];
      const fa = document.querySelector('footer');
      if (fa) out.push({ n: 'footer', y: Math.round(fa.getBoundingClientRect().top + scrollY) });
      document.querySelectorAll('h2, h3').forEach((e) => {
        const r = e.getBoundingClientRect();
        if (r.top > 100 && r.width > 0) out.push({ n: (e.innerText || '').trim().slice(0, 40), y: Math.round(r.top + scrollY) });
      });
      return out.slice(0, 30);
    });
    fs.writeFileSync(path.join(OUT, 'data', `positions-${MODE}.json`), JSON.stringify(pos, null, 1));
    console.log('POS', JSON.stringify(pos).slice(0, 900));
  } else {
    await page.screenshot({ path: path.join(OUT, 'screens/raw/m-top.png') });
    await page.screenshot({ path: path.join(OUT, 'screens/raw/m-full.jpg'), fullPage: true, type: 'jpeg', quality: 70 });
  }
  await browser.close();
  console.log('DONE');
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
