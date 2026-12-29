// Capture XHR request payloads for key public endpoints (redacted)
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('request', (r) => {
    const u = r.url();
    const rt = r.resourceType();
    if ((rt === 'xhr' || rt === 'fetch') && /(production\.gozayaan\.com\/api|search\.gozayaan\.com\/airport|gozayaan\.com\/api\/date)/.test(u)) {
      let pd = null;
      try { pd = r.postData(); } catch (e) {}
      logs.push({ method: r.method(), url: u.replace(/(token|key|secret|api_key)=([^&]+)/gi, '$1=[REDACTED]'), postData: pd ? pd.slice(0, 4000) : null, headers: Object.fromEntries(Object.entries(r.headers()).filter(([k]) => /content-type|accept|origin|referer|x-/.test(k)).map(([k, v]) => [k, String(v).slice(0, 80)])) });
    }
  });
  const responses = [];
  page.on('response', async (r) => {
    const u = r.url();
    if (/gozayaan\.com\/api\/date|trip-wise-min-fare|v4\.0\/search|airport\/suggestion/.test(u)) {
      let body = null; try { body = (await r.text()).slice(0, 1500); } catch (e) {}
      responses.push({ url: u.replace(/(token|key|secret)=([^&]+)/gi, '$1=[REDACTED]'), status: r.status(), body });
    }
  });
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.locator('#searchbar .box.date.depart').click().catch(() => {});
  await page.waitForTimeout(2000);
  await page.mouse.click(1300, 400);
  await page.waitForTimeout(500);
  // fill airport search to trigger q param
  await page.locator('#searchbar .box.location.from').click().catch(() => {});
  await page.waitForTimeout(600);
  const inp = page.locator('#search-input').first();
  if (await inp.count()) { await inp.fill('dubai'); await page.waitForTimeout(1600); }
  await page.mouse.click(1300, 400);
  await page.waitForTimeout(400);
  // click search to capture v4 search request payload
  try { await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }), page.locator('#searchbar .search-btn').click()]); } catch (e) {}
  await page.waitForTimeout(6500);
  fs.writeFileSync('/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/data/api-capture.json', JSON.stringify({ logs, responses }, null, 1));
  console.log('LOGS', logs.length, 'RESP', responses.length);
  for (const l of logs.slice(0, 20)) console.log(l.method, l.url.slice(0, 130), '| PD:', (l.postData || '').slice(0, 400));
  for (const r of responses.filter((x) => /date|suggestion\?|suggestion\/v1\/\?region=BD&q|trip-wise|v4\.0/.test(x.url)).slice(0, 10)) console.log('RESP', r.url.slice(0, 110), '=>', (r.body || '').slice(0, 250));
  await browser.close();
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
