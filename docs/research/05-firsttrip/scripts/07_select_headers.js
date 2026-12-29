// 1) capture headers sent to b2c-api (/Search) to understand auth + 401; 2) click Select and inspect dialog/URL.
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
  const searchAttempts = [];
  page.on('response', async (res) => {
    const u = res.url();
    if (/b2c-api\.firsttrip\.com\/flight\/api\/v1\/Search/.test(u)) {
      const req = res.request();
      let hdrs = {};
      try { hdrs = await req.allHeaders(); } catch (e) {}
      const redacted = {};
      for (const [k, v] of Object.entries(hdrs)) {
        if (/authorization|cookie|token|key|secret/i.test(k)) redacted[k] = '<redacted len=' + v.length + '>';
        else redacted[k] = v.slice(0, 160);
      }
      let bodyLen = 0, head = '';
      try { const t = await res.text(); bodyLen = t.length; head = t.slice(0, 300); } catch (e) {}
      searchAttempts.push({ status: res.status(), reqHeaders: redacted, reqBody: (req.postData() || '').slice(0, 400), bodyLen, head });
    }
  });

  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 70000 });
  await page.waitForTimeout(15000);

  // Click Select on first card
  const sel = page.locator('[data-testid="flight_card_0"] button:has-text("Select")').first();
  console.log('sel count', await sel.count());
  await sel.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(800);
  const pagesBefore = ctx.pages().length;
  await sel.click({ timeout: 8000 }).catch((e) => console.log('click err', e.message));
  await page.waitForTimeout(6000);
  console.log('url after select:', page.url(), 'pages:', ctx.pages().length, pagesBefore);
  await shot(page, '09-gate-after-select-1440.png');
  const dlg = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll('[role="dialog"], [class*="modal"], [class*="Modal"], [class*="drawer"], [class*="Drawer"]')];
    return nodes.map((n) => ({ cls: (n.className || '').toString().slice(0, 100), text: n.innerText.slice(0, 800), h: Math.round(n.getBoundingClientRect().height) })).filter((x) => x.h > 50);
  });
  fs.writeFileSync(path.join(raw, 'select-dialogs.json'), JSON.stringify(dlg, null, 1));
  console.log('dialogs:', JSON.stringify(dlg).slice(0, 1500));
  console.log('body head after select:', (await page.evaluate(() => document.body.innerText)).slice(0, 300));
  fs.writeFileSync(path.join(raw, 'search-attempts.json'), JSON.stringify(searchAttempts, null, 1));
  console.log('search attempts:', searchAttempts.map((a) => a.status + ' len=' + a.bodyLen + ' ' + a.head.slice(0, 120)));
  await browser.close();
})();
