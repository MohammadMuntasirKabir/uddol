// Debug: datepicker DOM + From/To suggestion DOM.
const fs = require('fs');
const path = require('path');
const { launch, logNet, shot, raw } = require('./pw_common');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const page = await ctx.newPage();
  await page.goto('https://firsttrip.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  await page.locator('button[data-testid="departure-date-input-form-1"]').first().click();
  await page.waitForTimeout(1500);
  const cal = await page.evaluate(() => {
    const cands = [...document.querySelectorAll('div, section')].filter((e) => /calendar|datepicker|date-picker|rdp|month|year/i.test((e.className || '').toString()) && e.getBoundingClientRect().height > 150);
    return cands.slice(0, 5).map((e) => ({ cls: (e.className || '').toString().slice(0, 200), html: e.outerHTML.slice(0, 4000) }));
  });
  fs.writeFileSync(path.join(raw, 'datepicker-dom.json'), JSON.stringify(cal, null, 1));
  console.log('cal candidates', cal.length, cal.map((c) => c.cls));
  await shot(page, 'x-datepicker-open.png');
  // buttons inside calendar
  const btns = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /calendar|datepicker|nav|month/i.test((b.className || '').toString())).map((b) => ({ cls: (b.className || '').toString().slice(0, 120), label: b.getAttribute('aria-label'), text: b.innerText.slice(0, 30) })).slice(0, 30));
  console.log(JSON.stringify(btns, null, 1));
  console.log('body tail:', (await page.evaluate(() => document.body.innerText)).slice(0, 600));
  await browser.close();
})();
