// ShareTrip home: deep dive on search widget tabs + flight fields (desktop).
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/sbin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  const apiLog = [];
  page.on('response', async r => {
    const u = r.url();
    if (u.includes('api.sharetrip.net') && !u.includes('collect')) {
      try {
        const ct = r.headers()['content-type'] || '';
        if (ct.includes('json')) {
          const body = await r.text();
          apiLog.push({ status: r.status(), method: r.request().method(), url: u, body: body.slice(0, 6000) });
        }
      } catch (e) {}
    }
  });
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

  const out = { tabs: [], tabForms: {} };

  // ---------- iterate tabs by index, re-querying each time ----------
  const tabCount = await page.locator('[role=tab]').count();
  for (let i = 0; i < tabCount; i++) {
    const tab = page.locator('[role=tab]').nth(i);
    const label = ((await tab.innerText().catch(() => '')) || '').trim().split('\n')[0];
    await tab.scrollIntoViewIfNeeded().catch(() => {});
    try { await tab.click({ timeout: 5000 }); } catch (e) { out.tabForms[label] = 'CLICK_ERR ' + e.message.slice(0, 120); continue; }
    await sleep(1400);
    const curUrl = page.url();
    if (!/^https:\/\/sharetrip\.net\/?$/.test(curUrl)) {
      // clicking the tab navigated away (e.g. an external service); record and go back
      out.tabForms[label] = { navigatedTo: curUrl };
      out.tabs.push({ index: i, label, navigatedTo: curUrl });
      await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await sleep(3000);
      continue;
    }
    const info = await page.evaluate(() => {
      const tl = document.querySelector('[role=tablist]');
      const wrapper = document.querySelector('.search-panel-wrapper') || (tl && tl.parentElement.parentElement.parentElement);
      if (!wrapper) return null;
      const txt = (wrapper.innerText || '').split('\n').map(s => s.trim()).filter(Boolean);
      const fields = [];
      wrapper.querySelectorAll('input, button, [role=combobox], textarea, select').forEach(el => {
        const c = getComputedStyle(el); const r = el.getBoundingClientRect();
        if (c.display === 'none' || (r.width === 0 && r.height === 0)) return;
        fields.push({
          tag: el.tagName, role: el.getAttribute('role'), type: el.getAttribute('type'),
          placeholder: el.getAttribute('placeholder'), aria: el.getAttribute('aria-label'),
          text: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60),
          value: el.value !== undefined ? el.value : undefined,
          bg: c.backgroundColor, color: c.color, radius: c.borderRadius,
        });
      });
      return { text: txt.slice(0, 70), fields };
    });
    out.tabForms[label] = info;
    out.tabs.push({ index: i, label });
    fs.writeFileSync(path.join(OUT, 'data', 'home-widget-deep.json'), JSON.stringify(out, null, 2));
    if (['Flight', 'Hotel', 'Holiday', 'Umrah', 'Lounge', 'Visa', 'eSIM', 'Shop', 'Airport Transfer', 'Medical', 'Recharge', 'Pay Bill'].includes(label)) {
      const safe = label.toLowerCase().replace(/[^a-z]+/g, '-');
      await page.screenshot({ path: path.join(OUT, 'screens', `02-tab-${safe}-desktop.png`) });
    }
  }

  // back to Flight
  await page.locator('[role=tab]').first().click();
  await sleep(1500);
  out.flightHTMLsnippet = await page.evaluate(() => {
    const w = document.querySelector('.search-panel-wrapper');
    return w ? w.innerText.slice(0, 800) : '';
  });

  // ---------- From field autocomplete ----------
  const fromInput = page.locator('#auto-complete-wrapper input').first();
  await fromInput.click();
  await fromInput.fill('');
  await fromInput.type('dha', { delay: 90 });
  await sleep(1800);
  const sugg = async () => page.evaluate(() => {
    const lb = document.querySelector('[role=listbox]');
    if (!lb) return { text: '', html: '' };
    return {
      text: lb.innerText,
      options: Array.from(lb.querySelectorAll('[role=option], li')).slice(0, 20).map(o => ({
        text: (o.innerText || '').trim(),
        html: o.outerHTML.slice(0, 500),
      })),
    };
  });
  out.fromSuggestDha = await sugg();
  await page.screenshot({ path: path.join(OUT, 'screens', '03-airport-suggest-desktop.png') });

  // type IATA code to test
  await fromInput.fill('');
  await fromInput.type('DXB', { delay: 90 });
  await sleep(1800);
  out.fromSuggestDXB = await sugg();
  await page.screenshot({ path: path.join(OUT, 'screens', '03b-airport-suggest-dxb.png') });
  await page.keyboard.press('Escape');
  await sleep(500);

  // To field: click and type 'sin'
  const toInput = page.locator('#auto-complete-wrapper input').nth(1);
  await toInput.click();
  await toInput.fill('');
  await toInput.type('sin', { delay: 90 });
  await sleep(1800);
  out.toSuggestSin = await sugg();
  await page.screenshot({ path: path.join(OUT, 'screens', '03c-airport-suggest-to.png') });
  await page.keyboard.press('Escape');
  await sleep(500);

  // ---------- Traveller popover ----------
  const travBtn = page.locator('#traveller-count-button');
  await travBtn.click();
  await sleep(800);
  out.travellerPopover = await page.evaluate(() => {
    const pop = Array.from(document.querySelectorAll('.MuiPopover-paper, .MuiPopper-root, [role=dialog], .MuiPaper-root'))
      .filter(e => e.getBoundingClientRect().width > 100 && /Traveller|Adult|Child|Infant|Class|Economy/i.test(e.innerText));
    const el = pop.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
    if (!el) return { found: false, texts: Array.from(document.querySelectorAll('.MuiPopper-root')).map(e => e.innerText) };
    return {
      found: true, text: el.innerText,
      controls: Array.from(el.querySelectorAll('button, [role=button], input, li, [role=radio]')).map(b => ({
        tag: b.tagName, text: (b.innerText || '').trim().slice(0, 40), aria: b.getAttribute('aria-label'),
        disabled: b.disabled || b.getAttribute('aria-disabled'),
      })),
      html: el.outerHTML.slice(0, 4000),
    };
  });
  await page.screenshot({ path: path.join(OUT, 'screens', '04-traveller-popover.png') });
  await page.keyboard.press('Escape');
  await sleep(600);

  // ---------- Date picker ----------
  // click on the departure date block: find by text "December"
  try {
    await page.getByText('December', { exact: true }).first().click();
    await sleep(1200);
  } catch (e) { out.dateClickErr = e.message; }
  out.datePicker = await page.evaluate(() => {
    const pops = Array.from(document.querySelectorAll('.MuiPopover-paper, .MuiPopper-root, .MuiDialog-root, [role=dialog]'));
    const el = pops.filter(e => e.getBoundingClientRect().width > 100).sort((a, b) => b.innerText.length - a.innerText.length)[0];
    return el ? { text: el.innerText.slice(0, 3000), html: el.outerHTML.slice(0, 2500) } : null;
  });
  await page.screenshot({ path: path.join(OUT, 'screens', '05-datepicker.png') });
  await page.keyboard.press('Escape');
  await sleep(600);

  // ---------- Multi City ----------
  try {
    await page.locator('label:has-text("Multi City")').click();
    await sleep(1200);
    out.multiCity = await page.evaluate(() => {
      const w = document.querySelector('.search-panel-wrapper');
      return w ? w.innerText.slice(0, 1500) : null;
    });
    await page.screenshot({ path: path.join(OUT, 'screens', '06-multicity.png') });
  } catch (e) { out.multiCityErr = e.message; }

  // ---------- One way / round trip toggle (check return field hidden) ----------
  try {
    await page.locator('label:has-text("One Way")').click();
    await sleep(900);
    out.oneWayText = await page.evaluate(() => (document.querySelector('.search-panel-wrapper') || document.body).innerText.slice(0, 800));
    await page.screenshot({ path: path.join(OUT, 'screens', '06b-oneway.png') });
  } catch (e) { out.oneWayErr = e.message; }

  fs.writeFileSync(path.join(OUT, 'data', 'home-widget-deep.json'), JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(OUT, 'data', 'home-api-responses-widget.json'), JSON.stringify(apiLog, null, 2));
  console.log('tabs', out.tabs.length, 'trav', out.travellerPopover && out.travellerPopover.found, 'apiResp', apiLog.length);
  await browser.close();
})();
