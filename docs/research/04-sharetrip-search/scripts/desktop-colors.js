const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext } = require('./lib');

(async () => {
  const url = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-domestic.txt'), 'utf8').trim();
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  let n = 0;
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(2000);
    n = await page.evaluate(() => [...document.querySelectorAll('a')].filter(a => a.innerText.trim() === 'Select').length);
    if (n > 0) break;
  }
  console.log('select anchors', n);
  await page.waitForTimeout(2500);
  const out = await page.evaluate(() => {
    const pick = (el, props) => { if (!el) return null; const s = getComputedStyle(el); const o = {}; for (const p of props) o[p] = s[p]; const r = el.getBoundingClientRect(); o.rect = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; return o; };
    const sel = [...document.querySelectorAll('a')].find(e => e.innerText.trim() === 'Select');
    const chain = [];
    if (sel) {
      let x = sel;
      for (let i = 0; i < 8 && x; i++) {
        chain.push({ tag: x.tagName, cls: (x.className || '').toString().slice(0, 70), bg: getComputedStyle(x).backgroundColor, radius: getComputedStyle(x).borderRadius, h: Math.round(x.getBoundingClientRect().height), w: Math.round(x.getBoundingClientRect().width) });
        x = x.parentElement;
      }
    }
    let card = null;
    if (sel) { let x = sel; for (let i = 0; i < 10 && x.parentElement; i++) { x = x.parentElement; const r = x.getBoundingClientRect(); if (r.width > 700 && r.height > 120) { card = x; break; } } }
    const tabs = [...document.querySelectorAll('[role=tab]')].filter(t => t.getBoundingClientRect().width > 0);
    const activeSort = tabs.find(t => /Cheapest|Earliest|Fastest/.test(t.innerText) && t.getAttribute('aria-selected') === 'true');
    const price = document.querySelector('h4');
    const priceParents = [];
    if (price) { let x = price; for (let i = 0; i < 5 && x; i++) { priceParents.push({ tag: x.tagName, cls: (x.className || '').toString().slice(0, 60), bg: getComputedStyle(x).backgroundColor, radius: getComputedStyle(x).borderRadius, fontSize: getComputedStyle(x).fontSize, fontWeight: getComputedStyle(x).fontWeight, color: getComputedStyle(x).color, text: (x.innerText || '').slice(0, 30) }); x = x.parentElement; } }
    const findText = (txt) => [...document.querySelectorAll('span,p,div')].filter(e => e.childElementCount === 0 && e.textContent.trim() === txt)[0];
    const partRef = findText('Partially Refundable');
    const payLater = findText('Pay Later');
    const timer = [...document.querySelectorAll('*')].find(e => e.childElementCount === 0 && /^\d{2}:\d{2}$/.test(e.textContent.trim()));
    const modify = [...document.querySelectorAll('button')].find(b => b.innerText.trim() === 'Modify');
    const bgCandidates = {};
    [...document.querySelectorAll('div')].forEach(e => { const r = e.getBoundingClientRect(); if (r.width >= 1400 && r.height > 300) { const c = getComputedStyle(e).backgroundColor; const k = c + ' h' + Math.round(r.height); bgCandidates[k] = (bgCandidates[k] || 0) + 1; } });
    return {
      select: pick(sel, ['backgroundColor', 'color', 'borderRadius', 'fontSize', 'fontWeight', 'padding', 'height', 'display']),
      selectChain: chain,
      card: pick(card, ['backgroundColor', 'borderRadius', 'boxShadow', 'border']),
      activeSort: pick(activeSort, ['backgroundColor', 'color', 'fontSize', 'fontWeight', 'borderRadius', 'height']),
      price: pick(price, ['fontSize', 'fontWeight', 'color', 'fontFamily']),
      priceParents,
      partRef: pick(partRef, ['color', 'backgroundColor', 'fontSize', 'fontWeight', 'borderRadius', 'padding']),
      partRefParent: partRef ? pick(partRef.parentElement, ['backgroundColor', 'borderRadius', 'color']) : null,
      payLater: pick(payLater, ['color', 'backgroundColor', 'fontSize', 'fontWeight', 'borderRadius', 'padding']),
      payLaterParent: payLater ? pick(payLater.parentElement, ['backgroundColor', 'borderRadius', 'color']) : null,
      timer: pick(timer, ['color', 'fontSize', 'fontWeight']),
      modify: pick(modify, ['backgroundColor', 'color', 'borderRadius', 'fontSize', 'fontWeight', 'height']),
      bgCandidates,
      fontBody: getComputedStyle(document.body).fontFamily,
    };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'desktop-colors.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 1).slice(0, 4500));
  await browser.close();
})();
