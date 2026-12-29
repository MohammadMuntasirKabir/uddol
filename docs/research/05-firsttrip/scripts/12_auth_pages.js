// Auth pages recon: /signin & /signup, desktop + mobile screenshots, DOM fields/validation (no submit).
const fs = require('fs');
const path = require('path');
const { launch, shot, raw } = require('./pw_common');

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function inspect(page) {
  return page.evaluate(() => {
    const clean = (s) => (s || '').trim();
    const inputs = [...document.querySelectorAll('input, select, textarea')].map((e) => ({
      tag: e.tagName, type: e.type, name: e.name, id: e.id, placeholder: e.placeholder,
      required: e.required, minLength: e.minLength, maxLength: e.maxLength, pattern: e.pattern, inputMode: e.inputMode, autocomplete: e.autocomplete,
    }));
    const buttons = [...document.querySelectorAll('button, [role="button"], a[href="#"]')].map((b) => ({ t: clean(b.innerText).slice(0, 40), type: b.type || null, dt: b.getAttribute('data-testid'), aria: b.getAttribute('aria-label'), href: b.getAttribute('href') }));
    const links = [...document.querySelectorAll('a')].map((a) => ({ t: clean(a.innerText).slice(0, 50), href: a.getAttribute('href') }));
    const forms = [...document.querySelectorAll('form')].map((f) => ({ action: f.getAttribute('action'), method: f.method, html: f.outerHTML.slice(0, 2500) }));
    const tabs = [...document.querySelectorAll('[role="tab"], [class*="tab"], [data-state]')].slice(0, 20).map((t) => ({ t: clean(t.innerText).slice(0, 40), cls: (t.className || '').toString().slice(0, 60) }));
    const social = [...document.querySelectorAll('button, a')].filter((b) => /google|facebook|apple|social|continue with/i.test(b.innerText + (b.getAttribute('aria-label') || '') + (b.getAttribute('href') || ''))).map((b) => ({ t: clean(b.innerText).slice(0, 40), aria: b.getAttribute('aria-label'), dt: b.getAttribute('data-testid') }));
    const imgs = [...document.querySelectorAll('img')].map((i) => ({ alt: i.alt, src: (i.currentSrc || i.src || '').slice(0, 160) }));
    return { title: document.title, url: location.href, text: document.body.innerText.slice(0, 3000), inputs, buttons, links: links.slice(0, 40), forms, tabs, social, imgs: imgs.slice(0, 20) };
  });
}

(async () => {
  const browser = await launch();
  const out = {};
  for (const [name, url] of [['signin', 'https://firsttrip.com/signin'], ['signup', 'https://firsttrip.com/signup']]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US', userAgent: UA });
    const page = await ctx.newPage();
    const net = [];
    page.on('request', (r) => { if (/api\/|auth|login|register|otp/i.test(r.url()) && !/_next\/static/.test(r.url())) net.push(r.method() + ' ' + r.url().slice(0, 200) + ' ' + (r.postData() || '').slice(0, 200)); });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(6000);
    await shot(page, `12-${name}-desktop-1440.png`);
    out[name] = await inspect(page);
    out[name + '_net'] = net;
    await ctx.close();

    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
    const m = await mctx.newPage();
    await m.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await m.waitForTimeout(5000);
    await shot(m, `13-${name}-mobile-390.png`);
    await mctx.close();
  }
  fs.writeFileSync(path.join(raw, 'auth-pages.json'), JSON.stringify(out, null, 1));
  for (const k of ['signin', 'signup']) {
    const o = out[k];
    console.log('=====', k, o.title, o.url);
    console.log('TEXT:', o.text.slice(0, 900));
    console.log('INPUTS:', JSON.stringify(o.inputs, null, 1));
    console.log('BUTTONS:', JSON.stringify(o.buttons.slice(0, 20)));
    console.log('TABS:', JSON.stringify(o.tabs));
    console.log('SOCIAL:', JSON.stringify(o.social));
    console.log('LINKS:', JSON.stringify(o.links.filter((l) => /sign|login|forgot|terms|privacy|otp/i.test(l.t + l.href))));
    console.log('NET:', JSON.stringify(out[k + '_net']));
  }
  await browser.close();
})();
