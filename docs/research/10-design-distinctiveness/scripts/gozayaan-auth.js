// GoZayaan auth overlay capture at 1440 + 390. Opens modal, never submits.
const path = require('path');
const fs = require('fs');
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
const VPS = [{ n: '1440', w: 1440, h: 900 }, { n: '390', w: 390, h: 844 }];
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const out = {};
  for (const vp of VPS) {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
    const page = await ctx.newPage();
    await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(7000);
    await page.evaluate(() => {
      const el = Array.from(document.querySelectorAll('button, a, div, span')).find(e => ['Sign In', 'Sign in'].includes((e.innerText || '').trim()));
      if (el) el.click();
    });
    await page.waitForTimeout(3000);
    const info = await page.evaluate(() => {
      const hex = (c) => { const m = (c || '').match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/); if (!m) return c; const t = v => Math.round(+v).toString(16).padStart(2, '0'); return '#' + t(m[1]) + t(m[2]) + t(m[3]); };
      const st = (el) => { if (!el) return null; const s = getComputedStyle(el), r = el.getBoundingClientRect(); return { cls: String(el.className).slice(0, 80), bg: hex(s.backgroundColor), color: hex(s.color), font: s.fontFamily.slice(0, 60), size: s.fontSize, weight: s.fontWeight, radius: s.borderRadius, shadow: s.boxShadow === 'none' ? null : s.boxShadow.slice(0, 90), border: s.borderTopWidth + ' ' + s.borderTopColor, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; };
      const card = document.querySelector('.auth-card');
      const pageEl = document.querySelector('.auth-page');
      return {
        url: location.href,
        authCard: st(card), authPage: st(pageEl),
        cardText: card ? (card.innerText || '').replace(/\n{2,}/g, '\n').trim().slice(0, 800) : null,
        inputs: Array.from(document.querySelectorAll('.auth-card input, .auth-page input')).map(i => ({ type: i.type, id: i.id, placeholder: i.placeholder, cls: String(i.className).slice(0, 60), style: st(i) })),
        buttons: Array.from(document.querySelectorAll('.auth-card button, .auth-page button, .auth-card a, .auth-page a')).map(b => ({ text: (b.innerText || '').trim().slice(0, 40), style: st(b) })).filter(b => b.text),
        overlayBg: (() => { const el = document.querySelector('.auth-page'); return el ? hex(getComputedStyle(el).backgroundColor) : null; })(),
      };
    });
    out[vp.n] = info;
    await page.screenshot({ path: path.join(ROOT, 'screens', `gozayaan-auth-${vp.n}.png`) });
    await ctx.close();
  }
  fs.writeFileSync(path.join(ROOT, 'data', 'computed-gozayaan-auth.json'), JSON.stringify(out, null, 1));
  console.log('done');
  await browser.close();
})();
