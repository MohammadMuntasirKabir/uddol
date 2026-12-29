// Homepage recon: desktop + mobile screenshots, DOM/typography/nav/footer extraction, net log.
const fs = require('fs');
const path = require('path');
const { launch, logNet, shot, raw, OUT } = require('./pw_common');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'en-US',
    userAgent:
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const page = await ctx.newPage();
  const net = [];
  logNet(page, net);

  await page.goto('https://firsttrip.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  await shot(page, '01-home-desktop-1440.png');

  // Hover Student Fare tooltip (desktop tooltip is hidden md:block, shown on hover)
  const sf = page.locator('[data-testid="Student Fare-input"]').first();
  if (await sf.count()) {
    await sf.hover({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(800);
    await shot(page, '02-home-student-fare-tooltip-1440.png');
  }

  const probe = await page.evaluate(() => {
    const cs = (el) => getComputedStyle(el);
    const out = {};
    out.bodyFont = cs(document.body).fontFamily;
    out.bodyBg = cs(document.body).backgroundColor;
    out.bodyColor = cs(document.body).color;
    const h1 = document.querySelector('h1');
    if (h1) out.h1 = { text: h1.innerText.slice(0, 200), font: cs(h1).fontFamily, size: cs(h1).fontSize, weight: cs(h1).fontWeight, color: cs(h1).color, lh: cs(h1).lineHeight };
    out.headings = [...document.querySelectorAll('h1,h2,h3,h4')].slice(0, 40).map((e) => ({
      tag: e.tagName, text: e.innerText.trim().slice(0, 120), font: cs(e).fontFamily, size: cs(e).fontSize, weight: cs(e).fontWeight, color: cs(e).color,
    }));
    out.buttons = [...document.querySelectorAll('button,a[role="button"]')].slice(0, 30).map((e) => ({
      text: e.innerText.trim().slice(0, 40), bg: cs(e).backgroundColor, color: cs(e).color, radius: cs(e).borderRadius, dataTestId: e.getAttribute('data-testid'),
    }));
    out.header = (() => {
      const h = document.querySelector('header');
      if (!h) return null;
      return { html: h.outerHTML.slice(0, 12000), height: h.getBoundingClientRect().height, bg: cs(h).backgroundColor, position: cs(h).position };
    })();
    out.navLinks = [...document.querySelectorAll('header a, header button')].map((a) => ({
      tag: a.tagName, text: a.innerText.trim().slice(0, 40), href: a.getAttribute('href'), dataTestId: a.getAttribute('data-testid'),
    }));
    out.footerLinks = [...document.querySelectorAll('footer a')].map((a) => ({ text: a.innerText.trim().slice(0, 60), href: a.getAttribute('href') }));
    out.footerText = document.querySelector('footer') ? document.querySelector('footer').innerText : null;
    out.sections = [...document.querySelectorAll('main section, main > div')].slice(0, 25).map((s) => ({
      cls: (s.className || '').toString().slice(0, 120), h: Math.round(s.getBoundingClientRect().height), text: s.innerText.trim().slice(0, 200),
    }));
    out.fontsUsed = [...new Set([...document.querySelectorAll('*')].slice(0, 800).map((e) => cs(e).fontFamily))];
    out.darkSectionsBg = [...document.querySelectorAll('main *')].map((e) => cs(e).backgroundColor).filter((c) => c && c !== 'rgba(0, 0, 0, 0)' && c !== 'rgb(255, 255, 255)').slice(0, 60);
    const testids = [...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid'));
    out.testids = [...new Set(testids)];
    return out;
  });
  fs.writeFileSync(path.join(raw, 'home-probe.json'), JSON.stringify(probe, null, 1));
  fs.writeFileSync(path.join(raw, 'net-home.json'), JSON.stringify(net, null, 1));

  // Mobile
  const mctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  const m = await mctx.newPage();
  await m.goto('https://firsttrip.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await m.waitForTimeout(4500);
  await shot(m, '03-home-mobile-390.png');
  const mprobe = await m.evaluate(() => ({
    hamburger: !!document.querySelector('header button'),
    headerHeight: document.querySelector('header')?.getBoundingClientRect().height,
    scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
    headerButtons: [...document.querySelectorAll('header button, header a')].map((e) => e.innerText.trim().slice(0, 30) || e.getAttribute('aria-label')),
  }));
  fs.writeFileSync(path.join(raw, 'home-probe-mobile.json'), JSON.stringify(mprobe, null, 1));
  console.log('done home, net entries', net.length);
  await browser.close();
})();
