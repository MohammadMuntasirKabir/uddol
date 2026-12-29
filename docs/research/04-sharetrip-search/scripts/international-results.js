const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

(async () => {
  const url = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-international.txt'), 'utf8').trim();
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-international-results.json'), { interesting: /api\.sharetrip\.net\/api\/v[12]\/(flight|airport)/i });
  const page = await ctx.newPage();
  const apiBodies = [];
  page.on('response', async (resp) => {
    const req = resp.request();
    if (!/api\.sharetrip\.net\/api\/v[12]\/flight/.test(req.url())) return;
    try { apiBodies.push({ method: req.method(), url: req.url(), status: resp.status(), postData: req.postData(), body: await resp.text() }); } catch (e) {}
  });

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3500);
  await shot(page, '18-results-international-loading-desktop.png');

  let loaded = false;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(4000);
    const state = await page.evaluate(() => {
      const t = document.body.innerText;
      const m = t.match(/(\d+)\s+Available Flights/);
      const flights = [...document.querySelectorAll('a')].filter(a => a.innerText.trim() === 'Select').length;
      return { count: m ? m[1] : null, flightLinks: flights, len: t.length, head: t.slice(0, 160).replace(/\n+/g, ' | ') };
    });
    console.log('POLL', (i + 1) * 4, 's', JSON.stringify(state).slice(0, 260));
    if (state.count || state.flightLinks > 0) { loaded = true; break; }
  }
  await page.waitForTimeout(3000);
  await shot(page, '19-results-international-desktop.png');
  console.log('LOADED', loaded, 'URL', page.url());

  const dom = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    return {
      text: document.body.innerText,
      checkboxes: [...document.querySelectorAll('input[type=checkbox]')].map(i => ({ value: i.value, checked: i.checked, label: (i.closest('label')?.innerText || i.parentElement?.parentElement?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 80) })),
      radios: [...document.querySelectorAll('input[type=radio]')].map(i => ({ value: i.value, checked: i.checked, label: (i.closest('label')?.innerText || '').trim().slice(0, 80) })),
      tabs: [...document.querySelectorAll('[role=tab]')].filter(vis).map(b => ({ text: b.innerText.trim().replace(/\s+/g, ' ').slice(0, 80), selected: b.getAttribute('aria-selected') })),
      buttons: [...document.querySelectorAll('button')].filter(vis).map(b => ({ text: b.innerText.trim().replace(/\s+/g, ' ').slice(0, 80), cls: (b.className || '').toString().slice(0, 90) })).slice(0, 70),
      accordions: [...document.querySelectorAll('.MuiAccordionSummary-root')].filter(vis).map(b => b.innerText.trim().replace(/\s+/g, ' ').slice(0, 90)),
    };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-international-dom.json'), JSON.stringify(dom, null, 2));
  fs.writeFileSync(path.join(ROOT, 'raw', 'api-bodies-international-results.json'), JSON.stringify(apiBodies, null, 2));
  console.log('TEXT:\n', dom.text.slice(0, 4500));
  console.log('CHECKBOXES', JSON.stringify(dom.checkboxes, null, 1));
  console.log('RADIOS', JSON.stringify(dom.radios, null, 1));
  console.log('TABS', JSON.stringify(dom.tabs, null, 1));
  console.log('ACCORDIONS', JSON.stringify(dom.accordions, null, 1));
  net.save();
  await browser.close();
})();
