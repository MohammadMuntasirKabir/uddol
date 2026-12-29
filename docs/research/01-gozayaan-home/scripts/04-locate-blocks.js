// Locate key homepage blocks & dump their ancestry
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  const out = await page.evaluate(() => {
    const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const info = (el) => { const r = el.getBoundingClientRect(); return `${el.tagName.toLowerCase()}#${el.id}.${(el.className && el.className.toString ? el.className.toString() : '').slice(0, 80)} top=${Math.round(r.top + scrollY)} h=${Math.round(r.height)} w=${Math.round(r.width)} display=${getComputedStyle(el).display} pos=${getComputedStyle(el).position} ov=${getComputedStyle(el).overflow}`; };
    const ancestors = (txt) => {
      const el = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && clean(e.innerText).includes(txt));
      if (!el) return null;
      const chain = [];
      let c = el;
      while (c && c !== document.body) { chain.push(info(c)); c = c.parentElement; }
      return chain.slice(0, 12);
    };
    const main = document.querySelector('.layout-wrapper');
    const kids = [...main.children].map((c) => ({ info: info(c), kids: c.children.length, htmlLen: c.outerHTML.length, text: clean(c.innerText).slice(0, 200) }));
    // all elements whose direct text has 'Hot Deals' or deals
    const anchors = {};
    for (const k of ['Hot Deals', 'Special', 'How to book', 'Download', 'app', 'Airlines', 'Popular', 'Trust', 'IATA', 'ATAB', 'Tourist']) {
      const el = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,div,span')].find((e) => e.children.length < 3 && clean(e.innerText).toLowerCase().includes(k.toLowerCase()) && clean(e.innerText).length < 120);
      if (el) anchors[k] = { txt: clean(el.innerText).slice(0, 100), chain: ancestors(clean(el.innerText).slice(0, 25)) || [] };
    }
    return { scrollH: document.documentElement.scrollHeight, kids, anchors, bodyClasses: document.body.className };
  });
  fs.writeFileSync('/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/data/dom-anchors.json', JSON.stringify(out, null, 1));
  console.log('scrollH', out.scrollH, 'mainKids', out.kids.length);
  for (const k of out.kids) console.log('MAIN CHILD', k.info, 'nKids', k.kids, 'htmlLen', k.htmlLen, '::', k.text);
  for (const [k, v] of Object.entries(out.anchors)) { console.log('\nANCHOR', k, '=>', v.txt); v.chain.forEach((c) => console.log('  ', c)); }
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
