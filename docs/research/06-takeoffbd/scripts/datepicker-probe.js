// Open datepicker, dump structure; also capture airport dropdown list structure.
const fs = require('fs');
const path = require('path');
const { launch, newContext, sleep, shoot, OUT } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  await page.goto('https://takeoffbd.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await sleep(2000);
  const out = {};
  // One way
  await page.locator('[data-testid="One Way-input"]').click({ timeout: 5000 });
  await sleep(800);
  // open datepicker
  await page.locator("[data-testid=\"departure-date-input-form-1\"]").last().click({ timeout: 5000 });
  await sleep(1200);
  await shoot(page, 'home-desktop-datepicker.png');
  out.datepicker = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('div')].filter((d) => { const c = getComputedStyle(d); const r = d.getBoundingClientRect(); return c.position === 'absolute' && r.width > 240 && r.height > 150 && (d.innerText || '').includes('2026') || (d.innerText || '').includes('2027'); });
    const el = vis.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length)[0];
    return el ? { cls: el.className.toString().slice(0, 200), text: el.innerText.slice(0, 600), html: el.outerHTML.replace(/\s(?:srcSet|srcset|sizes)="[^"]*"/g, '').replace(/<img[^>]*>/g, '<img/>').slice(0, 6000), buttons: [...el.querySelectorAll('button')].map((b) => ({ t: (b.innerText || '').trim().slice(0, 20), testid: b.getAttribute('data-testid'), aria: b.getAttribute('aria-label') })) } : null;
  });
  // airport dropdown
  await page.keyboard.press('Escape');
  await sleep(400);
  const from = page.locator('[data-testid="$departure-airport-input-form-1"]');
  await from.click({ timeout: 5000 });
  await from.fill('');
  await from.type('Cox', { delay: 80 });
  await sleep(1600);
  await shoot(page, 'home-desktop-airport-dropdown.png');
  out.airport = await page.evaluate(() => {
    const items = [...document.querySelectorAll('[data-testid*="airport-option"], li, [role="option"]')].filter((e) => (e.innerText || '').includes('Cox')).slice(0, 8).map((e) => ({ tag: e.tagName, testid: e.getAttribute('data-testid'), cls: (e.className || '').toString().slice(0, 100), text: e.innerText.replace(/\n/g, ' | ').slice(0, 120) }));
    return { items };
  });
  fs.writeFileSync(path.join(OUT, 'data', 'datepicker-airport.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ datepicker: out.datepicker ? { text: out.datepicker.text, buttons: out.datepicker.buttons, cls: out.datepicker.cls } : null, airport: out.airport }, null, 2).slice(0, 5000));
  await browser.close();
})();
