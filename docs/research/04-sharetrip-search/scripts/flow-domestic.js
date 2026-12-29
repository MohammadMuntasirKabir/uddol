const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

function center(box) { return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; }

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-domestic-flow.json'), { interesting: /api\.sharetrip\.net\/api\/v[12]\/flight|flight-search/i });
  const page = await ctx.newPage();

  // collect full bodies of flight APIs
  const apiBodies = [];
  page.on('response', async (resp) => {
    const req = resp.request();
    if (!/api\.sharetrip\.net\/api\/v[12]\/flight/.test(req.url())) return;
    try {
      const body = await resp.text();
      apiBodies.push({ method: req.method(), url: req.url(), status: resp.status(), postData: req.postData(), body });
    } catch (e) { /* ignore */ }
  });

  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  await page.getByText('One Way', { exact: true }).first().click();
  await page.waitForTimeout(500);

  // open departure date picker via the date field
  const dec = page.getByText('December', { exact: true }).first();
  const bb = await dec.boundingBox();
  console.log('December box', bb);
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForSelector('.SingleDatePicker_picker', { timeout: 10000 });
  await page.waitForTimeout(800);
  await shot(page, '05-datepicker-desktop.png');

  // go to next month
  const fwd = page.locator('.SingleDatePicker_picker button.NavArrow').last();
  console.log('fwd count', await fwd.count());
  await fwd.click();
  await page.waitForTimeout(900);
  const monthLabel = await page.locator('.SingleDatePicker_picker').innerText().catch(() => '?');
  console.log('picker now starts', monthLabel.slice(0, 40).replace(/\n/g, ' '));

  const day = page.locator('[role=button][aria-label="Wednesday, January 20, 2027"]').first();
  console.log('day count', await day.count());
  await day.click();
  await page.waitForTimeout(1200);
  const afterPick = await page.evaluate(() => document.body.innerText.slice(0, 500));
  console.log('BODY AFTER PICK:', afterPick.replace(/\n+/g, ' | '));
  await shot(page, '06-search-filled-desktop.png');

  // Search button: contained primary button with no text inside the search form
  const clicked = await page.evaluate(() => {
    const inp = document.querySelector('input[placeholder="Flying from Airport/City"]');
    let root = inp;
    for (let i = 0; i < 12 && root.parentElement; i++) root = root.parentElement;
    const btns = [...root.querySelectorAll('button.MuiButton-contained')].filter(b => !b.innerText.trim());
    if (btns.length) { btns[btns.length - 1].click(); return true; }
    return false;
  });
  console.log('search clicked', clicked);
  await page.waitForTimeout(1200);
  await shot(page, '07-results-loading-desktop.png');
  await page.waitForURL(/flight-search/, { timeout: 30000 });
  console.log('URL', page.url());
  await page.waitForTimeout(9000);
  await shot(page, '08-results-domestic-desktop.png');

  fs.writeFileSync(path.join(ROOT, 'raw', 'results-url-domestic.txt'), page.url());
  fs.writeFileSync(path.join(ROOT, 'raw', 'api-bodies-domestic.json'), JSON.stringify(apiBodies, null, 2));

  // DOM snapshot
  const dom = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const buttons = [...document.querySelectorAll('button,[role=tab],[role=button]')].filter(vis).map(b => ({
      text: (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 80),
      aria: b.getAttribute('aria-label'), role: b.getAttribute('role'), pressed: b.getAttribute('aria-pressed'), selected: b.getAttribute('aria-selected'),
      rect: (() => { const r = b.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(),
      cls: (b.className || '').toString().slice(0, 100),
    }));
    return {
      text: document.body.innerText,
      buttons,
      html: document.documentElement.outerHTML.length,
      cards: document.querySelectorAll('[class*=FlightCard], [class*=flight-card], [data-testid*=flight]').length,
    };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-domestic-dom.json'), JSON.stringify(dom, null, 2));
  console.log('BODY TEXT (first 3000):\n', dom.text.slice(0, 3000));
  console.log('\nBUTTONS:', dom.buttons.length);
  for (const b of dom.buttons.slice(0, 80)) console.log(JSON.stringify(b));
  console.log('API calls:', apiBodies.map(x => `${x.method} ${x.status} ${x.url.slice(0, 160)}`).join('\n'));
  net.save();
  await browser.close();
})();
