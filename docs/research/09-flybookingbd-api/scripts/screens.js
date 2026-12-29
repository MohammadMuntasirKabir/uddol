// Screenshot + passive network capture for the FarhanTrip / flybookingbd surfaces
// and one FlyGhuri reference page. No form input, no clicks, no credentials.
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');

const OUT = path.resolve(__dirname, '..', 'screens');
const DATA = path.resolve(__dirname, '..', 'data');
fs.mkdirSync(OUT, { recursive: true });

const desktops = [
  { name: 'flybookingbd-admin-login-1440', url: 'https://flybookingbd.com/', wait: 6000 },
  { name: 'api-flybookingbd-coming-soon-1440', url: 'https://api.flybookingbd.com/', wait: 6000 },
  { name: 'farhantrip-root-1440', url: 'https://farhantrip.com/', wait: 4000 },
  { name: 'api-farhantrip-index-1440', url: 'https://api.farhantrip.com/', wait: 4000 },
  { name: 'flyghuri-signup-1440', url: 'https://flyghuri.com/auth/signup', wait: 7000 },
];
const mobiles = [
  { name: 'flybookingbd-admin-login-390', url: 'https://flybookingbd.com/', wait: 5000 },
  { name: 'api-flybookingbd-coming-soon-390', url: 'https://api.flybookingbd.com/', wait: 5000 },
];

(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const netlog = {};
  async function shoot(item, viewport, isMobile) {
    const ctx = await browser.newContext({
      viewport, deviceScaleFactor: 1, isMobile,
      userAgent: isMobile
        ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
        : 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    });
    const page = await ctx.newPage();
    const reqs = [];
    page.on('request', r => reqs.push({ m: r.method(), u: r.url(), t: r.resourceType() }));
    page.on('response', r => {
      const rec = reqs.find(x => x.u === r.url() && x.s === undefined);
      if (rec) { rec.s = r.status(); rec.ct = r.headers()['content-type'] || ''; }
    });
    page.on('console', m => { if (m.type() === 'error') reqs.push({ console_error: m.text().slice(0, 200) }); });
    let status = null;
    try {
      const resp = await page.goto(item.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      status = resp ? resp.status() : null;
      await page.waitForTimeout(item.wait);
    } catch (e) { reqs.push({ nav_error: String(e).slice(0, 200) }); }
    await page.screenshot({ path: path.join(OUT, item.name + '.jpg'), type: 'jpeg', quality: 78 });
    netlog[item.name] = { url: item.url, status, final_url: page.url(), title: await page.title().catch(() => ''), requests: reqs };
    await ctx.close();
    console.log('shot', item.name, status, 'reqs', reqs.length);
  }
  for (const it of desktops) { await shoot(it, { width: 1440, height: 900 }, false); await new Promise(r => setTimeout(r, 700)); }
  for (const it of mobiles) { await shoot(it, { width: 390, height: 844 }, true); await new Promise(r => setTimeout(r, 700)); }
  await browser.close();
  fs.writeFileSync(path.join(DATA, 'screens_network.json'), JSON.stringify(netlog, null, 2));
  console.log('done');
})();
