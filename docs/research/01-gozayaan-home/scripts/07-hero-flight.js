// Hero flight widget interactions: airport picker, datepicker, traveler popover, trip types, search target
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home';
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const xhr = [];
  page.on('response', async (r) => {
    const u = r.url();
    const rt = r.request().resourceType();
    if ((rt === 'xhr' || rt === 'fetch') && /gozayaan|flybook|\/api\//.test(u)) {
      let body = null;
      try { body = (await r.text()).slice(0, 6000); } catch (e) {}
      xhr.push({ url: u.replace(/(token|key|secret|sig)=([^&]+)/gi, '$1=[REDACTED]'), method: r.request().method(), status: r.status(), body });
    }
  });
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);

  const res = {};

  // ---- 1. From airport picker ----
  await page.locator('#searchbar .box.location.from').click({ timeout: 5000 }).catch((e) => res.fromClickErr = e.message);
  await page.waitForTimeout(1200);
  res.fromPicker = await page.evaluate(() => {
    const dd = document.querySelector('#searchbar .box.location.from .suggestion-dropdown') || document.querySelector('.airport-suggestion:not([style*="display: none"])');
    const pick = (el) => el ? { cls: (el.className || '').toString().slice(0, 80), text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 800), html: el.outerHTML.slice(0, 5000) } : null;
    const active = [...document.querySelectorAll('.suggestion-dropdown')].filter((e) => e.getBoundingClientRect().height > 0);
    return { activeCount: active.length, active: active.map(pick), inputValue: document.querySelector('#search-input') ? document.querySelector('#search-input').value : null };
  });
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-airport-picker.png') });

  // type into search
  const inp = page.locator('#search-input').first();
  if (await inp.count()) {
    await inp.fill('syl');
    await page.waitForTimeout(1800);
    res.airportSearch = await page.evaluate(() => {
      const active = [...document.querySelectorAll('.suggestion-dropdown')].filter((e) => e.getBoundingClientRect().height > 0)[0];
      return active ? { text: active.innerText.replace(/\s+/g, ' ').trim().slice(0, 1500), html: active.outerHTML.slice(0, 9000) } : null;
    });
    await page.screenshot({ path: path.join(OUT, 'screens/raw/d-airport-search.png') });
  }
  // close picker
  await page.keyboard.press('Escape').catch(() => {});
  await page.mouse.click(1300, 300);
  await page.waitForTimeout(500);
  // click From again to list default (recent/popular)
  await page.locator('#searchbar .box.location.from').click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(1000);
  res.fromPickerDefault2 = await page.evaluate(() => {
    const active = [...document.querySelectorAll('.suggestion-dropdown')].filter((e) => e.getBoundingClientRect().height > 0)[0];
    return active ? active.innerText.replace(/\s+/g, ' ').trim().slice(0, 1200) : null;
  });
  await page.mouse.click(1300, 300);

  // ---- 2. Traveler popover ----
  await page.locator('#searchbar .box.traveler').click({ timeout: 5000 }).catch((e) => res.travClickErr = e.message);
  await page.waitForTimeout(900);
  res.traveler = await page.evaluate(() => {
    const pops = [...document.querySelectorAll('[class*="traveler"], [class*="traveller"], [class*="passenger"], .popover, .dropdown-menu, .modal')].filter((e) => {
      const r = e.getBoundingClientRect(); return r.height > 40 && e.innerText && /Adult|Child|Infant|Economy|Business|Class/i.test(e.innerText);
    }).map((e) => ({ cls: (e.className || '').toString().slice(0, 120), text: (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 1000), html: e.outerHTML.slice(0, 7000) }));
    return pops.slice(0, 3);
  });
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-traveler.png') });
  await page.mouse.click(1300, 300);
  await page.waitForTimeout(500);

  // ---- 3. Date picker ----
  await page.locator('#searchbar .box.date.depart').click({ timeout: 5000 }).catch((e) => res.dateClickErr = e.message);
  await page.waitForTimeout(1200);
  res.datepicker = await page.evaluate(() => {
    const cands = [...document.querySelectorAll('div')].filter((e) => {
      const t = e.innerText || '';
      const r = e.getBoundingClientRect();
      return r.height > 150 && r.width > 200 && /January|February|March|April|May|June|July|August|September|October|November|December/.test(t) && e.querySelectorAll('button').length >= 10;
    });
    const last = cands[cands.length - 1];
    return last ? { cls: (last.className || '').toString().slice(0, 120), text: last.innerText.replace(/\s+/g, ' ').trim().slice(0, 2500), html: last.outerHTML.slice(0, 12000) } : null;
  });
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-datepicker.png') });
  await page.mouse.click(1300, 300);
  await page.waitForTimeout(500);

  // ---- 4. Round Way + Multi City ----
  await page.locator('#searchbar .flight-type-wrapper label:has-text("Round Way")').click().catch((e) => res.roundErr = e.message);
  await page.waitForTimeout(800);
  res.roundWay = await page.evaluate(() => ({
    formText: (document.querySelector('#searchbar .flight-search') || {}).innerText?.replace(/\s+/g, ' ').trim().slice(0, 600),
    boxes: [...document.querySelectorAll('#searchbar .flight-search > .box, #searchbar .flight-search > div')].map((e) => (e.className || '').toString().slice(0, 60)),
    returnBox: (document.querySelector('#searchbar .box.date.return') || {}).innerText?.replace(/\s+/g, ' ').trim(),
  }));
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-roundway.png') });

  await page.locator('#searchbar .flight-type-wrapper label:has-text("Multi City")').click().catch((e) => res.multiErr = e.message);
  await page.waitForTimeout(1000);
  res.multiCity = await page.evaluate(() => ({
    formText: (document.querySelector('#searchbar .flight-search') || {}).innerText?.replace(/\s+/g, ' ').trim().slice(0, 800),
    boxes: [...document.querySelectorAll('#searchbar .flight-search > .box, #searchbar .flight-search > div')].map((e) => (e.className || '').toString().slice(0, 80)),
    buttons: [...document.querySelectorAll('#searchbar .flight-search button')].map((b) => b.innerText.trim().slice(0, 60)),
    html: (document.querySelector('#searchbar .flight-search') || {}).outerHTML?.slice(0, 12000),
  }));
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-multicity.png') });
  await page.locator('#searchbar .flight-type-wrapper label:has-text("One Way")').click().catch(() => {});
  await page.waitForTimeout(600);

  // ---- 5. Click Search -> capture URL ----
  let navUrl = null;
  try {
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }),
      page.locator('#searchbar .search-btn').click(),
    ]);
    navUrl = page.url();
  } catch (e) {
    res.searchNavErr = e.message;
    navUrl = page.url();
  }
  await page.waitForTimeout(4000);
  res.searchResult = { url: navUrl, title: await page.title(), bodyStart: clean(await page.evaluate(() => document.body.innerText)).slice(0, 1500) };
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-search-result.png') });

  fs.writeFileSync(path.join(OUT, 'data/hero-flight-interactions.json'), JSON.stringify({ ...res, network: xhr }, null, 1));
  console.log(JSON.stringify({ fromPickerLen: res.fromPicker?.activeCount, fromText: res.fromPicker?.active?.[0]?.text?.slice(0, 500), airportSearch: res.airportSearch?.text?.slice(0, 600), fromDefault2: res.fromPickerDefault2?.slice(0, 500), travelerCount: res.traveler?.length, travelerText: res.traveler?.[0]?.text?.slice(0, 600), datepickerText: res.datepicker?.text?.slice(0, 700), roundWay: res.roundWay, multiCity: { formText: res.multiCity?.formText, boxes: res.multiCity?.boxes, buttons: res.multiCity?.buttons }, searchResult: res.searchResult, xhrCount: xhr.length, errs: [res.fromClickErr, res.travClickErr, res.dateClickErr, res.roundErr, res.multiErr, res.searchNavErr] }, null, 1));
  await browser.close();
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
