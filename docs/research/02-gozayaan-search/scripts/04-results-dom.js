const { launch, attachNet, shot, sleep, ROOT, UA } = require('./lib');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: UA, locale: 'en-US' });
  const page = await ctx.newPage();
  attachNet(page, 'results-dom');
  await page.goto('https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20', { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 25; i++) { await sleep(1000); const n = await page.evaluate(() => document.querySelectorAll('.flight-card-container').length); if (n > 0) break; }
  await sleep(2500);
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-domestic.html'), await page.content());
  await shot(page, '08-results-domestic-desktop-top.png');

  const data = await page.evaluate(() => {
    const pick = (sel) => { const e = document.querySelector(sel); return e ? e.outerHTML.slice(0, 16000) : null; };
    const pickAllText = (sel) => [...document.querySelectorAll(sel)].map(e => (e.innerText || '').trim()).filter(Boolean).slice(0, 40);
    const styles = {};
    const grab = (label, sel) => {
      const e = document.querySelector(sel); if (!e) return;
      const s = getComputedStyle(e); const r = e.getBoundingClientRect();
      styles[label] = { font: s.fontFamily, size: s.fontSize, weight: s.fontWeight, color: s.color, bg: s.backgroundColor, radius: s.borderRadius, border: s.borderColor, w: Math.round(r.width), h: Math.round(r.height) };
    };
    grab('body', 'body'); grab('header', '#brand-header'); grab('searchBtn', 'button.search-btn');
    grab('card', '.flight-card, .flight-card-container'); grab('airline', '.airline-name'); grab('price', '.price-text');
    grab('filterGroup', '.filter-group'); grab('sort', '.sort-selector'); grab('cta', '.select-flight-btn, select-flight-btn');
    const colors = {};
    document.querySelectorAll('*').forEach(e => { const s = getComputedStyle(e); [s.color, s.backgroundColor].forEach(c => { if (c && c !== 'rgba(0, 0, 0, 0)') colors[c] = (colors[c] || 0) + 1; }); });
    const topColors = Object.entries(colors).sort((a, b) => b[1] - a[1]).slice(0, 25);
    const fonts = {};
    document.querySelectorAll('*').forEach(e => { const f = getComputedStyle(e).fontFamily; fonts[f] = (fonts[f] || 0) + 1; });
    return {
      cards: document.querySelectorAll('.flight-card-container').length,
      firstCardHtml: pick('.flight-card-container'),
      firstCardText: (document.querySelector('.flight-card-container') || {}).innerText,
      filterHtml: pick('.flight-wrapper, .flight-filter-container, .flight-filter') || pick('.filters'),
      sortHtml: pick('.sort-selector') || pick('.sorting-checkbox-wrapper'),
      summaryHtml: pick('.flight-summary') || pick('.filter-overview'),
      fareCalendarHtml: pick('.fare-overview-calendar') || pick('.fare-carousel-wrapper'),
      bodyText: document.body.innerText.slice(0, 8000),
      buttons: [...document.querySelectorAll('button, [role=button], a.btn')].map(e => (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 80)).filter(Boolean).slice(0, 80),
      inputs: [...document.querySelectorAll('input, select')].map(e => ({ type: e.type, value: e.value, placeholder: e.placeholder, cls: String(e.className).slice(0, 60) })),
      styles, topColors, fonts,
    };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-domestic-structure.json'), JSON.stringify(data, null, 2));
  console.log('CARDS', data.cards);
  console.log('STYLES', JSON.stringify(data.styles, null, 1));
  console.log('TOPCOLORS', JSON.stringify(data.topColors.slice(0, 15)));
  console.log('FONTS', JSON.stringify(data.fonts));
  console.log('BUTTONS', JSON.stringify(data.buttons));
  console.log('INPUTS', JSON.stringify(data.inputs));
  console.log('CARD TEXT:\n' + data.firstCardText);
  console.log('CARD HTML:\n' + (data.firstCardHtml || '').slice(0, 6000));
  await browser.close();
})();
