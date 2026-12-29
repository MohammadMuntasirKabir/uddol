const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-landing.json'));
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  console.log('URL', page.url());
  console.log('TITLE', await page.title());
  await shot(page, '01-flight-landing-desktop.png');

  const info = await page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const inputs = [...document.querySelectorAll('input,button,select,[role=button],[role=combobox]')]
      .filter(vis)
      .map(el => ({
        tag: el.tagName, role: el.getAttribute('role'), type: el.getAttribute('type'),
        name: el.getAttribute('name'), id: el.id, placeholder: el.getAttribute('placeholder'),
        aria: el.getAttribute('aria-label'), text: (el.innerText || '').trim().slice(0, 80),
        cls: (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '').toString().slice(0, 120),
        rect: (() => { const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(),
      }));
    return { inputs, bodyText: document.body.innerText.slice(0, 4000), cookies: document.cookie };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'landing-dom.json'), JSON.stringify(info, null, 2));
  console.log(JSON.stringify(info.inputs.slice(0, 60), null, 1));
  console.log('--- body text ---');
  console.log(info.bodyText.slice(0, 2000));
  net.save();
  console.log('NET records', net.records.length, net.records.map(r => `${r.method} ${r.status} ${r.url.slice(0, 140)}`).join('\n'));
  await browser.close();
})();
