// Deep outline of header, main layout, footer; text per block
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5500);
  const out = await page.evaluate(() => {
    const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const walk = (el, depth, maxDepth, res) => {
      for (const c of el.children) {
        if (['SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT', 'svg'].includes(c.tagName)) continue;
        const r = c.getBoundingClientRect();
        if (r.height < 4 || r.width < 4) continue;
        res.push({ d: depth, tag: c.tagName.toLowerCase(), id: c.id || '', cls: (c.className && c.className.toString ? c.className.toString() : '').slice(0, 90), top: Math.round(r.top + scrollY), h: Math.round(r.height), w: Math.round(r.width), text: clean(c.innerText).slice(0, 120) });
        if (depth < maxDepth) walk(c, depth + 1, maxDepth, res);
      }
    };
    const res = {};
    const hdr = document.querySelector('#brand-header');
    const main = document.querySelector('.layout-wrapper');
    const ftr = document.querySelector('#footer');
    res.header = []; walk(hdr, 0, 4, res.header);
    res.main = []; walk(main, 0, 5, res.main);
    res.footer = []; walk(ftr, 0, 5, res.footer);
    res.mainHTML = main.outerHTML.length;
    return res;
  });
  fs.writeFileSync('/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/data/dom-deep.json', JSON.stringify(out, null, 1));
  for (const k of ['header', 'main', 'footer']) {
    console.log('\n===== ' + k.toUpperCase() + ' =====');
    for (const o of out[k]) console.log(' '.repeat(Math.min(o.d, 12)) + `${o.tag}#${o.id}.${o.cls} [${o.top},h${o.h},w${o.w}] :: ${o.text}`);
  }
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
