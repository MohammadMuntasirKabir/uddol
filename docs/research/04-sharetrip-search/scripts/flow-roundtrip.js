const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-roundtrip.json'), { interesting: /api\.sharetrip\.net\/api\/v[12]\/(flight|airport)|flight-booking/i });
  const page = await ctx.newPage();
  const apiBodies = [];
  page.on('response', async (resp) => {
    const req = resp.request();
    if (!/api\.sharetrip\.net\/api\/v[12]\/flight/.test(req.url())) return;
    try { apiBodies.push({ method: req.method(), url: req.url(), status: resp.status(), postData: req.postData(), body: (await resp.text()).slice(0, 1500) }); } catch (e) {}
  });

  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  await page.getByText('Round Trip', { exact: true }).first().click();
  await page.waitForTimeout(1000);

  const dateTexts = await page.evaluate(() => [...document.querySelectorAll('#search-label-container p, #search-label-container span')].map(e => e.innerText.trim()).filter(Boolean));
  console.log('DATE LABELS', JSON.stringify(dateTexts));

  const dec = page.getByText('December', { exact: true }).first();
  let bb = await dec.boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForSelector('.SingleDatePicker_picker, .DateRangePicker_picker', { timeout: 10000 });
  await page.waitForTimeout(900);
  console.log('PICKER1', (await page.locator('.SingleDatePicker_picker, .DateRangePicker_picker').first().innerText()).replace(/\n+/g, ' ').slice(0, 80));

  const labels0 = await page.locator('.SingleDatePicker_picker, .DateRangePicker_picker').first().locator('[role=button][aria-label]').evaluateAll(els => els.filter(e => /January 2[05], 2027/.test(e.getAttribute('aria-label'))).map(e => e.getAttribute('aria-label')));
  console.log('DAY LABELS', JSON.stringify(labels0.slice(0, 10)));
  const day1 = page.locator('[role=button][aria-label*="January 20, 2027"]').first();
  console.log('day1 count', await day1.count());
  await day1.click();
  await page.waitForTimeout(1400);
  const pickerAfter = await page.locator('.DateRangePicker_picker').count();
  const pickerTextAfter = pickerAfter ? (await page.locator('.DateRangePicker_picker').first().innerText().catch(() => '')).replace(/\n+/g, ' ').slice(0, 100) : 'closed';
  console.log('AFTER DAY1 picker:', pickerTextAfter);
  await shot(page, '22-roundtrip-after-depart-desktop.png');

  // if picker still open choose return day 25 from whichever month is visible; else reopen return field
  let d25 = page.locator('[role=button][aria-label*="January 25, 2027"]').first();
  if (pickerAfter && await d25.count()) {
    await d25.click(); await page.waitForTimeout(1200); console.log('picked 25 from open picker');
  } else {
    const jan = page.getByText('January', { exact: true }).first();
    const jb = await jan.boundingBox();
    await page.mouse.click(jb.x + jb.width / 2, jb.y + jb.height / 2);
    await page.waitForTimeout(1200);
    console.log('PICKER FOR RETURN', (await page.locator('.DateRangePicker_picker, .SingleDatePicker_picker').first().innerText().catch(() => 'none')).replace(/\n+/g, ' ').slice(0, 90));
    d25 = page.locator('[role=button][aria-label*="January 25, 2027"]').first();
    for (let k = 0; k < 3 && !(await d25.count()); k++) {
      await page.locator('.DateRangePicker_picker button.NavArrow, .SingleDatePicker_picker button.NavArrow').last().click();
      await page.waitForTimeout(700);
      d25 = page.locator('[role=button][aria-label*="January 25, 2027"]').first();
    }
    console.log('d25 count', await d25.count());
    if (await d25.count()) await d25.click();
    await page.waitForTimeout(1200);
  }
  labels = await page.evaluate(() => [...document.querySelectorAll('#search-label-container p, #search-label-container span')].map(e => e.innerText.trim()).filter(Boolean));
  console.log('FINAL LABELS', JSON.stringify(labels));
  await shot(page, '23-roundtrip-filled-desktop.png');

  const clicked = await page.evaluate(() => {
    const inp = document.querySelector('input[placeholder="Flying from Airport/City"]');
    let root = inp;
    for (let i = 0; i < 12 && root.parentElement; i++) root = root.parentElement;
    const btns = [...root.querySelectorAll('button.MuiButton-contained')].filter(b => !b.innerText.trim());
    if (btns.length) { btns[btns.length - 1].click(); return true; }
    return false;
  });
  console.log('search clicked', clicked);
  await page.waitForURL(/flight-search/, { timeout: 30000 });
  console.log('URL', page.url());
  await page.waitForTimeout(9000);
  await shot(page, '24-roundtrip-results-desktop.png');
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-url-roundtrip.txt'), page.url());
  const dom = await page.evaluate(() => ({ text: document.body.innerText.slice(0, 3500) }));
  console.log('TEXT:', dom.text.replace(/\n+/g, ' | ').slice(0, 2200));
  // click first Select
  const link = page.locator('a').filter({ hasText: /^Select$/ }).first();
  console.log('select href', await link.getAttribute('href').catch(() => null));
  if (await link.count()) {
    await link.click();
    await page.waitForTimeout(8000);
    console.log('URL AFTER SELECT', page.url());
    await shot(page, '25-roundtrip-after-select-desktop.png');
    const t2 = await page.evaluate(() => document.body.innerText.slice(0, 2500));
    console.log('TEXT AFTER SELECT:', t2.replace(/\n+/g, ' | ').slice(0, 1800));
  }
  fs.writeFileSync(path.join(ROOT, 'raw', 'api-bodies-roundtrip.json'), JSON.stringify(apiBodies, null, 2));
  net.save();
  await browser.close();
})();
