// ShareTrip home: interactive exploration of the flight search widget (desktop).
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
  page.on('request', r => {
    if (r.url().includes('api.sharetrip.net') || r.url().includes('/api/')) {
      apiLog.push({ method: r.method(), url: r.url(), body: r.postData() });
    }
  });
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(3500);
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

  const out = {};

  // ---- tabs in widget ----
  out.tabs = await page.evaluate(() => Array.from(document.querySelectorAll('[role=tab]')).map(t => ({
    text: t.innerText.trim().replace(/\s+/g, ' '), selected: t.getAttribute('aria-selected'),
  })));

  // ---- full text of the search card area (first 700px below header) ----
  out.flightWidgetText = await page.evaluate(() => {
    const card = document.querySelector('[role=tablist]')?.closest('div[class*=MuiPaper], div[class*=Paper], div');
    return document.body.innerText.slice(0, 1200);
  });

  // ---- click through each widget tab and capture form fields ----
  const tabs = await page.$$('[role=tab]');
  out.tabForms = {};
  for (let i = 0; i < tabs.length; i++) {
    const label = (await tabs[i].innerText()).trim().split('\n')[0];
    try {
      await tabs[i].click();
      await sleep(900);
      // get the form area below the tablist
      const formInfo = await page.evaluate(() => {
        const tablist = document.querySelector('[role=tablist]');
        if (!tablist) return null;
        // find nearest common ancestor that also contains inputs/buttons
        let root = tablist.parentElement;
        for (let k = 0; k < 4 && root; k++) {
          if (root.querySelector('input, button[type=submit], [role=combobox]')) break;
          root = root.parentElement;
        }
        if (!root) return null;
        const els = root.querySelectorAll('input, textarea, select, [role=combobox], button, [role=radio], label, p');
        const items = [];
        for (const el of els) {
          if (tablist.contains(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue;
          const c = getComputedStyle(el);
          items.push({
            tag: el.tagName, role: el.getAttribute('role'), type: el.getAttribute('type'),
            name: el.getAttribute('name'), id: el.id, placeholder: el.getAttribute('placeholder'),
            aria: el.getAttribute('aria-label'), text: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 80),
            cls: (el.className && el.className.toString ? el.className.toString() : '').slice(0, 80),
            value: el.value !== undefined ? el.value : undefined,
            bg: c.backgroundColor, color: c.color, fs: c.fontSize, radius: c.borderRadius, visible: c.visibility,
          });
        }
        // dedupe text-y elements
        const seen = new Set(); const ded = [];
        for (const it of items) {
          const k = JSON.stringify(it);
          if (seen.has(k)) continue; seen.add(k);
          ded.push(it);
        }
        return ded.filter(x => x.tag === 'INPUT' || x.tag === 'BUTTON' || x.role === 'combobox' || x.tag === 'LABEL' || x.tag === 'P' || x.tag === 'TEXTAREA' || x.tag === 'SELECT').slice(0, 80);
      });
      out.tabForms[label] = formInfo;
      if (['Flight', 'Hotel', 'Holiday', 'Visa', 'eSIM', 'Umrah'].includes(label)) {
        await page.screenshot({ path: path.join(OUT, 'screens', `02-tab-${label.toLowerCase()}-desktop.png`) });
      }
    } catch (e) { out.tabForms[label] = 'ERR ' + e.message; }
  }

  fs.writeFileSync(path.join(OUT, 'data', 'home-widget-tabs-explore.json'), JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(OUT, 'data', 'home-api-log-widget.json'), JSON.stringify(apiLog, null, 2));
  console.log('tabs', out.tabs.length, 'forms', Object.keys(out.tabForms).length, 'api', apiLog.length);
  await browser.close();
})();
