// DOM structure explorer for GoZayaan homepage
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  const cookie = page.locator('button:has-text("I Understand")').first();
  try { if (await cookie.isVisible({ timeout: 1000 })) await cookie.click(); } catch (e) {}
  await page.waitForTimeout(1000);
  const out = await page.evaluate(() => {
    const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const desc = (el) => {
      const r = el.getBoundingClientRect();
      return { tag: el.tagName.toLowerCase(), id: el.id || '', cls: (el.className && el.className.toString ? el.className.toString() : '').slice(0, 100), top: Math.round(r.top + scrollY), h: Math.round(r.height), text: clean(el.innerText).slice(0, 150) };
    };
    const walk = (el, depth, maxDepth, out) => {
      if (depth > maxDepth) return;
      for (const c of el.children) {
        const r = c.getBoundingClientRect();
        if (r.height < 4 || r.width < 4) continue;
        const tag = c.tagName.toLowerCase();
        if (['SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT'].includes(c.tagName)) continue;
        out.push({ d: depth, ...desc(c) });
        if (depth < maxDepth - 1 && r.height > 60) walk(c, depth + 1, maxDepth, out);
      }
    };
    const root = document.querySelector('#__nuxt') || document.body;
    const out = [];
    walk(root, 0, 4, out);
    const all = [...document.querySelectorAll('*')].map((e) => ({ c: (e.className && e.className.toString ? e.className.toString() : ''), t: e.tagName })).filter((x) => /header|footer|navbar|nav-|menu/i.test(x.c));
    return {
      scrollY: scrollY, docH: document.documentElement.scrollHeight, bodyH: document.body.scrollHeight, inner: [innerWidth, innerHeight],
      nuxtChildren: root.children.length,
      outline: out,
      classHits: [...new Set(all.map((x) => x.t + '.' + x.c))].slice(0, 60),
      cookieButtons: [...document.querySelectorAll('button')].filter((b) => /understand|accept/i.test(b.innerText)).map((b) => b.innerText),
    };
  });
  fs.writeFileSync('/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/data/dom-outline.json', JSON.stringify(out, null, 1));
  console.log('docH', out.docH, 'bodyH', out.bodyH, 'nuxtChildren', out.nuxtChildren);
  console.log('CLASSHITS', out.classHits.join(' ; '));
  console.log('COOKIE', out.cookieButtons);
  console.log('OUTLINE');
  for (const o of out.outline.slice(0, 80)) console.log(' '.repeat(o.d) + `${o.tag}#${o.id}.${o.cls} top=${o.top} h=${o.h} :: ${o.text.slice(0, 80)}`);
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
