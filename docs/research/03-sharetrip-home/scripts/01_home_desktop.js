// ShareTrip homepage recon — desktop 1440x900. Read-only: no clicks that submit.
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
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'en-US',
  });
  const page = await ctx.newPage();
  const reqs = [];
  page.on('request', r => {
    try {
      const u = new URL(r.url());
      let body = r.postData();
      if (body && body.length > 2000) body = body.slice(0, 2000) + '…';
      reqs.push({ t: Date.now(), method: r.method(), host: u.host, path: u.pathname + u.search, type: r.resourceType(), body: body || undefined });
    } catch (e) {}
  });
  const resp = await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await sleep(2000);

  fs.writeFileSync(path.join(OUT, 'screens', '01-home-desktop-1440.png'), await page.screenshot({ type: 'png' }));

  // text snapshot
  const text = await page.evaluate(() => document.body.innerText);
  fs.writeFileSync(path.join(OUT, 'data', 'home-text-desktop.txt'), text);

  // links
  const links = await page.evaluate(() => Array.from(document.querySelectorAll('a')).map(a => ({
    text: (a.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 120),
    href: a.getAttribute('href'),
  })).filter(x => x.href || x.text));
  fs.writeFileSync(path.join(OUT, 'data', 'home-links.json'), JSON.stringify(links, null, 2));

  // computed styles of body/root/buttons
  const styles = await page.evaluate(() => {
    const pick = (el) => {
      if (!el) return null;
      const c = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName, cls: (el.className && el.className.toString ? el.className.toString().slice(0, 200) : ''),
        bg: c.backgroundColor, color: c.color, font: c.fontFamily, fontSize: c.fontSize,
        fontWeight: c.fontWeight, radius: c.borderRadius, border: c.border,
        shadow: c.boxShadow, w: Math.round(r.width), h: Math.round(r.height),
      };
    };
    const els = Array.from(document.querySelectorAll('body *'));
    const buttons = Array.from(document.querySelectorAll('button, a[role=button], [class*=btn], [class*=button]')).slice(0, 40).map(pick);
    return {
      body: pick(document.body),
      buttons,
      headings: Array.from(document.querySelectorAll('h1,h2,h3')).slice(0, 30).map(e => ({ tag: e.tagName, text: e.innerText.slice(0, 120), ...pick(e) })),
      // heavy bg colors used
      bgCounts: (() => {
        const m = {};
        for (const el of els) {
          const c = getComputedStyle(el).backgroundColor;
          if (!c || c === 'rgba(0, 0, 0, 0)') continue;
          const r = el.getBoundingClientRect();
          if (r.width * r.height < 400) continue;
          m[c] = (m[c] || 0) + 1;
        }
        return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 30);
      })(),
      colorCounts: (() => {
        const m = {};
        for (const el of els) {
          const c = getComputedStyle(el).color;
          const t = (el.innerText || '').trim();
          if (!t) continue;
          m[c] = (m[c] || 0) + 1;
        }
        return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 20);
      })(),
    };
  });
  fs.writeFileSync(path.join(OUT, 'data', 'home-styles-desktop.json'), JSON.stringify(styles, null, 2));

  fs.writeFileSync(path.join(OUT, 'data', 'home-network-desktop.json'), JSON.stringify(reqs, null, 2));

  const imgs = await page.evaluate(() => Array.from(document.querySelectorAll('img')).map(i => ({ src: i.currentSrc || i.src, alt: i.alt, w: i.naturalWidth, h: i.naturalHeight })));
  fs.writeFileSync(path.join(OUT, 'data', 'home-images.json'), JSON.stringify(imgs, null, 2));

  console.log('status', resp.status(), 'textlen', text.length, 'links', links.length, 'reqs', reqs.length, 'imgs', imgs.length);
  await browser.close();
})();
