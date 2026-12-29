const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

async function cardCount(page) {
  const t = await page.evaluate(() => {
    const m = document.body.innerText.match(/(\d+)\s+Available Flights/);
    return m ? m[1] : null;
  });
  return t;
}

(async () => {
  const url = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-domestic.txt'), 'utf8').trim();
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-results-interact.json'), { interesting: /api\.sharetrip\.net\/api\/v[12]\/(flight|airport)|flight-booking/i });
  const page = await ctx.newPage();
  const apiBodies = [];
  page.on('response', async (resp) => {
    const req = resp.request();
    if (!/api\.sharetrip\.net\/api\/v[12]\/flight/.test(req.url())) return;
    try {
      const body = await resp.text();
      apiBodies.push({ method: req.method(), url: req.url(), status: resp.status(), postData: req.postData(), body });
    } catch (e) { /* ignore */ }
  });

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(9000);
  console.log('card count at start:', await cardCount(page));

  // save first card html for anatomy
  const cardHtml = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('a')].find(a => a.innerText.trim() === 'Select');
    if (!btn) return null;
    let n = btn;
    for (let i = 0; i < 12 && n.parentElement; i++) {
      n = n.parentElement;
      const r = n.getBoundingClientRect();
      if (r.width > 700 && r.height > 100) break;
    }
    return n.outerHTML.slice(0, 40000);
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'first-card.html'), cardHtml || 'NOT FOUND');

  // expand detail + policy
  const vd = page.getByText('View Detail', { exact: true }).first();
  await vd.click();
  await page.waitForTimeout(2000);
  await shot(page, '09-card-detail-expanded-desktop.png');
  const policyTab = page.getByText('Policy', { exact: true }).first();
  console.log('policy tab count', await policyTab.count());
  if (await policyTab.count()) {
    await policyTab.click();
    await page.waitForTimeout(1500);
    await shot(page, '10-card-policy-tab-desktop.png');
  }
  const expandedText = await page.evaluate(() => {
    const t = document.body.innerText;
    const i = t.indexOf('Departure from');
    return i >= 0 ? t.slice(i, i + 1600) : t.slice(0, 0);
  });
  console.log('EXPANDED TEXT:\n', expandedText);
  fs.writeFileSync(path.join(ROOT, 'raw', 'expanded-detail.txt'), expandedText);
  // collapse
  const hide = page.getByText('Hide Detail', { exact: true }).first();
  if (await hide.count()) { await hide.click(); await page.waitForTimeout(800); }

  // filters
  const usb = page.locator('input[type=checkbox][value="BS"]').first();
  console.log('BS checkbox', await usb.count());
  if (await usb.count()) {
    await usb.click({ force: true });
    await page.waitForTimeout(4000);
    console.log('after airline filter count:', await cardCount(page));
    await shot(page, '11-filtered-airline-desktop.png');
    const chips = await page.evaluate(() => document.body.innerText.slice(0, 1400));
    console.log('FILTERED BODY:', chips.replace(/\n+/g, ' | ').slice(0, 1000));
    await usb.click({ force: true });
    await page.waitForTimeout(3000);
  }

  const nonStop = page.locator('input[type=checkbox][value="0"]').first();
  if (await nonStop.count()) {
    await nonStop.click({ force: true });
    await page.waitForTimeout(4000);
    console.log('after nonstop count:', await cardCount(page));
    await shot(page, '12-filtered-nonstop-desktop.png');
    await nonStop.click({ force: true });
    await page.waitForTimeout(3000);
  }

  const refundable = page.locator('input[type=radio][value="1"]').first();
  if (await refundable.count()) {
    await refundable.click({ force: true });
    await page.waitForTimeout(4000);
    console.log('after refundable count:', await cardCount(page));
    await refundable.click({ force: true });
    await page.waitForTimeout(2500);
  }

  // sort tabs
  for (const name of ['Earliest', 'Fastest', 'Cheapest']) {
    const tab = page.locator('[role=tab]').filter({ hasText: new RegExp('^' + name) }).first();
    console.log('tab', name, await tab.count());
    if (await tab.count()) {
      await tab.click();
      await page.waitForTimeout(3500);
      if (name === 'Earliest') await shot(page, '13-sorted-earliest-desktop.png');
      const firstTimes = await page.evaluate(() => {
        const t = document.body.innerText;
        const i = t.indexOf('Available Flights');
        return t.slice(i, i + 900).replace(/\n+/g, ' | ');
      });
      console.log('AFTER SORT', name, ':', firstTimes.slice(0, 500));
    }
  }

  // Select (logged out)
  const selectLink = page.locator('a').filter({ hasText: /^Select$/ }).first();
  console.log('selectLink href', await selectLink.getAttribute('href').catch(() => null));
  await selectLink.click();
  await page.waitForTimeout(6000);
  console.log('URL AFTER SELECT:', page.url());
  await shot(page, '14-after-select-loggedout-desktop.png');
  const afterSelect = await page.evaluate(() => ({ text: document.body.innerText.slice(0, 3000), url: location.href, modals: [...document.querySelectorAll('[role=dialog]')].map(d => d.innerText.slice(0, 500)) }));
  console.log('AFTER SELECT TEXT:\n', afterSelect.text.slice(0, 2500));
  console.log('MODALS', JSON.stringify(afterSelect.modals));
  fs.writeFileSync(path.join(ROOT, 'raw', 'after-select.json'), JSON.stringify(afterSelect, null, 2));
  fs.writeFileSync(path.join(ROOT, 'raw', 'api-bodies-domestic-interact.json'), JSON.stringify(apiBodies, null, 2));
  net.save();
  console.log('NET:');
  for (const r of net.records) console.log(r.method, r.status, r.url.slice(0, 160), '|', (r.postData || '').slice(0, 120));
  await browser.close();
})();
