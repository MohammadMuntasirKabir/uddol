// Mobile results screenshot + capture 401 challenge headers/cookies on /Search.
const fs = require('fs');
const path = require('path');
const { launch, shot, raw } = require('./pw_common');

const RESULTS = 'https://firsttrip.com/flights?type=1&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=2027-01-24&adults=1&travel_class=1&fare_type=1';

(async () => {
  const browser = await launch();
  // --- capture challenge headers
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
  const page = await ctx.newPage();
  const challenge = [];
  page.on('response', async (res) => {
    if (/b2c-api\.firsttrip\.com\/flight\/api\/v1\/Search/.test(res.url()) && res.status() !== 200) {
      challenge.push({ status: res.status(), headers: await res.allHeaders().catch(() => ({})), body: (await res.text().catch(() => '')).slice(0, 200) });
    }
  });
  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 70000 });
  await page.waitForTimeout(12000);
  const cookies = await ctx.cookies();
  fs.writeFileSync(path.join(raw, 'search-challenge.json'), JSON.stringify({ challenge, cookies: cookies.map((c) => ({ name: c.name, domain: c.domain, httpOnly: c.httpOnly, secure: c.secure, sameSite: c.sameSite, valueLen: (c.value || '').length })) }, null, 1));
  console.log('challenge statuses:', challenge.map((c) => c.status), 'hdr keys:', challenge.map((c) => Object.keys(c.headers).filter((k) => /status|tn|token|sxsrf/i.test(k))));
  await ctx.close();

  // --- mobile results
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
  const m = await mctx.newPage();
  await m.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 70000 });
  await m.waitForTimeout(16000);
  await shot(m, '11-results-mobile-390.png');
  const mtext = await m.evaluate(() => ({
    testids: [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))].slice(0, 40),
    head: document.body.innerText.slice(0, 700),
    scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
    bottomBar: [...document.querySelectorAll('button')].filter((b) => /sort|filter/i.test(b.innerText)).map((b) => b.innerText.slice(0, 40)),
  }));
  fs.writeFileSync(path.join(raw, 'results-mobile-probe.json'), JSON.stringify(mtext, null, 1));
  console.log('mobile:', JSON.stringify(mtext).slice(0, 900));
  await browser.close();
})();
