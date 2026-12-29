// Inspect fare modal buttons; click its primary CTA; see where logged-out users are sent.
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
  await page.waitForTimeout(4500);

  const modal = await page.evaluate(() => {
    const m = [...document.querySelectorAll('div')].find((d) => /More fare options/i.test(d.innerText) && d.getBoundingClientRect().height > 200);
    if (!m) return null;
    return {
      text: m.innerText,
      buttons: [...m.querySelectorAll('button')].map((b) => ({ t: b.innerText.trim().slice(0, 60), cls: (b.className || '').toString().slice(0, 90), dt: b.getAttribute('data-testid') })),
      testids: [...new Set([...m.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))],
    };
  });
  fs.writeFileSync(path.join(raw, 'fare-modal-structure.json'), JSON.stringify(modal, null, 1));
  console.log('MODAL BUTTONS:', JSON.stringify(modal && modal.buttons));
  console.log('MODAL TESTIDS:', modal && modal.testids);
  console.log('MODAL TEXT tail:', modal && modal.text.slice(-500));

  // click the primary CTA (not "Selected", not close) — pick button whose text is not fare family
  const btns = await page.locator('div:has-text("More fare options") >> button').all();
  // Fallback: click "Continue"/"Proceed"/"Book" if exists
  const cta = page.locator('button:has-text("Continue"), button:has-text("Proceed"), button:has-text("Book"), button:has-text("Next")').filter({ visible: true }).first();
  console.log('cta count', await cta.count());
  if (await cta.count()) {
    await cta.click().catch((e) => console.log('cta err', e.message));
    await page.waitForTimeout(8000);
    console.log('URL after CTA:', page.url());
    await shot(page, '09-gate-after-select-1440.png');
    console.log('body head:', (await page.evaluate(() => document.body.innerText)).slice(0, 800));
  }
  fs.writeFileSync(path.join(raw, 'net-gate.json'), JSON.stringify(net, null, 1));
  fs.writeFileSync(path.join(raw, 'nav-gate.json'), JSON.stringify(nav, null, 1));
  await browser.close();
})();
