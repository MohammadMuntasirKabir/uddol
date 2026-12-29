// ShareTrip signup: keyboard-typed password rule probes, email rule, country selector.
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
  await pw.click();
  const blockText = async () => page.evaluate(() => {
    const el = document.querySelector('input[type=password]');
    let root = el; for (let i = 0; i < 4; i++) root = root.parentElement;
    return root.innerText.replace(/\u200b/g, '').trim().replace(/\s+/g, ' ');
  });
  for (const v of ['a', 'ab', 'abcdef', 'abcdefg', 'abcdefgh', 'Abcd123', 'Abcd1234']) {
    await pw.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type(v, { delay: 40 });
    await sleep(700);
    out.pw.push({ v, typedBlock: await blockText() });
    await page.keyboard.press('Backspace');
    await sleep(150);
  }
  await pw.fill('');

  // email keyboard typed + blur
  const email = page.locator('#email');
  await email.click(); await page.keyboard.type('abc', { delay: 40 }); await email.blur(); await sleep(700);
  out.emailHint = await page.evaluate(() => {
    const el = document.querySelector('#email');
    let root = el; for (let i = 0; i < 4; i++) root = root.parentElement;
    return root.innerText.replace(/\u200b/g, '').trim().replace(/\s+/g, ' ');
  });
  await email.fill('');

  // hide tooltip/blur validation block then open country selector
  try {
    const flag = page.locator('text=+880').first();
    await flag.click({ timeout: 4000 });
    await sleep(1000);
    out.countryMenu = await page.evaluate(() => {
      const cands = Array.from(document.querySelectorAll('.MuiPopover-paper, .MuiPopper-root, [role=listbox], .MuiMenu-paper, [role=menu], .MuiDialog-root'))
        .filter(e => e.getBoundingClientRect().height > 40 && e.getBoundingClientRect().width > 100);
      const el = cands[cands.length - 1];
      if (!el) return null;
      return { count: el.querySelectorAll('[role=option], li').length, text: el.innerText.slice(0, 500) };
    });
    await page.screenshot({ path: path.join(OUT, 'screens', '49-signup-country-menu.png') });
  } catch (e) { out.countryErr = e.message.slice(0, 200); }

  fs.writeFileSync(path.join(OUT, 'data', 'auth-validation2.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 1).slice(0, 2200));
  await browser.close();
})();
