const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');

async function pickDate(page, monthText, dayStr) {
  const ok = await page.evaluate(({ monthText, dayStr }) => {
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
  return ok;
}

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'roundtrip');

  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  let cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(400);

  // Round Way
  await page.locator('input[value="Round Way"]').check({ force: true }).catch(async () => { await page.locator('label', { hasText: 'Round Way' }).first().click(); });
  await sleep(1200);
  await shot(page, '31-home-roundtrip.png');
  const roundState = await page.evaluate(() => ({
    widgetText: (document.querySelector('#searchbar') || document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 900),
    boxes: [...document.querySelectorAll('#searchbar .box')].map(b => ({ cls: b.className, t: (b.innerText || '').replace(/\s+/g, ' ').slice(0, 80) })),
  }));
  console.log('ROUND STATE', JSON.stringify(roundState, null, 1).slice(0, 2600));

  // departure date 20 Jan 2027
  await page.locator('#searchbar .box.date.depart').first().click();
  await sleep(900);
  console.log('DEP PICK', await pickDate(page, 'January, 2027', '20'));
  await sleep(900);
  // return date 25 Jan 2027
  const retBox = page.locator('#searchbar .box.date').filter({ hasText: /RETURN|Return|return/ }).first();
  console.log('RET BOX count', await retBox.count(), await retBox.getAttribute('class').catch(() => ''));
  if (await retBox.count()) {
    await retBox.click();
    await sleep(1000);
    await shot(page, '32-home-roundtrip-dates.png');
    // figure out open calendars
    const calInfo = await page.evaluate(() => [...document.querySelectorAll('.datepicker .calendar')].map(c => ({ head: (c.querySelector('.header') || {}).innerText, has25: [...c.querySelectorAll('.day')].some(d => [...d.childNodes].some(n => n.nodeType === 3 && n.textContent.trim() === '25')), cls: c.className })));
    console.log('RET CAL', JSON.stringify(calInfo));
    // try pick in whichever month contains day 25 (prefer Jan 2027)
    let picked = await pickDate(page, 'January, 2027', '25');
    if (!picked) picked = await pickDate(page, 'February, 2027', '25');
    console.log('RET PICK', picked);
    await sleep(1000);
  }
  await shot(page, '33-home-roundtrip-filled.png');
  const before = page.url();
  await page.locator('button.search-btn').first().click();
  await sleep(500);
  await shot(page, '34-results-roundtrip-loading.png');
  for (let i = 0; i < 25; i++) { await sleep(1000); if (/Starting from|View Fares|Select Flight/.test(await page.evaluate(() => document.body.innerText))) break; }
  await sleep(5000);
  console.log('ROUNDTRIP URL', page.url());
  await shot(page, '35-results-roundtrip-desktop.png');
  const rt = await page.evaluate(() => ({ url: location.href, title: document.title, bodyHead: document.body.innerText.slice(0, 1600) }));
  console.log('ROUNDTRIP BODY:\n', rt.bodyHead.slice(0, 1100));
  fs.writeFileSync(path.join(ROOT, 'raw', 'roundtrip-results.json'), JSON.stringify(rt, null, 2));

  // Back to home for Multi City
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(400);
  await page.locator('input[value="Multi City"]').check({ force: true }).catch(async () => { await page.locator('label', { hasText: 'Multi City' }).first().click(); });
  await sleep(1200);
  await shot(page, '36-home-multicity.png');
  const mc1 = await page.evaluate(() => ({ text: (document.querySelector('#searchbar') || document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 1200), buttons: [...document.querySelectorAll('#searchbar button, #searchbar [role=button]')].filter(b => b.getBoundingClientRect().width > 0).map(b => (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean) }));
  console.log('MULTICITY INITIAL', JSON.stringify(mc1, null, 1).slice(0, 2400));
  // Add another flight if possible
  const addBtn = page.locator('#searchbar button, #searchbar [role=button], #searchbar a').filter({ hasText: /Add/i }).first();
  console.log('ADD BTN count', await addBtn.count(), await addBtn.innerText().catch(() => ''));
  if (await addBtn.count()) {
    await addBtn.click().catch(() => {});
    await sleep(1200);
    await shot(page, '37-home-multicity-added.png');
    const mc2 = await page.evaluate(() => ({ text: (document.querySelector('#searchbar') || document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 1400), nLegs: document.querySelectorAll('#searchbar .box.date, #searchbar .box.location.from').length }));
    console.log('MULTICITY AFTER ADD', JSON.stringify(mc2, null, 1).slice(0, 2200));
  }
  const rtCalls = fs.readFileSync(path.join(ROOT, 'raw', 'network-roundtrip.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(e => e.url && /v4.0\/search\/\s*$/.test(e.url));
  for (const c of rtCalls) console.log('RT SEARCH POST', (c.postData || '').slice(0, 600));
  await browser.close();
})();
