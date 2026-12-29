// Full structural tree of homepage main content
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  // scroll through to trigger everything
  for (let y = 0; y < 2800; y += 600) { await page.evaluate((yy) => scrollTo(0, yy), y); await page.waitForTimeout(250); }
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(800);
  const tree = await page.evaluate(() => {
    const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const maxDepth = 6;
    const lines = [];
    const walk = (el, d) => {
      for (const c of el.children) {
        if (['SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT'].includes(c.tagName)) continue;
        const tag = c.tagName.toLowerCase();
        const cls = (c.className && c.className.toString ? c.className.toString() : '').trim().slice(0, 110);
        const r = c.getBoundingClientRect();
        const txt = clean(c.innerText).slice(0, 140).replace(/\n/g, ' ');
        const own = [...c.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim().slice(0, 60);
        lines.push({ d, tag, cls, id: c.id, top: Math.round(r.top + scrollY), h: Math.round(r.height), w: Math.round(r.width), own, txt });
        if (d < maxDepth) walk(c, d + 1);
      }
    };
    const root = document.querySelector('.layout-wrapper > div') || document.querySelector('.layout-wrapper');
    walk(root, 0);
    return lines;
  });
  fs.writeFileSync('/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/data/dom-tree.json', JSON.stringify(tree, null, 1));
  for (const o of tree) {
    if (o.d <= 4) console.log(' '.repeat(o.d * 1) + `${o.tag}${o.id ? '#' + o.id : ''}.${o.cls} [t${o.top} h${o.h} w${o.w}] ${o.own ? '«' + o.own + '»' : ''} ${o.d <= 3 ? ':: ' + o.txt.slice(0, 90) : ''}`);
  }
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
