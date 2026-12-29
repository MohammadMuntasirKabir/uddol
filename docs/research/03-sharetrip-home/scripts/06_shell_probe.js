// ShareTrip shell probes: mobile header/nav, routes International tab, footer columns, airline tiles.
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const out = {};

  // ---------------- DESKTOP ----------------
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4500);
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

  // footer columns
  out.footerCols = await page.evaluate(() => {
    const f = document.querySelector('footer') || Array.from(document.querySelectorAll('div')).filter(d => /Copyright ©/.test(d.innerText) && d.innerText.length < 4000).pop();
    if (!f) return null;
    // find deepest container holding >2 block columns
    const cols = [];
    const walk = (el, depth) => {
      if (depth > 5) return;
      const kids = Array.from(el.children).filter(k => k.getBoundingClientRect().height > 20);
      if (kids.length >= 3 && kids.every(k => (k.innerText || '').length > 10 || k.querySelector('img'))) {
        kids.forEach(k => cols.push(k.innerText.replace(/\n+/g, ' / ').slice(0, 300)));
        return;
      }
      kids.forEach(k => walk(k, depth + 1));
    };
    walk(f, 0);
    return cols.slice(0, 10);
  });

  // footer screenshot (scroll to bottom)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await sleep(1200);
  await page.screenshot({ path: path.join(OUT, 'screens', '22-footer-bottom.png') });

  // airlines block: count tiles, get names+logos, any show-more
  out.airlinesDom = await page.evaluate(() => {
    const h = Array.from(document.querySelectorAll('h2')).find(e => /Search Top Airlines/.test(e.innerText));
    if (!h) return null;
    let root = h.closest('section') || h.parentElement.parentElement;
    const items = Array.from(root.querySelectorAll('a')).map(a => ({
      href: a.getAttribute('href'),
      text: a.innerText.trim().replace(/\s+/g, ' '),
      img: a.querySelector('img') ? a.querySelector('img').src : null,
    })).filter(x => x.href && x.href.includes('/airline/'));
    return { count: items.length, items, rootTextTail: root.innerText.slice(-400) };
  });

  // routes section: scroll into view centered, then click 'International'
  out.routes = await page.evaluate(() => {
    const h = Array.from(document.querySelectorAll('h2')).find(e => /Top Domestic & International Routes/.test(e.innerText));
    if (!h) return null;
    const root = h.closest('section') || h.parentElement.parentElement;
    const labels = Array.from(root.querySelectorAll('button, [role=radio], [role=tab], label, p, span')).map(e => (e.innerText || '').trim()).filter(t => t && t.length < 40);
    return { text: root.innerText.slice(0, 800), labels: Array.from(new Set(labels)).slice(0, 30) };
  });
  const routesH = page.getByRole('heading', { name: /Top Domestic & International Routes/ });
  await routesH.scrollIntoViewIfNeeded();
  await sleep(500);
  await page.evaluate(() => window.scrollBy(0, 60));
  await sleep(700);
  await page.screenshot({ path: path.join(OUT, 'screens', '19b-routes-top.png') });
  // try click International
  try {
    const intl = page.getByText('International', { exact: true }).last();
    await intl.click({ timeout: 4000 });
    await sleep(1200);
    out.routesIntl = await page.evaluate(() => {
      const h = Array.from(document.querySelectorAll('h2')).find(e => /Top Domestic & International Routes/.test(e.innerText));
      const root = h.closest('section') || h.parentElement.parentElement;
      return {
        text: root.innerText.slice(0, 1200),
        links: Array.from(root.querySelectorAll('a')).map(a => ({ text: a.innerText.trim().replace(/\s+/g, ' '), href: a.getAttribute('href') })),
      };
    });
    await page.screenshot({ path: path.join(OUT, 'screens', '19c-routes-intl.png') });
  } catch (e) { out.routesIntlErr = e.message.slice(0, 150); }

  fs.writeFileSync(path.join(OUT, 'data', 'shell-probe.json'), JSON.stringify(out, null, 2));
  await ctx.close();

  // ---------------- MOBILE ----------------
  const mout = {};
  const mctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', locale: 'en-US',
  });
  const mp = await mctx.newPage();
  await mp.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4500);
  await mp.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  mout.topEls = await mp.evaluate(() => {
    const els = Array.from(document.querySelectorAll('a, button, [role=button], img, svg')).filter(e => {
      const r = e.getBoundingClientRect(); return r.top < 120 && r.width > 0 && r.height > 0;
    }).map(e => ({ tag: e.tagName, text: (e.innerText || '').trim().slice(0, 30), aria: e.getAttribute('aria-label'), href: e.getAttribute('href'), x: Math.round(e.getBoundingClientRect().x), y: Math.round(e.getBoundingClientRect().y), w: Math.round(e.getBoundingClientRect().width), cls: (e.className && e.className.toString ? e.className.toString().slice(0, 60) : '') }));
    return els;
  });
  mout.fixedEls = await mp.evaluate(() => Array.from(document.querySelectorAll('body *')).filter(e => { const c = getComputedStyle(e); return (c.position === 'fixed' || c.position === 'sticky') && e.getBoundingClientRect().width > 20 && e.getBoundingClientRect().height > 20; }).slice(0, 15).map(e => ({ tag: e.tagName, cls: e.className.toString().slice(0, 60), text: (e.innerText || '').trim().slice(0, 60), y: Math.round(e.getBoundingClientRect().y) })));
  // click top-left menu icon if present
  const menuBtn = mp.locator('button').filter({ has: mp.locator('svg') }).first();
  mout.buttonCount = await mp.locator('button').count();
  mout.buttonTexts = await mp.evaluate(() => Array.from(document.querySelectorAll('button')).slice(0, 15).map(b => ({ text: (b.innerText || '').trim().slice(0, 30), aria: b.getAttribute('aria-label'), y: Math.round(b.getBoundingClientRect().y), w: Math.round(b.getBoundingClientRect().width) })));
  // Try open mobile menu: prefer button with aria-label menu / hamburger
  try {
    const cands = await mp.locator('button').all();
    for (const b of cands) {
      const box = await b.boundingBox();
      if (box && box.y < 90 && box.width < 60) {
        await b.click({ timeout: 2000 });
        await sleep(1000);
        const t = await mp.evaluate(() => document.body.innerText.slice(0, 1200));
        mout.afterTopBtnClick = { box, text: t };
        await mp.screenshot({ path: path.join(OUT, 'screens', '32-mobile-menu.png') });
        break;
      }
    }
  } catch (e) { mout.menuErr = e.message.slice(0, 150); }

  // reload to reset; tap From field -> mobile dialog?
  await mp.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);
  try {
    const from = mp.getByText('Dhaka', { exact: true }).first();
    await from.click({ timeout: 3000 });
    await sleep(1500);
    mout.afterFromTap = await mp.evaluate(() => {
      const dlg = document.querySelector('[role=dialog]');
      return { bodyTop: document.body.innerText.slice(0, 600), dialog: dlg ? dlg.innerText.slice(0, 800) : null };
    });
    await mp.screenshot({ path: path.join(OUT, 'screens', '38-mobile-airport-dialog.png') });
  } catch (e) { mout.fromTapErr = e.message.slice(0, 200); }

  fs.writeFileSync(path.join(OUT, 'data', 'mobile-shell-probe.json'), JSON.stringify(mout, null, 2));
  await mctx.close();
  console.log('done', Object.keys(out).length, Object.keys(mout).length);
  await browser.close();
})();
