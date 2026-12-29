const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-international-flow.json'), { interesting: /api\.sharetrip\.net\/api\/v[12]\/(flight|airport)/i });
  const page = await ctx.newPage();
  const apiBodies = [];
  page.on('response', async (resp) => {
    const req = resp.request();
    if (!/api\.sharetrip\.net\/api\/v[12]\/flight/.test(req.url())) return;
    try { apiBodies.push({ method: req.method(), url: req.url(), status: resp.status(), postData: req.postData(), body: await resp.text() }); } catch (e) {}
  });

  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  await page.getByText('One Way', { exact: true }).first().click();
  await page.waitForTimeout(400);

  // destination: click the CXB label box, then type with keyboard
  const cxb = page.locator('#search-label-container').filter({ hasText: 'CXB' }).first();
  const bb0 = await cxb.boundingBox();
  await page.mouse.click(bb0.x + bb0.width / 2, bb0.y + bb0.height / 2);
  await page.waitForTimeout(1000);
  await page.keyboard.type('Dubai', { delay: 110 });
  await page.waitForTimeout(2200);
  const opts = await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => o.innerText.replace(/\n+/g, ' | ').slice(0, 120)));
  console.log('OPTIONS', JSON.stringify(opts.slice(0, 8), null, 1));
  await shot(page, 'raw-dest-autocomplete.png');
  const opt = page.locator('[role=option]').filter({ hasText: /^DXB/ }).first();
  console.log('opt count', await opt.count());
  await opt.click();
  await page.waitForTimeout(1200);

  // date
  const dec = page.getByText('December', { exact: true }).first();
  const bb = await dec.boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForSelector('.SingleDatePicker_picker', { timeout: 10000 });
  await page.waitForTimeout(600);
  await page.locator('.SingleDatePicker_picker button.NavArrow').last().click();
  await page.waitForTimeout(700);
  await page.locator('[role=button][aria-label="Wednesday, January 20, 2027"]').first().click();
  await page.waitForTimeout(1000);
  const filled = await page.evaluate(() => document.body.innerText.slice(0, 500).replace(/\n+/g, ' | '));
  console.log('FILLED', filled);
  await shot(page, '16-search-filled-international-desktop.png');

  const clicked = await page.evaluate(() => {
    const inp = document.querySelector('input[placeholder="Flying from Airport/City"]');
    let root = inp;
    for (let i = 0; i < 12 && root.parentElement; i++) root = root.parentElement;
    const btns = [...root.querySelectorAll('button.MuiButton-contained')].filter(b => !b.innerText.trim());
    if (btns.length) { btns[btns.length - 1].click(); return true; }
    return false;
  });
  console.log('clicked', clicked);
  await page.waitForTimeout(1500);
  await shot(page, '17-international-loading-desktop.png');
  await page.waitForURL(/flight-search/, { timeout: 30000 });
  console.log('URL', page.url());
  await page.waitForTimeout(11000);
  await shot(page, '18-results-international-desktop.png');
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-url-international.txt'), page.url());
  fs.writeFileSync(path.join(ROOT, 'raw', 'api-bodies-international.json'), JSON.stringify(apiBodies, null, 2));
  const dom = await page.evaluate(() => ({ text: document.body.innerText }));
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-international-dom.json'), JSON.stringify(dom, null, 2));
  console.log('BODY:', dom.text.slice(0, 3500));
  net.save();
  console.log('APIs:', apiBodies.map(x => `${x.method} ${x.status} ${x.url.slice(0, 180)}`).join('\n'));
  await browser.close();
})();
