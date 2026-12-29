// Hero tabs: Hotel, Tour, Visa — dump form structure, defaults, screenshots
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home';
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  const out = {};
  for (const tab of ['Hotel', 'Tour', 'Visa']) {
    await page.locator(`.search-type-tab:has-text("${tab}")`).click({ timeout: 5000 }).catch((e) => out[tab + 'Err'] = e.message);
    await page.waitForTimeout(2500);
    out[tab] = await page.evaluate(() => {
      const sb = document.querySelector('#searchbar');
      const active = document.querySelector('.search-type-tab.active');
      const form = sb ? [...sb.children].filter((c) => !c.classList.contains('search-type')) : [];
      return {
        url: location.href,
        activeTab: active ? active.innerText.trim() : null,
        tabs: [...document.querySelectorAll('.search-type-tab')].map((t) => t.innerText.replace(/\s+/g, ' ').trim()),
        bodyText: sb ? sb.innerText.replace(/\s+/g, ' ').trim().slice(0, 1200) : null,
        formHTML: form.map((f) => f.outerHTML).join('\n').slice(0, 20000),
        inputs: [...document.querySelectorAll('#searchbar input, #searchbar select, #searchbar textarea')].map((i) => ({ tag: i.tagName, type: i.type, name: i.name, id: i.id, placeholder: i.placeholder, value: i.value, cls: (i.className || '').toString().slice(0, 60) })),
        buttons: [...document.querySelectorAll('#searchbar button')].map((b) => ({ text: b.innerText.replace(/\s+/g, ' ').trim().slice(0, 60), cls: (b.className || '').toString().slice(0, 60) })),
        boxes: [...document.querySelectorAll('#searchbar .box, #searchbar [class*="field"], #searchbar [class*="input"]')].slice(0, 30).map((b) => ({ cls: (b.className || '').toString().slice(0, 70), text: b.innerText.replace(/\s+/g, ' ').trim().slice(0, 80) })),
      };
    });
    await page.screenshot({ path: path.join(OUT, `screens/raw/d-tab-${tab.toLowerCase()}.png`) });
  }
  // Visa further: inspect checkboxes/selects & any dropdown triggers
  await page.locator('.search-type-tab:has-text("Visa")').click();
  await page.waitForTimeout(1000);
  out.visaExtra = await page.evaluate(() => {
    const sb = document.querySelector('#searchbar');
    return {
      selects: [...sb.querySelectorAll('select')].map((s) => ({ name: s.name, opts: [...s.options].slice(0, 15).map((o) => o.text) })),
      labels: [...sb.querySelectorAll('label')].map((l) => l.innerText.replace(/\s+/g, ' ').trim()).slice(0, 30),
      text: sb.innerText.replace(/\s+/g, ' ').trim().slice(0, 1500),
    };
  });
  fs.writeFileSync(path.join(OUT, 'data/hero-tabs.json'), JSON.stringify(out, null, 1));
  for (const k of ['Hotel', 'Tour', 'Visa']) {
    console.log('\n==== ' + k, '====');
    console.log('ACTIVE', out[k]?.activeTab, 'TABS', out[k]?.tabs);
    console.log('TEXT:', out[k]?.bodyText);
    console.log('INPUTS:', JSON.stringify(out[k]?.inputs));
    console.log('BUTTONS:', JSON.stringify(out[k]?.buttons));
    console.log('BOXES:', JSON.stringify(out[k]?.boxes));
  }
  console.log('\nVISA EXTRA', JSON.stringify(out.visaExtra));
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
