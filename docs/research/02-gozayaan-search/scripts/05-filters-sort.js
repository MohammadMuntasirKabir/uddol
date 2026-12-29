const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');

const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20';

const cards = () => [...document.querySelectorAll('.flight-card-container')].map(c => {
  const t = c.querySelector('.airline-name'); const tm = [...c.querySelectorAll('.time-text')].map(e => e.innerText.trim());
  const stop = c.querySelector('.stop-numbers, .stops-info'); const dur = c.querySelector('.stop-text');
  const price = c.querySelector('.price-text');
  return { airline: t ? t.innerText.trim() : '', dep: tm[0], arr: tm[tm.length - 1], duration: dur ? dur.innerText.trim() : '', stops: stop ? stop.innerText.trim().split('\n').pop() : '', price: price ? price.innerText.trim() : '' };
});

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  const net = attachNet(page, 'filters');
  const log = { steps: [] };
  async function snap(label, shotName) {
    await sleep(1500);
    const s = await page.evaluate((fn) => ({ url: location.href, n: document.querySelectorAll('.flight-card-container').length, empty: document.body.innerText.match(/no flights|no result|flight.*not.*found|Sorry/ig) || [], sort: [...document.querySelectorAll('.sorting-checkbox')].map(l => ({ text: l.innerText.trim().replace(/\s+/g, ' '), checked: l.querySelector('input').checked })), activeFilters: [...document.querySelectorAll('.filter-summary .filter-wrapper *')].map(e => e.innerText).filter(Boolean), cards: eval('(' + fn + ')')() }), cards.toString());
    s.shot = shotName || null;
    log.steps.push({ label, ...s });
    console.log('STEP', label, '| n=', s.n, '| url=', s.url, '| sort=', JSON.stringify(s.sort), '| first3=', JSON.stringify(s.cards.slice(0, 3)));
    if (shotName) await shot(page, shotName);
    return s;
  }
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 25; i++) { await sleep(1000); if (await page.locator('.flight-card-container').count() > 0) break; }
  await sleep(2000);
  await snap('initial');

  // 1. Sort: Fastest
  await page.locator('.sorting-checkbox input[value="total_travel_time"]').first().check({ force: true }).catch(async () => {
    await page.locator('.sorting-checkbox', { hasText: 'Fastest' }).first().click();
  });
  await snap('sort-fastest', '09-results-sort-fastest.png');

  // 2. Airline filter: Air Astra
  const az = page.locator('.filter-group.airlines label', { hasText: 'Air Astra' }).first();
  console.log('Air Astra label count', await az.count());
  await az.click();
  await snap('filter-air-astra', '10-results-filter-airastra.png');

  // 3. Also US Bangla -> two airlines; then check summary chips
  await page.locator('.filter-group.airlines label', { hasText: 'US Bangla' }).first().click();
  await snap('filter-two-airlines');

  // 4. Stops: Non-Stop
  await page.locator('.filter-group.stops label', { hasText: 'Non-Stop' }).first().click();
  await snap('filter-nonstop');

  // 5. Departure time 06-12
  const dep = page.locator('.filter-group.flight-time label', { hasText: /06-12/ }).first();
  console.log('dep time label count', await dep.count());
  await dep.click();
  await snap('filter-dep-06-12', '11-results-filter-dep-time.png');

  // 6. Layover time 0h-5h
  await page.locator('.filter-group.flight-time label', { hasText: /0h-5h/ }).first().click();
  await snap('filter-layover-0-5');

  // 7. Uncheck all filters to test reset UI; find clear all / reset buttons
  const clearBtn = page.locator('.filter-summary button, .filter-summary a, button:has-text("Clear"), button:has-text("Reset")').first();
  console.log('clear count', await clearBtn.count(), await clearBtn.innerText().catch(() => ''));
  // 8. Stops: 1 Stop only -> likely empty
  await page.locator('.filter-group.stops label', { hasText: 'Non-Stop' }).first().click();
  await sleep(800);
  await page.locator('.filter-group.stops label', { hasText: '1 Stop' }).first().click();
  await snap('filter-1stop', '12-results-filter-1stop.png');

  // Collect network calls during filters
  const calls = fs.readFileSync(path.join(ROOT, 'raw', 'network-filters.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(e => e.url && !/cdn-cgi|segment|google|doubleclick|adjust|vmax|hotjar|datadog|mixpanel|analytics|sentry/i.test(e.url));
  log.network = calls.map(e => ({ method: e.method, url: e.url, status: e.status, postData: e.postData ? e.postData.slice(0, 800) : null, resp: (e.responseSnippet || '').slice(0, 500) }));
  fs.writeFileSync(path.join(ROOT, 'data', 'filters-sort-probe.json'), JSON.stringify(log, null, 2));
  console.log('NETWORK CALLS:');
  for (const c of calls) console.log(c.status, c.method, c.url.slice(0, 180), 'req:', (c.postData || '').slice(0, 300));
  await browser.close();
})();
