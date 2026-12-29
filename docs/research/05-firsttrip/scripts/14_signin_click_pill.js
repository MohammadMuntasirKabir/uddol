// Click the Email Address pill (div) on /signin and see if the input appears.
const fs = require('fs');
const path = require('path');
const { launch, shot, raw } = require('./pw_common');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
  const page = await ctx.newPage();
  await page.goto('https://firsttrip.com/signin', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  const tag = await page.evaluate(() => {
    const el = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === 'Email Address');
    if (!el) return null;
    const p = el.closest('button, div, a');
    return { tag: p ? p.tagName : el.tagName, cls: (p ? p.className : el.className).toString().slice(0, 150) };
  });
  console.log('pill tag:', JSON.stringify(tag));
  await page.getByText('Email Address', { exact: true }).first().click().catch((e) => console.log('click err', e.message));
  await page.waitForTimeout(2500);
  await shot(page, '14-signin-email-tab-1440.png');
  const after = await page.evaluate(() => ({
    inputs: [...document.querySelectorAll('input')].map((e) => ({ type: e.type, name: e.name || e.id, placeholder: e.placeholder, maxLength: e.maxLength })),
    buttons: [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.innerText.trim().slice(0, 40)),
    txt: document.body.innerText.slice(0, 700),
  }));
  console.log('AFTER:', JSON.stringify(after, null, 1));
  fs.writeFileSync(path.join(raw, 'signin-interaction.json'), JSON.stringify(after, null, 1));
  await browser.close();
})();
