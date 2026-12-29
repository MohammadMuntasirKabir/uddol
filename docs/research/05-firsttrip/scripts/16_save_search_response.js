// Save the full /Search (SSE) response for offline shape analysis.
const fs = require('fs');
const path = require('path');
const { launch, raw } = require('./pw_common');

const RESULTS = 'https://firsttrip.com/flights?type=1&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=2027-01-24&adults=1&travel_class=1&fare_type=1';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
  const page = await ctx.newPage();
  let saved = false;
  page.on('response', async (res) => {
    if (saved) return;
    if (!/b2c-api\.firsttrip\.com\/flight\/api\/v1\/Search$/.test(res.url())) return;
    if (res.status() !== 200) return;
    saved = true;
    try {
      const t = await res.text();
      fs.writeFileSync(path.join(raw, 'search-response-sse.txt'), t);
      console.log('saved search response chars', t.length);
    } catch (e) { console.log('save err', e.message); }
  });
  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 70000 });
  await page.waitForTimeout(20000);
  console.log('done, saved=', saved);
  await browser.close();
})();
