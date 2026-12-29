// Probe: default tab when ?refcode= is present; capture header buttons on auth pages.
const path = require('path');
const fs = require('fs');
const { launch, newPage } = require('./lib_recon');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await launch();
  const out = {};
  try {
    const { ctx, page } = await newPage(browser, { width: 1440, height: 900 }, []);
    for (const [name, url] of [['with_refcode', '/auth/signup?refcode=RECONCODE'], ['plain', '/auth/signup']]) {
      await page.goto('https://flyghuri.com' + url, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#firstName, #agencyName', { timeout: 30000 });
      await sleep(1500);
      out[name] = await page.evaluate(() => ({
        activeTab: [...document.querySelectorAll('.bg-gray-100.rounded-xl button')].map((b) => ({ t: b.innerText.trim(), active: b.className.includes('bg-white') })),
        firstNameVisible: !!document.querySelector('#firstName'),
        agencyNameVisible: !!document.querySelector('#agencyName'),
        headerButtons: [...document.querySelectorAll('header button, header a, nav a')].map((e) => e.innerText.trim()).filter(Boolean).slice(0, 12),
        headerHTML: (document.querySelector('header') || {}).innerText ? document.querySelector('header').innerText.slice(0, 200) : null,
      }));
    }
    await ctx.close();
  } catch (e) { out.error = String(e); }
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'signup_refcode_probe.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 1).slice(0, 1500));
  await browser.close();
})();
