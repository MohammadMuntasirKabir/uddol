const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'fare2');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 25; i++) { await sleep(1000); if (await page.locator('.flight-card-container').count() > 0) break; }
  await sleep(4000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(500);

  await page.locator('.flight-card-container .select-flight-btn').first().click();
  await sleep(3500);
  await shot(page, '14-fare-selection-desktop.png');
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-fare-expanded.html'), await page.content());

  const dom = await page.evaluate(() => {
    const selBtns = [...document.querySelectorAll('.select-btn, button')].filter(b => b.offsetParent && /^select$/i.test((b.innerText || '').trim()));
    const btnInfo = selBtns.map(b => {
      let chain = []; let e = b;
      for (let i = 0; i < 6 && e; i++) { chain.push(e.tagName + '.' + String(e.className).replace(/\s+/g, '.').slice(0, 90)); e = e.parentElement; }
      return { text: b.innerText.trim(), cls: b.className, chain };
    });
    // find visible fare panels
    const fareEls = [...document.querySelectorAll('[class*=fare]')].filter(e => e.offsetParent);
    const seen = new Set();
    const panels = [];
    for (const e of fareEls) {
      const t = (e.innerText || '').trim();
      if (!t || t.length < 10) continue;
      const k = e.className + '|' + t.slice(0, 80);
      if (seen.has(k)) continue; seen.add(k);
      if (/fare-detail|fare-details|fare-container|fare-list|fare-item|fare-card|fare-option|fare-detail-wrapper|flight-fare/i.test(e.className)) {
        panels.push({ cls: e.className, text: t.slice(0, 1500), html: e.outerHTML.slice(0, 6000), tag: e.tagName, parentCls: String(e.parentElement && e.parentElement.className).slice(0, 100) });
      }
    }
    return { btnInfo, panels: panels.slice(0, 8) };
  });
  console.log('SELECT BTNS', JSON.stringify(dom.btnInfo, null, 1).slice(0, 3000));
  console.log('PANELS', dom.panels.map(p => ({ cls: p.cls, parent: p.parentCls, text: p.text.slice(0, 600) })));
  fs.writeFileSync(path.join(ROOT, 'raw', 'fare-panels-dom.json'), JSON.stringify(dom, null, 2));

  // click first Select button
  const first = page.locator('button.select-btn').first();
  console.log('SELECT COUNT', await first.count());
  if (await first.count()) {
    await first.scrollIntoViewIfNeeded().catch(() => {});
    await shot(page, '15-fare-panel-scrolled.png');
    await first.click();
    await sleep(5000);
    console.log('URL AFTER SELECT', page.url());
    await shot(page, '16-after-select-desktop.png');
    const after = await page.evaluate(() => ({ url: location.href, title: document.title, bodyText: document.body.innerText.slice(0, 6000), dialogs: [...document.querySelectorAll('[role=dialog], .modal, [class*=modal]')].filter(e => e.offsetParent).map(e => (e.innerText || '').slice(0, 800)), inputs: [...document.querySelectorAll('input, select, textarea')].filter(e => e.offsetParent).map(e => ({ tag: e.tagName, type: e.type, name: e.name, ph: e.placeholder, label: (e.labels && e.labels[0] ? e.labels[0].innerText : '').slice(0, 40), value: '' })).slice(0, 60) }));
    fs.writeFileSync(path.join(ROOT, 'raw', 'after-select-dom.json'), JSON.stringify(after, null, 2));
    console.log('AFTER BODY:\n', after.bodyText.slice(0, 3000));
    console.log('DIALOGS', JSON.stringify(after.dialogs).slice(0, 1000));
    // screenshot final state of new page if navigated; else same
    await sleep(1500);
  }
  await browser.close();
})();
