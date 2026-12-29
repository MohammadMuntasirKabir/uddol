// Visual/UX capture for one page at desktop + mobile.
// Usage: node capture.js <siteSlug> <pageSlug> <url> [waitMs]
// Writes screens/<site>-<page>-{1440,390}.png and data/computed-<site>-<page>.json
const fs = require('fs');
const path = require('path');
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');

const ROOT = path.resolve(__dirname, '..');
const site = process.argv[2];
const pageSlug = process.argv[3];
const url = process.argv[4];
const waitMs = parseInt(process.argv[5] || '5000', 10);

const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
];

async function dismissOverlays(page) {
  try {
    const handles = await page.$$('button, [role="button"], a');
    for (const h of handles.slice(0, 200)) {
      const txt = (await h.innerText().catch(() => '') || '').trim().toLowerCase();
      if (/^(accept( all)?|allow all|i agree|got it|ok|close|dismiss|no thanks|maybe later)$/.test(txt)) {
        const box = await h.boundingBox().catch(() => null);
        if (box && box.width > 0 && box.height > 0) {
          await h.click({ timeout: 1500 }).catch(() => {});
        }
      }
    }
  } catch (e) {}
}

const EXTRACT = () => {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none' && parseFloat(s.opacity || '1') > 0.05;
  };
  const hex = (c) => {
    if (!c || c === 'rgba(0, 0, 0, 0)' || c === 'transparent') return null;
    const m = c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
    if (!m) return c;
    if (m[4] !== undefined && parseFloat(m[4]) < 0.3) return null;
    const to = (v) => Math.round(parseFloat(v)).toString(16).padStart(2, '0');
    return '#' + to(m[1]) + to(m[2]) + to(m[3]);
  };
  const styleOf = (el) => {
    if (!el) return null;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName.toLowerCase(),
      cls: (el.className && typeof el.className === 'string' ? el.className : '').slice(0, 120),
      text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 90),
      color: hex(s.color),
      bg: hex(s.backgroundColor),
      bgImage: s.backgroundImage !== 'none' ? s.backgroundImage.slice(0, 200) : null,
      fontFamily: s.fontFamily,
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
      lineHeight: s.lineHeight,
      letterSpacing: s.letterSpacing,
      borderRadius: s.borderRadius,
      boxShadow: s.boxShadow === 'none' ? null : s.boxShadow.slice(0, 160),
      border: s.borderTopWidth + ' ' + s.borderTopStyle + ' ' + s.borderTopColor,
      textTransform: s.textTransform,
      padding: s.padding,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    };
  };

  const out = {
    url: location.href,
    title: document.title,
    metaDescription: (document.querySelector('meta[name="description"]') || {}).content || null,
    body: styleOf(document.body),
    htmlBg: hex(getComputedStyle(document.documentElement).backgroundColor),
  };

  // palette histogram
  const bgCount = {}, fgCount = {}, fontCount = {}, weightCount = {}, radiusCount = {}, shadowCount = {};
  const bump = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; };
  const all = Array.from(document.querySelectorAll('body *'));
  let visible = 0;
  for (const el of all) {
    if (!vis(el)) continue;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width * r.height < 400) continue;
    visible++;
    bump(bgCount, hex(s.backgroundColor));
    if ((el.innerText || '').trim().length > 0 && r.width > 8 && r.height > 8) bump(fgCount, hex(s.color));
    if ((el.innerText || '').trim().length > 0) {
      bump(fontCount, s.fontFamily.split(',')[0].replace(/["']/g, '').trim());
      bump(weightCount, s.fontWeight);
    }
    bump(radiusCount, s.borderRadius);
    if (s.boxShadow !== 'none') bump(shadowCount, s.boxShadow.slice(0, 80));
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  out.palette = {
    visibleElements: visible,
    background: top(bgCount, 14),
    text: top(fgCount, 12),
    fonts: top(fontCount, 8),
    weights: top(weightCount, 8),
    radii: top(radiusCount, 10),
    shadows: top(shadowCount, 6),
  };

  // structural samples
  const q = (sel, n = 6) => Array.from(document.querySelectorAll(sel)).filter(vis).slice(0, n).map(styleOf);
  out.samples = {
    header: q('header, [class*="header" i], [class*="navbar" i], [class*="nav-bar" i]', 4),
    nav: q('nav', 4),
    navLinks: Array.from(document.querySelectorAll('header a, nav a, [class*="header" i] a, [class*="navbar" i] a'))
      .filter(vis).slice(0, 30).map(a => ({ text: (a.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40), href: a.getAttribute('href'), color: hex(getComputedStyle(a).color), weight: getComputedStyle(a).fontWeight, size: getComputedStyle(a).fontSize })),
    h1: q('h1', 3),
    h2: q('h2', 8),
    buttons: q('button, a[class*="btn" i], [role="button"]', 10),
    inputs: q('input, select', 4),
    forms: q('form', 4),
    heroLike: q('[class*="hero" i], [class*="banner" i], [class*="search" i], section', 8),
    cards: q('[class*="card" i], [class*="offer" i], [class*="deal" i]', 8),
    footer: q('footer, [class*="footer" i]', 3),
  };

  // content signals
  const txt = (sel, n = 12) => Array.from(document.querySelectorAll(sel)).filter(vis)
    .map(e => (e.innerText || '').replace(/\s+/g, ' ').trim()).filter(t => t.length > 0).slice(0, n);
  out.content = {
    h1Text: txt('h1', 3),
    h2Text: txt('h2', 14),
    h3Text: txt('h3', 10),
    buttonTexts: Array.from(new Set(Array.from(document.querySelectorAll('button, a[class*="btn" i]')).filter(vis)
      .map(e => (e.innerText || '').replace(/\s+/g, ' ').trim()).filter(t => t && t.length < 40))).slice(0, 25),
    images: Array.from(document.querySelectorAll('img')).filter(vis).slice(0, 30).map(i => ({
      alt: i.alt, src: (i.currentSrc || i.src || '').slice(0, 200), w: Math.round(i.getBoundingClientRect().width), h: Math.round(i.getBoundingClientRect().height)
    })),
    svgCount: document.querySelectorAll('svg').length,
    bgImageUrls: Array.from(new Set(Array.from(document.querySelectorAll('body *')).filter(vis).map(e => getComputedStyle(e).backgroundImage).filter(b => b && b.includes('url(')).map(b => b.slice(0, 160)))).slice(0, 12),
  };

  // links inventory (internal)
  out.links = Array.from(new Set(Array.from(document.querySelectorAll('a[href]')).map(a => a.getAttribute('href')))).filter(Boolean).slice(0, 120);
  out.stylesheetHosts = Array.from(new Set(Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(l => { try { return new URL(l.href).hostname; } catch (e) { return null; } }).filter(Boolean)));
  out.scriptHosts = Array.from(new Set(Array.from(document.querySelectorAll('script[src]')).map(l => { try { return new URL(l.src).hostname; } catch (e) { return null; } }).filter(Boolean)));
  return out;
};

(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const results = {};
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      locale: 'en-US',
      deviceScaleFactor: 1,
      isMobile: vp.width < 500,
      hasTouch: vp.width < 500,
    });
    const page = await ctx.newPage();
    const reqs = [];
    page.on('request', r => { if (reqs.length < 60 && r.resourceType() === 'xhr') reqs.push(r.method() + ' ' + r.url().slice(0, 160)); });
    let status = null, err = null;
    try {
      const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      status = resp ? resp.status() : null;
      await page.waitForTimeout(waitMs);
      await dismissOverlays(page);
      await page.waitForTimeout(800);
      // scroll to trigger lazy content, then back
      await page.evaluate(async () => {
        const h = document.body.scrollHeight;
        for (let y = 0; y < Math.min(h, 5000); y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
        window.scrollTo(0, 0);
        await new Promise(r => setTimeout(r, 300));
      });
      const shot = path.join(ROOT, 'screens', `${site}-${pageSlug}-${vp.name}.png`);
      fs.mkdirSync(path.dirname(shot), { recursive: true });
      await page.screenshot({ path: shot });
      const info = await page.evaluate(EXTRACT);
      info.httpStatus = status;
      info.viewport = vp;
      info.xhrSample = reqs.slice(0, 15);
      results[vp.name] = info;
    } catch (e) {
      err = String(e).slice(0, 300);
      results[vp.name] = { error: err, httpStatus: status, url };
      try { await page.screenshot({ path: path.join(ROOT, 'screens', `${site}-${pageSlug}-${vp.name}-error.png`) }); } catch (e2) {}
    }
    await ctx.close();
  }
  const outfile = path.join(ROOT, 'data', `computed-${site}-${pageSlug}.json`);
  fs.writeFileSync(outfile, JSON.stringify(results, null, 1));
  console.log('WROTE', outfile, 'status', results['1440'].httpStatus, results['390'].httpStatus);
  await browser.close();
})();
