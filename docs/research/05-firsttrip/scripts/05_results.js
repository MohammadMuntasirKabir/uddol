// Results page deep dive: API response shapes, filters/sorts, card anatomy, fare panel, logged-out gate.
const fs = require('fs');
const path = require('path');
const { launch, logNet, shot, raw } = require('./pw_common');

const RESULTS = 'https://firsttrip.com/flights?type=1&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=2027-01-24&adults=1&travel_class=1&fare_type=1';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-US',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const page = await ctx.newPage();
  const net = [];
  logNet(page, net);

  const apiBodies = {};
  page.on('response', async (res) => {
    const u = res.url();
    if (!u.includes('b2c-api.firsttrip.com')) return;
    const key = res.request().method() + ' ' + new URL(u).pathname;
    if (apiBodies[key]) return; // keep first
    try {
      const ct = res.headers()['content-type'] || '';
      if (!/json/.test(ct)) return;
      const txt = await res.text();
      apiBodies[key] = { status: res.status(), len: txt.length, body: txt.slice(0, 20000) };
    } catch (e) {}
  });

  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 70000 });
  await page.waitForTimeout(14000);
  await shot(page, '07-results-desktop-1440.png');

  const info = await page.evaluate(() => {
    const clean = (s) => (s || '').replace(/\s+\n/g, '\n').trim();
    const filtersEl = [...document.querySelectorAll('aside, [class*="filter"], [data-testid*="filter"]')].map((e) => ({ cls: (e.className || '').toString().slice(0, 80), text: clean(e.innerText).slice(0, 2500) })).filter((x) => x.text.length > 50);
    const testids = [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))];
    const sortEl = [...document.querySelectorAll('button, [role="tab"], label')].map((e) => clean(e.innerText).slice(0, 60)).filter(Boolean);
    // One flight card: find element containing 'View Details'
    const vd = [...document.querySelectorAll('button, a')].find((e) => /view details/i.test(e.innerText));
    let card = null;
    if (vd) {
      let n = vd;
      for (let i = 0; i < 12 && n.parentElement; i++) {
        n = n.parentElement;
        if (/seat\(s\) left|kg|Baggage|Cabin/i.test(n.innerText) && n.innerText.length > 250) break;
      }
      card = { cls: (n.className || '').toString().slice(0, 200), html: n.outerHTML.slice(0, 9000), text: clean(n.innerText).slice(0, 1500) };
    }
    const scheduleStrip = [...document.querySelectorAll('a,button,div')].filter((e) => /^\d{2} (Jan|Feb|Mar)/.test(e.innerText.trim().slice(0, 12))).slice(0, 5).map((e) => clean(e.innerText).slice(0, 80));
    const h2 = [...document.querySelectorAll('h1,h2,h3')].map((e) => ({ t: e.tagName, x: clean(e.innerText).slice(0, 100) }));
    return { testids, filtersEl, sortEl: sortEl.slice(0, 80), card, scheduleStrip, h2, bodyLen: document.body.innerText.length };
  });
  fs.writeFileSync(path.join(raw, 'results-probe.json'), JSON.stringify(info, null, 1));
  fs.writeFileSync(path.join(raw, 'results-api-bodies.json'), JSON.stringify(apiBodies, null, 1));
  fs.writeFileSync(path.join(raw, 'net-results.json'), JSON.stringify(net, null, 1));
  console.log('testids:', info.testids.slice(0, 80).join(', '));
  console.log('filters:', info.filtersEl.map((f) => f.text.slice(0, 900)).join('\n---\n').slice(0, 3000));
  console.log('sort candidates:', JSON.stringify(info.sortEl.slice(0, 40)));
  console.log('schedule strip:', JSON.stringify(info.scheduleStrip));
  console.log('api keys:', Object.keys(apiBodies));
  await browser.close();
})();
