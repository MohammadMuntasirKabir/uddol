const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');

async function pickDate(page, dayStr) {
  // Assumes datepicker is open on Jan/Feb 2027
  const ok = await page.evaluate((d) => {
    const cal = document.querySelector('.datepicker .calendar.left');
    if (!cal) return false;
    const days = [...cal.querySelectorAll('.month .day')];
    for (const el of days) {
      const t = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
      if (t === d && !el.classList.contains('disabled')) { el.click(); return true; }
    }
    return false;
  }, dayStr);
  return ok;
}

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  const net = attachNet(page, 'domestic');

  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  const cookieBtn = page.locator('button:has-text("I Understand")').first();
  if (await cookieBtn.count()) await cookieBtn.click().catch(()=>{});
  await sleep(400);

  // open date picker
  await page.locator('.box.date.depart').first().click();
  await sleep(900);
  const picked = await pickDate(page, '20');
  console.log('DATE PICKED', picked);
  await sleep(700);
  await shot(page, '03-home-date-selected.png');

  // click Search
  const urlBefore = page.url();
  const searchBtn = page.locator('button.search-btn').first();
  console.log('SEARCH BTN', await searchBtn.count(), await searchBtn.innerText().catch(()=>''));
  await searchBtn.click();

  // quick loading screenshots
  await sleep(350);
  await shot(page, '04-results-loading-350ms.png');
  await sleep(900);
  await shot(page, '05-results-loading-1250ms.png');

  // wait for URL to change
  try {
    await page.waitForFunction((u) => location.href !== u, urlBefore, { timeout: 20000 });
  } catch (e) { console.log('URL did not change quickly'); }
  console.log('URL AFTER SEARCH', page.url());

  // wait for results network / cards
  let cards = 0;
  for (let i = 0; i < 30; i++) {
    await sleep(1000);
    cards = await page.evaluate(() => document.querySelectorAll('[class*=flight-card], [class*=FlightCard], [class*=result-card], [class*=flightCard]').length);
    if (cards > 0) break;
  }
  console.log('CARDS', cards, 'URL', page.url());
  await sleep(2500);
  await shot(page, '06-results-domestic-desktop.png');
  // scroll a bit for a second screenshot
  await page.evaluate(() => window.scrollBy(0, 600));
  await sleep(800);
  await shot(page, '07-results-domestic-desktop-scrolled.png');
  await page.evaluate(() => window.scrollTo(0, 0));

  const dump = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const body = (document.body.innerText || '');
    // class frequency for card-ish elements
    const classCounts = {};
    document.querySelectorAll('*').forEach(e => { if (typeof e.className === 'string' && e.className) e.className.split(/\s+/).forEach(c => { if (/card|flight|result|filter|sort|fare|price|airline/i.test(c)) classCounts[c] = (classCounts[c]||0)+1; }); });
    const topClasses = Object.entries(classCounts).sort((a,b)=>b[1]-a[1]).slice(0, 80);
    return {
      url: location.href,
      title: document.title,
      bodyText: body.slice(0, 12000),
      topClasses,
      mainHtml: (document.querySelector('main, #__layout, #__nuxt') || document.body).innerHTML.slice(0, 60000),
    };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-domestic-dom.json'), JSON.stringify(dump, null, 2));
  console.log('BODY TEXT HEAD:\n' + dump.bodyText.slice(0, 3000));
  console.log('TOP CLASSES', JSON.stringify(dump.topClasses));

  // dump network summary
  const lines = fs.readFileSync(path.join(ROOT, 'raw', 'network-domestic.jsonl'), 'utf8').trim().split('\n').map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  console.log('XHR/FETCH CALLS:');
  for (const e of lines) {
    if (e.url && /gozayaan|flybooking|search|flight/i.test(e.url) && !/cdn-cgi|segment|google|doubleclick|adjust|vmax|hotjar|datadog|mixpanel/i.test(e.url)) {
      console.log(e.status, e.method, e.url.slice(0, 220), '| bytes', e.responseBytes);
    }
  }
  await browser.close();
})();
