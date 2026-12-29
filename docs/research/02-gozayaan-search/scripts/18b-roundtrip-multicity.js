const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');

async function pickDate(page, monthText, dayStr) {
  return page.evaluate(({ monthText, dayStr }) => {
    const cals = [...document.querySelectorAll('.datepicker .calendar')];
    for (const cal of cals) {
      const head = cal.querySelector('.header');
      if (!head || !head.innerText.includes(monthText)) continue;
      for (const el of cal.querySelectorAll('.month .day')) {
        const t = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
        if (t === dayStr && !el.classList.contains('disabled')) { el.click(); return true; }
      }
    }
    return false;
  }, { monthText, dayStr });
}

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'roundtrip2');
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  let cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(400);

  await page.locator('input[value="Round Way"]').check({ force: true }).catch(async()=>{await page.locator('#searchbar label', { hasText: 'Round Way' }).first().click();});
  await sleep(1000);
  await page.locator('#searchbar .box.date.depart').click();
  await sleep(900);
  console.log('DEP PICK', await pickDate(page, 'January, 2027', '20'));
  await sleep(1200);
  const calOpen = await page.evaluate(() => document.querySelectorAll('.datepicker').length);
  console.log('datepicker after dep', calOpen);
  if (!calOpen) { await page.locator('#searchbar .box.date.depart').click(); await sleep(800); }
  await page.locator('#searchbar .box.date.return').click();
  await sleep(900);
  const title = await page.evaluate(() => (document.querySelector('.datepicker .title') || {}).innerText);
  console.log('PICKER TITLE', title);
  console.log('RET PICK', await pickDate(page, 'January, 2027', '25'));
  await sleep(1000);
  await page.keyboard.press('Escape').catch(() => {});
  await sleep(500);
  // click neutral area if picker still open
  await page.mouse.click(20, 500);
  await sleep(600);
  await shot(page, '33-home-roundtrip-filled.png');
  const widget = await page.evaluate(() => (document.querySelector('#searchbar') || document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 700));
  console.log('WIDGET FILLED:\n', widget);

  await page.evaluate(() => document.querySelector('button.search-btn').click());
  await sleep(600);
  await shot(page, '34-results-roundtrip-loading.png');
  for (let i = 0; i < 30; i++) { await sleep(1000); if (/Starting from|View Fares|Select Flight/.test(await page.evaluate(() => document.body.innerText))) break; }
  await sleep(5000);
  console.log('ROUNDTRIP URL', page.url());
  const cb2 = page.locator('button:has-text("I Understand")').first();
  if (await cb2.count()) await cb2.click().catch(() => {});
  await sleep(500);
  await shot(page, '35-results-roundtrip-desktop.png');
  const rt = await page.evaluate(() => ({ url: location.href, title: document.title, bodyHead: document.body.innerText.slice(0, 1800) }));
  console.log('ROUNDTRIP BODY:\n', rt.bodyHead.slice(0, 1200));
  fs.writeFileSync(path.join(ROOT, 'raw', 'roundtrip-results.json'), JSON.stringify(rt, null, 2));
  const calls = fs.readFileSync(path.join(ROOT, 'raw', 'network-roundtrip2.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(e => e.url && /\/flight\/v4\.0\/search\/$/.test(e.url));
  for (const c of calls) console.log('RT SEARCH POST', (c.postData || '').slice(0, 700));

  // Multi-city
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(400);
  await page.locator('input[value="Multi City"]').check({ force: true }).catch(async()=>{await page.locator('#searchbar label', { hasText: 'Multi City' }).first().click();});
  await sleep(1200);
  await shot(page, '36-home-multicity.png');
  const mc1 = await page.evaluate(() => ({ text: (document.querySelector('#searchbar') || document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 1000), boxes: [...document.querySelectorAll('#searchbar .box')].map(b => b.className + ' :: ' + (b.innerText || '').replace(/\s+/g, ' ').slice(0, 60)), buttons: [...document.querySelectorAll('#searchbar button, #searchbar [role=button]')].filter(b => b.getBoundingClientRect().width > 0).map(b => (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean) }));
  console.log('MULTICITY', JSON.stringify(mc1, null, 1).slice(0, 2200));
  const addBtn = page.locator('#searchbar button, #searchbar [role=button], #searchbar a').filter({ hasText: /Add/i }).first();
  console.log('ADD BTN count', await addBtn.count(), await addBtn.innerText().catch(() => ''));
  if (await addBtn.count()) {
    await addBtn.click().catch(() => {});
    await sleep(1200);
    await page.keyboard.press('Escape').catch(() => {});
    await sleep(400);
    await shot(page, '37-home-multicity-added.png');
    const mc2 = await page.evaluate(() => ({ text: (document.querySelector('#searchbar') || document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 1300), nFrom: document.querySelectorAll('#searchbar .box.location.from').length, nDate: document.querySelectorAll('#searchbar .box.date').length }));
    console.log('MULTICITY ADDED', JSON.stringify(mc2, null, 1).slice(0, 2000));
  }
  await browser.close();
})();
