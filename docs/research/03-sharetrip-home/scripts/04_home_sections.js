// ShareTrip homepage: section screenshots, nav menus, routes tabs, footer, mobile.
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/sbin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const out = {};

  // ================= DESKTOP =================
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4500);
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

  // full page jpeg
  await page.screenshot({ path: path.join(OUT, 'screens', '10-home-fullpage.jpg'), fullPage: true, type: 'jpeg', quality: 55 });

  const scrollToHeading = async (text) => {
    const loc = page.getByRole('heading', { name: text, exact: false }).first();
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    await sleep(900);
    await page.evaluate(() => window.scrollBy(0, -90));
    await sleep(400);
  };

  const sections = [
    ['Exclusive Offers', '11-offers'],
    ['Hot Deals', '12-hotdeals'],
    ['Best Hotels for Your Next Trip', '13-hotels'],
    ['Search Top Airlines', '14-airlines'],
    ['Most Popular Destinations', '15-destinations'],
    ['Explore Bangladesh', '16-explore-bd'],
    ['Our Tour Packages for You', '17-packages'],
    ['Grow Your Business with ShareTrip Shop', '18-shop-partner'],
    ['Top Domestic & International Routes', '19-routes'],
    ['Your all-in-one Travel App', '20-app-footer'],
  ];
  for (const [h, name] of sections) {
    await scrollToHeading(h);
    await page.screenshot({ path: path.join(OUT, 'screens', `${name}-desktop.png`) });
  }

  // ---- routes: click International tab ----
  try {
    await scrollToHeading('Top Domestic & International Routes');
    const routeSection = page.locator('section, div').filter({ hasText: 'Top Domestic & International Routes' }).last();
    const intl = page.getByRole('tab', { name: /International/i }).first();
    out.routesTabs = await page.locator('[role=tab]').allInnerTexts().catch(() => []);
    if (await intl.count()) {
      await intl.click({ timeout: 4000 });
      await sleep(1200);
      out.intlRoutes = await page.evaluate(() => {
        const h = Array.from(document.querySelectorAll('h2')).find(e => /Top Domestic & International Routes/.test(e.innerText));
        if (!h) return null;
        let root = h.closest('section') || h.parentElement.parentElement.parentElement;
        return {
          text: root.innerText.slice(0, 1500),
          links: Array.from(root.querySelectorAll('a')).map(a => ({ text: a.innerText.trim().replace(/\s+/g, ' '), href: a.getAttribute('href') })),
        };
      });
      await page.screenshot({ path: path.join(OUT, 'screens', '19b-routes-international-desktop.png') });
    } else {
      out.intlRoutes = 'no tab with International';
    }
  } catch (e) { out.intlRoutesErr = e.message.slice(0, 200); }

  // ---- nav menus: Visa, Others, BDT currency ----
  const grabMenu = async (label) => {
    try {
      const el = page.getByText(label, { exact: true }).first();
      await el.hover();
      await sleep(800);
      let menu = await page.evaluate(() => {
        const cands = Array.from(document.querySelectorAll('.MuiPopover-paper, .MuiPopper-root, [role=menu], .MuiMenu-paper'))
          .filter(e => e.getBoundingClientRect().width > 60 && e.getBoundingClientRect().height > 10);
        const el = cands[cands.length - 1];
        return el ? { text: el.innerText, links: Array.from(el.querySelectorAll('a')).map(a => ({ text: a.innerText.trim(), href: a.getAttribute('href') })) } : null;
      });
      if (!menu) {
        await el.click().catch(() => {});
        await sleep(800);
        menu = await page.evaluate(() => {
          const cands = Array.from(document.querySelectorAll('.MuiPopover-paper, .MuiPopper-root, [role=menu], .MuiMenu-paper'))
            .filter(e => e.getBoundingClientRect().width > 60 && e.getBoundingClientRect().height > 10);
          const el = cands[cands.length - 1];
          return el ? { text: el.innerText, links: Array.from(el.querySelectorAll('a')).map(a => ({ text: a.innerText.trim(), href: a.getAttribute('href') })) } : null;
        });
      }
      await page.keyboard.press('Escape'); await sleep(400);
      return menu;
    } catch (e) { return 'ERR ' + e.message.slice(0, 120); }
  };
  out.navVisa = await grabMenu('Visa');
  out.navOthers = await grabMenu('Others');
  // currency
  try {
    const bdt = page.getByText('BDT', { exact: true }).first();
    await bdt.click(); await sleep(900);
    out.currencyMenu = await page.evaluate(() => {
      const cands = Array.from(document.querySelectorAll('.MuiPopover-paper, .MuiPopper-root, [role=menu], .MuiMenu-paper'))
        .filter(e => e.getBoundingClientRect().width > 60);
      const el = cands[cands.length - 1];
      return el ? el.innerText : null;
    });
    await page.screenshot({ path: path.join(OUT, 'screens', '21-currency-menu.png') });
    await page.keyboard.press('Escape');
  } catch (e) { out.currencyErr = e.message.slice(0, 150); }

  // ---- footer structure & trust / payment badges ----
  out.footer = await page.evaluate(() => {
    const f = document.querySelector('footer') || Array.from(document.querySelectorAll('div')).filter(d => /Copyright ©/.test(d.innerText) && d.innerText.length < 5000).pop();
    if (!f) return null;
    return {
      text: f.innerText,
      links: Array.from(f.querySelectorAll('a')).map(a => ({ text: a.innerText.trim().replace(/\s+/g, ' ').slice(0, 80), href: a.getAttribute('href') })),
      images: Array.from(f.querySelectorAll('img')).map(i => ({ alt: i.alt, src: i.src })),
    };
  });
  // all images with alt mentioning payment/trust
  out.badges = await page.evaluate(() => Array.from(document.querySelectorAll('img')).map(i => ({ alt: i.alt, src: i.src })).filter(i => /visa|master|amex|bkash|nagad|upay|tap|dbbl|dinner|ok|union|pci|stpay|iata|pata|basis|e-cab|comodo|dun|iso|superbrand|google/i.test(i.alt + ' ' + i.src)));
  // header / app store links
  out.appLinks = await page.evaluate(() => Array.from(document.querySelectorAll('a')).map(a => ({ text: a.innerText.trim().slice(0, 60), href: a.getAttribute('href'), aria: a.getAttribute('aria-label') })).filter(a => /apple|play\.google|tinyurl|apps\.apple/i.test(a.href || '')));
  out.floatingWidgets = await page.evaluate(() => Array.from(document.querySelectorAll('a, button, div[role=button]')).map(e => ({ tag: e.tagName, aria: e.getAttribute('aria-label'), title: e.getAttribute('title'), text: (e.innerText || '').trim().slice(0, 40) })).filter(e => /chat|whatsapp|messenger|support|call/i.test((e.aria || '') + ' ' + (e.title || '') + ' ' + e.text)).slice(0, 20));

  fs.writeFileSync(path.join(OUT, 'data', 'home-sections-nav.json'), JSON.stringify(out, null, 2));
  await ctx.close();

  // ================= MOBILE =================
  const mout = {};
  const mctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    locale: 'en-US',
  });
  const mp = await mctx.newPage();
  await mp.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4500);
  await mp.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await mp.screenshot({ path: path.join(OUT, 'screens', '30-home-mobile-390.png') });
  mout.textTop = await mp.evaluate(() => document.body.innerText.slice(0, 900));
  // full page jpeg
  await mp.screenshot({ path: path.join(OUT, 'screens', '31-home-mobile-fullpage.jpg'), fullPage: true, type: 'jpeg', quality: 55 });

  // header buttons (hamburger)
  mout.headerButtons = await mp.evaluate(() => Array.from(document.querySelectorAll('header button, header a, nav button, nav a')).slice(0, 30).map(b => ({
    tag: b.tagName, text: (b.innerText || '').trim().slice(0, 40), aria: b.getAttribute('aria-label'), href: b.getAttribute('href'),
  })));
  // click hamburger if exists
  const burger = mp.locator('header button, button[aria-label*="menu" i], button[aria-label*="Menu" i]').first();
  try {
    if (await burger.count()) {
      await burger.click({ timeout: 3000 });
      await sleep(1000);
      await mp.screenshot({ path: path.join(OUT, 'screens', '32-mobile-menu.png') });
      mout.menuText = await mp.evaluate(() => document.body.innerText.slice(0, 1200));
      await mp.keyboard.press('Escape'); await sleep(500);
    }
  } catch (e) { mout.burgerErr = e.message.slice(0, 150); }

  // scroll to widget + sections on mobile
  const mscroll = async (text, name) => {
    try {
      await mp.getByText(text, { exact: false }).first().scrollIntoViewIfNeeded({ timeout: 4000 });
      await sleep(900);
      await mp.screenshot({ path: path.join(OUT, 'screens', name) });
    } catch (e) {}
  };
  await mscroll('One Way', '33-mobile-widget.png');
  await mscroll('Exclusive Offers', '34-mobile-offers.png');
  await mscroll('Search Top Airlines', '35-mobile-airlines.png');
  await mscroll('Top Domestic & International Routes', '36-mobile-routes.png');
  await mscroll('Your all-in-one Travel App', '37-mobile-app-footer.png');

  fs.writeFileSync(path.join(OUT, 'data', 'home-mobile.json'), JSON.stringify(mout, null, 2));
  await mctx.close();

  console.log('done; sections', Object.keys(out).length, 'mobile keys', Object.keys(mout).length);
  await browser.close();
})();
