const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

(async () => {
  const url = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-domestic.txt'), 'utf8').trim();
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-results-inspect.json'), { interesting: /api\.sharetrip\.net\/api\/v[12]\/flight/i });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(9000);
  await shot(page, '08-results-domestic-desktop.png');

  const info = await page.evaluate(() => {
    const cs = (el) => el ? getComputedStyle(el) : null;
    const pick = (el, props) => { const s = cs(el); if (!s) return null; const o = {}; for (const p of props) o[p] = s[p]; return o; };
    const first = (sel) => document.querySelector(sel);
    const buttons = [...document.querySelectorAll('button')];
    const activeTab = buttons.find(b => b.getAttribute('role') === 'tab' && b.getAttribute('aria-selected') === 'true');
    const contained = buttons.filter(b => /MuiButton-contained/.test(b.className) && b.innerText.trim());
    const checkboxes = [...document.querySelectorAll('input[type=checkbox]')].map(i => ({
      name: i.name, value: i.value, checked: i.checked, aria: i.getAttribute('aria-label'),
      label: (i.closest('label')?.innerText || i.parentElement?.parentElement?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 80),
    }));
    const radios = [...document.querySelectorAll('input[type=radio]')].map(i => ({ name: i.name, value: i.value, checked: i.checked, label: (i.closest('label')?.innerText || '').trim().slice(0, 60) }));
    const styleSamples = {
      body: pick(document.body, ['backgroundColor', 'fontFamily', 'color', 'fontSize']),
      header: pick(first('header'), ['backgroundColor', 'height', 'boxShadow']),
      activeTab: pick(activeTab, ['backgroundColor', 'color', 'borderRadius', 'fontFamily', 'fontSize', 'fontWeight']),
      primaryBtn: pick(contained[0], ['backgroundColor', 'color', 'borderRadius', 'fontSize', 'fontWeight', 'height']),
      card: pick(first('[class*=FlightCard],[class*=flightCard],[class*=card]'), ['backgroundColor', 'borderRadius', 'boxShadow', 'border']),
      logoText: pick(first('header svg, header img'), ['width', 'height']),
      htmlFont: getComputedStyle(document.documentElement).fontFamily,
    };
    const links = [...document.querySelectorAll('a')].map(a => ({ text: (a.innerText || '').trim().slice(0, 50), href: a.getAttribute('href') })).filter(a => a.text || a.href).slice(0, 40);
    return {
      checkboxes, radios, styleSamples, links,
      html: document.body.outerHTML,
      cardCount: document.querySelectorAll('[class*=FlightCard], [class*=flight-card], [class*=FlightListCard]').length,
      bodyClass: document.body.className,
    };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-inspect.json'), JSON.stringify({ ...info, html: undefined }, null, 2));
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-body.html'), info.html);
  console.log('STYLES', JSON.stringify(info.styleSamples, null, 1));
  console.log('CHECKBOXES', JSON.stringify(info.checkboxes, null, 1));
  console.log('RADIOS', JSON.stringify(info.radios, null, 1));
  console.log('LINKS', JSON.stringify(info.links, null, 1).slice(0, 1500));
  console.log('cardCount', info.cardCount, 'bodyClass', info.bodyClass.slice(0, 120));

  // open first View Detail
  const vd = page.getByText('View Detail', { exact: true }).first();
  console.log('viewDetail count', await vd.count());
  if (await vd.count()) {
    await vd.click();
    await page.waitForTimeout(2500);
    await shot(page, '09-card-detail-expanded-desktop.png');
    const detail = await page.evaluate(() => {
      const acc = [...document.querySelectorAll('[class*=MuiAccordionDetails-root], [class*=MuiCollapse-root]')].filter(e => e.getBoundingClientRect().height > 0);
      return acc.map(a => a.innerText.slice(0, 3000)).slice(0, 3);
    });
    console.log('DETAIL PANELS:', JSON.stringify(detail, null, 1).slice(0, 4000));
    fs.writeFileSync(path.join(ROOT, 'raw', 'card-detail.json'), JSON.stringify(detail, null, 2));
  }
  net.save();
  for (const r of net.records) console.log(r.method, r.status, r.url.slice(0, 180), '|', (r.postData || '').slice(0, 200));
  await browser.close();
})();
