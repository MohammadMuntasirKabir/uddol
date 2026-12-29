// Fare modal -> pick fare -> Select -> logged-out gate. No submission of passenger data.
const fs = require('fs');
const path = require('path');
const { launch, logNet, shot, raw } = require('./pw_common');

const RESULTS = 'https://firsttrip.com/flights?type=1&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=2027-01-24&adults=1&travel_class=1&fare_type=1';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const page = await ctx.newPage();
  const net = [];
  logNet(page, net);
  const nav = [];
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) nav.push(f.url()); });

  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 70000 });
  await page.waitForTimeout(15000);

  await page.locator('button:has-text("View Prices")').first().click();
  await page.waitForTimeout(4000);
  await shot(page, '08-results-fare-modal-1440.png');

  const modalText = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll('div')].filter((d) => /More fare options|Economy Lite|Subtotal/i.test(d.innerText) && d.getBoundingClientRect().height > 200);
    const last = nodes.sort((a, b) => a.innerText.length - b.innerText.length)[0];
    return last ? last.innerText : '';
  });
  fs.writeFileSync(path.join(raw, 'fare-modal-text.txt'), modalText);

  // click "Select" inside modal on the middle fare (Economy Saver)
  const modalSelects = page.locator('button:has-text("Select"):visible');
  console.log('visible selects:', await modalSelects.count());
  // list their texts/ancestors
  const selInfo = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /select/i.test(b.innerText) && b.offsetParent).map((b) => ({ t: b.innerText.trim().slice(0, 30), cls: (b.className || '').slice(0, 80) })));
  console.log('visible select buttons:', JSON.stringify(selInfo));

  // try the last visible select (inside modal)
  if (await modalSelects.count()) {
    const n = await modalSelects.count();
    await modalSelects.nth(n - 1).click().catch((e) => console.log('modal select err', e.message));
    await page.waitForTimeout(7000);
    console.log('URL after modal select:', page.url(), 'nav:', nav);
    await shot(page, '09-gate-after-select-1440.png');
    const t = await page.evaluate(() => document.body.innerText);
    fs.writeFileSync(path.join(raw, 'gate-after-select.txt'), t);
    const dlg = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"], [class*="modal"], [class*="Modal"]')].filter((n) => n.offsetParent && n.getBoundingClientRect().height > 40).map((n) => ({ cls: (n.className || '').toString().slice(0, 80), text: n.innerText.slice(0, 600) })));
    fs.writeFileSync(path.join(raw, 'select-dialogs.json'), JSON.stringify(dlg, null, 1));
    console.log('dialogs:', JSON.stringify(dlg).slice(0, 800));
    console.log('text after:', t.slice(0, 400));
  }
  fs.writeFileSync(path.join(raw, 'net-gate.json'), JSON.stringify(net, null, 1));
  fs.writeFileSync(path.join(raw, 'nav-gate.json'), JSON.stringify(nav, null, 1));
  await browser.close();
})();
