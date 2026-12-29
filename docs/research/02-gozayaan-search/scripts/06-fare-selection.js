const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');
const URL0 = 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20';

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'fare');
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 25; i++) { await sleep(1000); if (await page.locator('.flight-card-container').count() > 0) break; }
  await sleep(2000);
  const cb = page.locator('button:has-text("I Understand")').first();
  if (await cb.count()) await cb.click().catch(() => {});
  await sleep(600);
  await shot(page, '13-results-domestic-clean.png');

  // Expand first card fares
  const firstBtn = page.locator('.flight-card-container .select-flight-btn').first();
  console.log('BTN TEXT BEFORE', await firstBtn.innerText());
  await firstBtn.click();
  await sleep(3000);
  await shot(page, '14-fare-selection-desktop.png');

  const fareState = await page.evaluate(() => {
    const card = document.querySelector('.flight-card-container');
    const c = card ? card.cloneNode(true) : null;
    return {
      url: location.href,
      btnText: card ? card.querySelector('.select-flight-btn')?.innerText : null,
      cardText: card ? card.innerText : null,
      cardHtml: card ? card.outerHTML.slice(0, 22000) : null,
      fareItems: [...document.querySelectorAll('.fare-container .fare, .fare-item, [class*=fare-item], [class*=fare-family]')].slice(0, 10).map(e => ({ cls: e.className, text: (e.innerText || '').trim().slice(0, 500), html: e.outerHTML.slice(0, 1200) })),
      allButtons: [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => ({ t: (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60), cls: b.className.slice(0, 80) })).slice(0, 60),
    };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'fare-selection-dom.json'), JSON.stringify(fareState, null, 2));
  console.log('URL', fareState.url);
  console.log('BTN AFTER', fareState.btnText);
  console.log('CARD TEXT:\n', fareState.cardText);
  console.log('FARE ITEMS', JSON.stringify(fareState.fareItems.map(f => ({ cls: f.cls, text: f.text })), null, 1).slice(0, 4000));
  console.log('BUTTONS', JSON.stringify(fareState.allButtons));

  // Network calls for fares
  const calls = fs.readFileSync(path.join(ROOT, 'raw', 'network-fare.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(e => e.url && /gozayaan\.com\/api|fares/.test(e.url));
  for (const c of calls) console.log('CALL', c.status, c.method, c.url.slice(0, 160), '| req', (c.postData || '').slice(0, 400), '| resp', (c.responseSnippet || '').slice(0, 400).replace(/\n/g, ' '));

  // Click the first fare Select / Book button inside expanded card
  const selectSel = '.flight-card-container .fare-container button, .flight-card-container .fare-container .select-btn, .flight-card-container .fare-container .btn';
  const fareBtns = await page.locator(selectSel).all();
  console.log('FARE BTN COUNT', fareBtns.length);
  for (let i = 0; i < Math.min(fareBtns.length, 8); i++) {
    const t = (await fareBtns[i].innerText().catch(() => '')).trim();
    console.log('  btn', i, JSON.stringify(t), await fareBtns[i].getAttribute('class'));
  }
  // pick a button that says Select or Book
  let chosen = null;
  for (const b of fareBtns) {
    const t = (await b.innerText().catch(() => '')).trim().toLowerCase();
    if (/select|book|choose/.test(t)) { chosen = b; break; }
  }
  if (!chosen && fareBtns.length) chosen = fareBtns[fareBtns.length - 1];
  if (chosen) {
    console.log('CLICKING FARE CTA:', await chosen.innerText().catch(() => ''));
    await chosen.scrollIntoViewIfNeeded().catch(() => {});
    await chosen.click();
    await sleep(5000);
    console.log('URL AFTER CTA', page.url());
    await shot(page, '15-after-fare-cta-desktop.png');
    const after = await page.evaluate(() => ({
      url: location.href,
      title: document.title,
      bodyText: document.body.innerText.slice(0, 5000),
      inputs: [...document.querySelectorAll('input, select, textarea, button')].filter(e => e.offsetParent).map(e => ({ tag: e.tagName, type: e.type || '', name: e.name || '', ph: e.placeholder || '', text: (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50), cls: String(e.className).slice(0, 50) })).slice(0, 80),
      dialogs: [...document.querySelectorAll('[role=dialog], .modal, [class*=modal]')].filter(e => e.offsetParent).map(e => (e.innerText || '').slice(0, 800)),
    }));
    fs.writeFileSync(path.join(ROOT, 'raw', 'after-fare-cta-dom.json'), JSON.stringify(after, null, 2));
    console.log('AFTER URL', after.url, 'TITLE', after.title);
    console.log('AFTER BODY:\n', after.bodyText.slice(0, 2500));
    console.log('AFTER INPUTS', JSON.stringify(after.inputs));
    console.log('DIALOGS', JSON.stringify(after.dialogs));
  }
  await browser.close();
})();
