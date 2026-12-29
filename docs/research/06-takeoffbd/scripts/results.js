// Results page anatomy + safe interactions: View Details, View Prices, sort, airline filter, mobile filter drawer.
const fs = require('fs');
const path = require('path');
const { launch, newContext, attachNetLogger, sleep, shoot, OUT } = require('./lib');

const RESULTS = 'https://takeoffbd.com/flights?type=2&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=&adults=1&travel_class=1&fare_type=1';

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  const net = [];
  attachNetLogger(page, net);
  await page.route('**/*', (route) => {
    const m = route.request().method();
    if (m !== 'GET' && m !== 'OPTIONS' && !route.request().url().includes('cdn-cgi/rum') && route.request().url().includes('b2c-api')) {
      // allow only search POST; block other writes to avoid booking/hold
      return route.continue();
    }
    return route.continue();
  });
  await page.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
  await sleep(5000);
  await shoot(page, 'results-desktop-top.png');

  const out = {};
  out.summary = await page.evaluate(() => {
    const text = document.body.innerText;
    const cards = [...document.querySelectorAll('[data-testid^="flight_card_"]')].length;
    const buttons = [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => ({ t: (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40), id: b.getAttribute('data-testid'), aria: b.getAttribute('aria-label') }));
    const inputs = [...document.querySelectorAll('input')].map((i) => ({ type: i.type, ph: i.placeholder, testid: i.getAttribute('data-testid'), val: i.value })).slice(0, 20);
    const sections = [...document.querySelectorAll('section, aside')].map((s) => ({ tag: s.tagName, cls: (s.className || '').toString().slice(0, 100), h: Math.round(s.getBoundingClientRect().height), text: (s.innerText || '').replace(/\s+/g, ' ').slice(0, 100) })).slice(0, 15);
    return { url: location.href, scrollH: document.documentElement.scrollHeight, cards, buttons, inputs, sections, textLen: text.length };
  });

  // Full results text
  out.fullText = await page.evaluate(() => document.body.innerText);

  // 1) View Details on first card
  const firstCard = page.locator('[data-testid="flight_card_0"]');
  try {
    await firstCard.locator('[data-testid="show-hide-button"]').first().click({ timeout: 5000 });
    await sleep(1200);
    await shoot(page, 'results-desktop-details.png');
    out.details = await firstCard.evaluate((el) => ({ text: el.innerText.slice(0, 4000), html: el.innerHTML.replace(/\s(?:srcSet|srcset|sizes)="[^"]*"/g, '').replace(/<svg.*?<\/svg>/gs, '').slice(0, 12000) }));
  } catch (e) { out.detailsErr = String(e).slice(0, 200); }

  // close details if it opened (click again)
  await firstCard.locator('[data-testid="show-hide-button"]').first().click({ timeout: 5000 }).catch(() => {});
  await sleep(600);

  // 2) View Prices on first card (first select-button = View Prices)
  try {
    const btn = firstCard.locator('[data-testid="select-button"]').filter({ hasText: 'View Prices' }).first();
    await btn.click({ timeout: 5000 });
    await sleep(1500);
    await shoot(page, 'results-desktop-viewprices.png');
    out.viewPrices = await page.evaluate(() => {
      const t = document.body.innerText;
      const dlg = document.querySelector('[role="dialog"]');
      return { dialog: dlg ? dlg.innerText.slice(0, 3500) : null, textAround: t.slice(0, 2500), card0: (document.querySelector('[data-testid="flight_card_0"]') || {}).innerText?.slice(0, 3000) };
    });
  } catch (e) { out.viewPricesErr = String(e).slice(0, 300); }

  await page.keyboard.press('Escape');
  await page.mouse.click(10, 500);
  await sleep(600);

  // 3) More Sorts
  try {
    await page.getByText('More Sorts', { exact: true }).first().click({ timeout: 5000 });
    await sleep(700);
    await shoot(page, 'results-desktop-moresorts.png');
    out.moreSorts = await page.evaluate(() => document.body.innerText.slice(0, 4500));
  } catch (e) { out.moreSortsErr = String(e).slice(0, 200); }
  await page.keyboard.press('Escape');
  await sleep(300);

  // 4) Click airline filter Air Astra
  try {
    const before = await page.locator('[data-testid^="flight_card_"]').count();
    const label = page.getByText('Air Astra', { exact: true }).first();
    const box = await label.boundingBox();
    if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await sleep(1800);
    const after = await page.locator('[data-testid^="flight_card_"]').count();
    out.airlineFilter = { before, after, url: page.url(), text: (await page.evaluate(() => document.body.innerText)).slice(0, 1500), net: net.filter((n) => n.kind === 'request' && n.url.includes('b2c-api') && n.method === 'POST').map((n) => ({ u: n.url, post: (n.postData || '').slice(0, 700) })) };
    await shoot(page, 'results-desktop-airline-filtered.png');
  } catch (e) { out.airlineFilterErr = String(e).slice(0, 200); }

  out.netSummary = net.filter((n) => n.kind === 'request' && n.url.includes('b2c-api')).map((n) => ({ m: n.method, u: n.url.replace(/sxsrf=/, 'sxsrf='), post: (n.postData || '').slice(0, 400) }));
  fs.writeFileSync(path.join(OUT, 'data', 'results-interactions.json'), JSON.stringify(out, null, 2));
  await ctx.close();

  // ---------- MOBILE ----------
  const mctx = await newContext(browser, { mobile: true });
  const mp = await mctx.newPage();
  await mp.goto(RESULTS, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mp.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
  await sleep(4500);
  await shoot(mp, 'results-mobile-top.png');
  const mob = {};
  mob.summary = await mp.evaluate(() => ({ scrollH: document.documentElement.scrollHeight, text: document.body.innerText.slice(0, 900) }));
  try {
    await mp.locator('[data-testid="mobile-filter-button"]').click({ timeout: 5000 });
    await sleep(1000);
    await shoot(mp, 'results-mobile-filter-drawer.png');
    mob.filterDrawer = await mp.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? d.innerText.slice(0, 1400) : document.body.innerText.slice(-1600); });
  } catch (e) { mob.filterErr = String(e).slice(0, 200); }
  // scroll to a card on mobile
  await mp.keyboard.press('Escape');
  await sleep(500);
  await mp.evaluate(() => window.scrollTo(0, 700));
  await sleep(800);
  await shoot(mp, 'results-mobile-cards.png');
  fs.writeFileSync(path.join(OUT, 'data', 'results-mobile.json'), JSON.stringify(mob, null, 2));
  await mctx.close();

  console.log(JSON.stringify({
    summary: out.summary, details: out.details ? out.details.text.slice(0, 1500) : out.detailsErr, viewPrices: out.viewPrices && { dialog: out.viewPrices.dialog, around: out.viewPrices.textAround.slice(0, 900) },
    moreSorts: out.moreSorts && out.moreSorts.slice(0, 1200), airlineFilter: out.airlineFilter && { before: out.airlineFilter.before, after: out.airlineFilter.after, url: out.airlineFilter.url, posts: out.airlineFilter.net },
    netSummary: out.netSummary.map((n) => n.m + ' ' + n.u.slice(0, 100)),
    mob: mob.summary, mobFilter: mob.filterDrawer && mob.filterDrawer.slice(0, 600),
  }, null, 2).slice(0, 12000));
  await browser.close();
})();
