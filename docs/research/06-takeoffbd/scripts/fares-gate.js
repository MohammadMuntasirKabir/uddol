// Fare selection modal (BrandedFare), Select gate (POST-blocked except Search/BrandedFare), mobile filter drawer.
const fs = require('fs');
const path = require('path');
const { launch, newContext, sleep, shoot, OUT } = require('./lib');

const RESULTS = 'https://takeoffbd.com/flights?type=2&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=&adults=1&travel_class=1&fare_type=1';

(async () => {
  const browser = await launch();
  const out = { blocked: [] };
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  const calls = [];
  page.on('response', async (res) => {
    const u = res.url();
    if (u.includes('b2c-api.takeoffbd.com')) {
      let b = null; try { b = await res.text(); } catch (e) {}
      calls.push({ url: u.split('?')[0], status: res.status(), method: res.request().method(), post: res.request().postData(), body: (b || '').slice(0, 60000) });
    }
  });
  await page.route('**/*', (route) => {
    const req = route.request();
    const m = req.method();
    if (m !== 'GET' && m !== 'OPTIONS' && req.url().includes('b2c-api') && !req.url().includes('/Search') && !req.url().includes('/BrandedFare') && !req.url().includes('cdn-cgi')) {
      out.blocked.push({ m, u: req.url(), post: (req.postData() || '').slice(0, 1500) });
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
  await sleep(4500);

  const firstCard = page.locator('[data-testid="flight_card_0"]');
  // ---- View Prices -> wait for fare modal content ----
  try {
    await firstCard.locator('[data-testid="select-button"]').filter({ hasText: 'View Prices' }).first().click({ timeout: 5000 });
    let modalText = '';
    for (let i = 0; i < 24; i++) {
      await sleep(600);
      modalText = await page.evaluate(() => {
        const cands = [...document.querySelectorAll('div')].filter((d) => { const r = d.getBoundingClientRect(); const c = getComputedStyle(d); return r.width > 500 && r.height > 300 && (c.position === 'fixed' || c.position === 'absolute') && (d.innerText || '').length > 80; });
        cands.sort((a, b) => (b.innerText || '').length - (a.innerText || '').length);
        return cands[0] ? cands[0].innerText : '';
      });
      if (modalText && /fare|price|baggage|refund|economy|select/i.test(modalText)) break;
    }
    await sleep(1200);
    await shoot(page, 'results-desktop-fares.png');
    out.fareModal = await page.evaluate(() => {
      const cands = [...document.querySelectorAll('div')].filter((d) => { const r = d.getBoundingClientRect(); const c = getComputedStyle(d); return r.width > 500 && r.height > 300 && (c.position === 'fixed' || c.position === 'absolute') && (d.innerText || '').length > 80; });
      cands.sort((a, b) => (b.innerText || '').length - (a.innerText || '').length);
      const el = cands[0];
      if (!el) return null;
      return {
        text: el.innerText.slice(0, 5000),
        cls: el.className.toString().slice(0, 160),
        buttons: [...el.querySelectorAll('button')].map((b) => ({ t: (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50), id: b.getAttribute('data-testid') })).slice(0, 20),
        html: el.outerHTML.replace(/\s(?:srcSet|srcset|sizes)="[^"]*"/g, '').replace(/<svg.*?<\/svg>/gs, '').slice(0, 16000),
      };
    });
    // close modal via Escape or button
    await page.keyboard.press('Escape');
    await sleep(500);
    const closeBtn = page.locator('button').filter({ hasText: '✕' });
    if (await closeBtn.count()) await closeBtn.first().click({ timeout: 2000 }).catch(() => {});
    await sleep(800);
  } catch (e) { out.fareErr = String(e).slice(0, 300); }

  // ---- Select gate ----
  try {
    const selectBtn = firstCard.locator('[data-testid="select-button"]').filter({ hasText: 'Select' }).first();
    await selectBtn.click({ timeout: 5000 });
    await sleep(3500);
    await shoot(page, 'results-desktop-select-gate.png');
    out.selectGate = {
      url: page.url(),
      text: (await page.evaluate(() => document.body.innerText)).slice(0, 1200),
      blocked: out.blocked.slice(),
      calls: calls.map((c) => ({ m: c.method, u: c.url, s: c.status, post: (c.post || '').slice(0, 700) })),
    };
  } catch (e) { out.selectErr = String(e).slice(0, 300); }

  fs.writeFileSync(path.join(OUT, 'raw', 'search', 'brandedfare.json'), JSON.stringify(calls.filter((c) => c.url.includes('BrandedFare')), null, 2));
  fs.writeFileSync(path.join(OUT, 'data', 'fare-modal.json'), JSON.stringify({ fareModal: out.fareModal, fareErr: out.fareErr, selectGate: out.selectGate, selectErr: out.selectErr, blocked: out.blocked }, null, 2));
  await ctx.close();

  // ---- Mobile filter ----
  const mctx = await newContext(browser, { mobile: true });
  const mp = await mctx.newPage();
  await mp.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mp.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
  await sleep(4000);
  const mob = { before: (await mp.evaluate(() => document.body.innerText)).slice(0, 300) };
  try {
    const fb = mp.locator('[data-testid="mobile-filter-button"]');
    mob.filterCount = await fb.count();
    mob.filterVisible = await fb.first().isVisible().catch(() => null);
    await fb.first().click({ timeout: 4000, force: true });
    await sleep(1500);
    await shoot(mp, 'results-mobile-filter-drawer.png');
    mob.after = (await mp.evaluate(() => document.body.innerText)).slice(0, 900);
    mob.dialog = await mp.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? d.innerText.slice(0, 1200) : null; });
  } catch (e) { mob.err = String(e).slice(0, 300); }
  fs.writeFileSync(path.join(OUT, 'data', 'mobile-filter.json'), JSON.stringify(mob, null, 2));
  await mctx.close();

  console.log(JSON.stringify({
    fareErr: out.fareErr, fareModal: out.fareModal ? { text: out.fareModal.text.slice(0, 2600), buttons: out.fareModal.buttons, cls: out.fareModal.cls } : null,
    selectGate: out.selectGate ? { url: out.selectGate.url, text: out.selectGate.text.slice(0, 500), blocked: out.selectGate.blocked, calls: out.selectGate.calls } : out.selectErr,
    mobileFilter: { count: mob.filterCount, visible: mob.filterVisible, dialog: mob.dialog, err: mob.err, after: (mob.after || '').slice(0, 300) },
  }, null, 2).slice(0, 10000));
  await browser.close();
})();
