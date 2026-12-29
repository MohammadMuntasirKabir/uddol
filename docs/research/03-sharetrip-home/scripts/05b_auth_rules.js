// ShareTrip signup: password rules + field validation + country selector (no submit; POSTs aborted).
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.route('**/*', route => { const r = route.request(); return (r.method() !== 'GET' && r.method() !== 'OPTIONS') ? route.abort() : route.continue(); });
  await page.goto('https://sharetrip.net/signup', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4500);
  const out = { pw: [] };
  const pw = page.locator('input[type=password]').first();
  const hintOf = async (sel) => page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const box = el.closest('.MuiFormControl-root') || el.closest('div');
    return (box.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 200);
  }, sel);
  for (const v of ['abc', 'Abcd123', 'Abcd1234', 'abcd1234', 'ABCD1234', 'Abcd 1234', 'Abcd1234!', 'Abcdefghijklmnop1']) {
    await pw.fill(v);
    await sleep(450);
    out.pw.push({ v, hint: await hintOf('input[type=password]') });
  }
  await pw.fill('');

  // email invalid
  const email = page.locator('#email');
  await email.fill('abc');
  await email.blur();
  await sleep(400);
  out.emailHint = await hintOf('#email');
  await email.fill('');
  // mobile invalid
  const mob = page.locator('input[name=mobile]').nth(1);
  await mob.fill('123');
  await mob.blur();
  await sleep(500);
  out.mobileHintShort = await hintOf('input[name=mobile]:not([value])');
  out.mobileBody = await page.evaluate(() => {
    const lab = Array.from(document.querySelectorAll('label')).find(l => /Mobile Number/.test(l.innerText));
    return lab ? lab.parentElement.innerText.slice(0, 300) : null;
  });

  // terms link href
  out.termsHref = await page.evaluate(() => {
    const a = Array.from(document.querySelectorAll('a')).find(a => /Terms and Conditions/.test(a.innerText));
    return a ? a.getAttribute('href') : null;
  });

  // country selector
  try {
    const sel = page.locator('input[name=mobile]').first();
    await sel.click();
    await sleep(900);
    out.countryMenu = await page.evaluate(() => {
      const cands = Array.from(document.querySelectorAll('.MuiPopover-paper, .MuiPopper-root, [role=listbox], .MuiMenu-paper, [role=menu]'))
        .filter(e => e.getBoundingClientRect().height > 40);
      const el = cands[cands.length - 1];
      if (!el) return null;
      return { count: el.querySelectorAll('[role=option], li').length, text: el.innerText.slice(0, 600) };
    });
    await page.screenshot({ path: path.join(OUT, 'screens', '49-signup-country-menu.png') });
    await page.keyboard.press('Escape');
  } catch (e) { out.countryErr = e.message.slice(0, 150); }

  // check 'Create password' requirement list appears on focus? (get all helper text under password)
  await pw.focus(); await sleep(500);
  out.pwFocusBlock = await page.evaluate(() => {
    const el = document.querySelector('input[type=password]');
    let root = el; for (let i = 0; i < 5; i++) root = root.parentElement;
    return root.innerText.slice(0, 500);
  });

  fs.writeFileSync(path.join(OUT, 'data', 'auth-validation.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 1).slice(0, 2600));
  await browser.close();
})();
