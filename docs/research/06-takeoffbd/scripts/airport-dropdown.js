// Airport autocomplete structure probe.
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
  const from = page.locator('input[data-testid="$departure-airport-input-form-1"]');
  await from.click({ timeout: 5000 });
  await from.fill('');
  await from.type('Dhaka', { delay: 60 });
  await sleep(1500);
  await shoot(page, 'home-desktop-airport-dropdown.png');
  const info = await page.evaluate(() => {
    const inp = document.querySelector('input[data-testid="$departure-airport-input-form-1"]');
    let el = inp;
    for (let i = 0; i < 6 && el; i++) el = el.parentElement;
    const root = el || document.body;
    const opts = [...root.querySelectorAll('[data-testid], li, button, [role="option"], div')].filter((e) => (e.innerText || '').includes('Dhaka') && (e.innerText || '').length < 200 && e.children.length >= 1).slice(-12);
    return {
      rootCls: root.className.toString().slice(0, 120),
      opts: opts.map((e) => ({ tag: e.tagName, testid: e.getAttribute('data-testid'), role: e.getAttribute('role'), cls: (e.className || '').toString().slice(0, 120), text: e.innerText.replace(/\n/g, ' | ').slice(0, 140) })),
      bodyAround: document.body.innerText.slice(document.body.innerText.indexOf('From') + 4, document.body.innerText.indexOf('From') + 300),
    };
  });
  fs.writeFileSync(path.join(OUT, 'data', 'airport-dropdown.json'), JSON.stringify(info, null, 2));
  console.log(JSON.stringify(info, null, 2).slice(0, 5000));
  await browser.close();
})();
