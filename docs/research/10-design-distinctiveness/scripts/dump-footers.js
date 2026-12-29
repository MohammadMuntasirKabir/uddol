// Footer content + style extraction (walks up from copyright line).
const path = require('path');
const fs = require('fs');
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
const SITES = [
  ['gozayaan', 'https://gozayaan.com/?search=flight', 7000],
  ['sharetrip', 'https://sharetrip.net/', 6000],
  ['firsttrip', 'https://firsttrip.com/', 6000],
  ['takeoffbd', 'https://takeoffbd.com/', 6000],
  ['flyghuri', 'https://flyghuri.com/', 5000],
];
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const out = {};
  for (const [site, url, wait] of SITES) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
    const page = await ctx.newPage();
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(wait);
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 900) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 150)); } });
      await page.waitForTimeout(800);
      out[site] = await page.evaluate(() => {
        const hex = (c) => { const m = (c || '').match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/); if (!m) return c; const t = v => Math.round(+v).toString(16).padStart(2, '0'); return '#' + t(m[1]) + t(m[2]) + t(m[3]); };
        const cands = Array.from(document.querySelectorAll('div, footer, section')).filter(e => /©|copyright/i.test(e.innerText || ''));
        // choose the largest (outermost) element that still has a footer-ish size
        let target = null;
        for (let i = 0; i < 6; i++) {
          const el = cands.find(e => { const r = e.getBoundingClientRect(); return r.height > 120 && r.height < 1400 && (e.innerText || '').length < 6000; });
          if (!el) break;
          target = el; break;
        }
        if (!target) return { error: 'no footer candidate' };
        let outer = target;
        for (let i = 0; i < 3; i++) {
          const p = outer.parentElement;
          if (p && (p.innerText || '').length < 8000) outer = p;
        }
        const s = getComputedStyle(outer);
        const headings = Array.from(outer.querySelectorAll('h2,h3,h4,h5,[class*="title" i],[class*="heading" i]')).map(h => (h.innerText || '').replace(/\s+/g, ' ').trim()).filter(t => t && t.length < 60).slice(0, 20);
        const imgs = Array.from(outer.querySelectorAll('img')).map(i => i.alt || i.src.split('/').pop().slice(0, 50)).slice(0, 30);
        const links = Array.from(outer.querySelectorAll('a')).map(a => (a.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 80);
        return {
          bg: hex(s.backgroundColor), color: hex(s.color), fontFamily: s.fontFamily.slice(0, 40), pad: s.padding,
          rect: (() => { const r = outer.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
          headings, imgs, links,
          text: (outer.innerText || '').replace(/\n{2,}/g, '\n').trim().slice(0, 2200),
        };
      });
      console.log('OK', site);
    } catch (e) { out[site] = { error: String(e).slice(0, 200) }; console.log('ERR', site); }
    await ctx.close();
  }
  fs.writeFileSync(path.join(ROOT, 'data', 'footers.json'), JSON.stringify(out, null, 1));
  await browser.close();
})();
