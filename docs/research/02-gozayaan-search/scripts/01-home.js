const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'home');
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });

  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(7000);
  await shot(page, '01-home-desktop.png');

  const info = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const inputs = [...document.querySelectorAll('input,button,select,[role=button],a')].filter(vis).slice(0, 120).map((e, i) => {
      const r = e.getBoundingClientRect();
      return { i, tag: e.tagName, type: e.type || '', text: (e.innerText || e.value || e.getAttribute('aria-label') || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 70), name: e.name || '', id: e.id || '', cls: String(e.className || '').slice(0, 60), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
    });
    return {
      title: document.title,
      url: location.href,
      bodyText: (document.body.innerText || '').slice(0, 2500),
      inputs,
      htmlSnippet: document.body.innerHTML.slice(0, 3000),
    };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'home-dom.json'), JSON.stringify(info, null, 2));
  console.log('TITLE', info.title);
  console.log('URL', info.url);
  console.log('BODY:\n' + info.bodyText);
  console.log('INPUTS:\n' + JSON.stringify(info.inputs, null, 1));
  console.log('ERRORS', errors.slice(0, 10));
  await browser.close();
})();
