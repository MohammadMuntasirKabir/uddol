// /signin tab interaction: reveal the email form (no submission), capture field labels/buttons + password/OTP toggles.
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
  const before = await page.evaluate(() => ({ text: document.body.innerText.slice(0, 500), inputs: document.querySelectorAll('input').length }));

  // click the Email Address tab / pill
  const emailTab = page.locator('button:has-text("Email Address"), [role="tab"]:has-text("Email")').first();
  console.log('emailTab count', await emailTab.count());
  if (await emailTab.count()) { await emailTab.click().catch((e) => console.log('click err', e.message)); await page.waitForTimeout(2500); }
  await shot(page, '14-signin-email-tab-1440.png');
  const after = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('input')].map((e) => ({ type: e.type, name: e.name, placeholder: e.placeholder, maxLength: e.maxLength, inputMode: e.inputMode, autocomplete: e.autocomplete }));
    const buttons = [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.innerText.trim().slice(0, 40)).filter(Boolean);
    return { text: document.body.innerText.slice(0, 600), inputs, buttons };
  });
  console.log('BEFORE', JSON.stringify(before));
  console.log('AFTER', JSON.stringify(after, null, 1));

  // Try clicking Mobile Number tab too
  const mob = page.locator('button:has-text("Mobile Number")').first();
  if (await mob.count()) { await mob.click().catch(() => {}); await page.waitForTimeout(1500); await shot(page, '14b-signin-mobile-tab-1440.png'); console.log('MOBILE TAB text:', (await page.evaluate(() => document.body.innerText)).slice(0, 400)); }
  fs.writeFileSync(path.join(raw, 'signin-interaction.json'), JSON.stringify({ before, after }, null, 1));
  await browser.close();
})();
