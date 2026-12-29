const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');
(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'widget');

  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(6000);
  // dismiss cookie banner
  const btn = page.locator('button:has-text("I Understand")').first();
  if (await btn.count()) { await btn.click().catch(()=>{}); await sleep(500); }

  // find search widget structure
  const formHtml = await page.evaluate(() => {
    const cands = [...document.querySelectorAll('form, [class*=search], [class*=Searchbar]')];
    const big = cands.filter(e => e.innerText && e.innerText.includes('One Way') && e.innerText.includes('TRAVELER')).sort((a,b)=>a.innerHTML.length-b.innerHTML.length);
    const el = big[0] || cands[0];
    return el ? { cls: el.className, tag: el.tagName, html: el.outerHTML.slice(0, 12000) } : null;
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'search-widget.html'), formHtml ? formHtml.html : '');
  console.log('FORM', formHtml && formHtml.tag, formHtml && formHtml.cls);

  // inputs inside widget
  const inps = await page.evaluate(() => [...document.querySelectorAll('input')].map(e => ({ type: e.type, placeholder: e.placeholder, value: e.value, cls: String(e.className).slice(0,80), readOnly: e.readOnly, id: e.id })));
  console.log('INPUTS', JSON.stringify(inps));

  // click the departure date field
  const clicked = await page.evaluate(() => {
    const all = [...document.querySelectorAll('*')];
    const lab = all.filter(e => e.children.length === 0 && /DEPARTURE DATE/i.test(e.textContent || ''));
    if (!lab.length) return 'nolabel';
    let box = lab[0];
    for (let i = 0; i < 5 && box.parentElement; i++) {
      box = box.parentElement;
      if (box.innerText.includes('Sunday') || /date/i.test(box.className)) break;
    }
    const r = box.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, cls: box.className };
  });
  console.log('DATEBOX', clicked);
  if (clicked && clicked.x) {
    await page.mouse.click(clicked.x, clicked.y);
    await sleep(1200);
    await shot(page, '02-home-datepicker.png');
    const dp = await page.evaluate(() => {
      const els = [...document.querySelectorAll('[class*=calendar], [class*=datepicker], [class*=date-picker], [class*=DatePicker], [class*=vdp]')];
      const vis = els.filter(e => { const r = e.getBoundingClientRect(); return r.width > 100 && r.height > 50; });
      return vis.map(e => ({ cls: String(e.className).slice(0,100), text: (e.innerText || '').slice(0, 1200) })).slice(0, 6);
    });
    console.log('DATEPICKER', JSON.stringify(dp, null, 1).slice(0, 4000));
    const dphtml = await page.evaluate(() => {
      const els = [...document.querySelectorAll('[class*=calendar], [class*=datepicker], [class*=date-picker], [class*=DatePicker], [class*=vdp]')];
      const vis = els.filter(e => { const r = e.getBoundingClientRect(); return r.width > 200 && r.height > 100; }).sort((a,b)=>b.innerHTML.length-a.innerHTML.length);
      return vis[0] ? vis[0].outerHTML.slice(0, 15000) : null;
    });
    fs.writeFileSync(path.join(ROOT, 'raw', 'datepicker.html'), dphtml || '');
  }
  await browser.close();
})();
