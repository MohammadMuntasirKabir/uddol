const fs = require('fs');
const path = require('path');
const { ROOT, launch, attachNetLogger, shot, newContext } = require('./lib');

(async () => {
  const domRes = fs.readFileSync(path.join(ROOT, 'raw', 'results-url-domestic.txt'), 'utf8').trim();
  const browser = await launch();

  // ---------- mobile
  const mctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    locale: 'en-US', timezoneId: 'Asia/Dhaka',
  });
  const mp = await mctx.newPage();
  await mp.goto(domRes, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mp.waitForTimeout(9000);
  await mp.getByText('All Filters', { exact: true }).first().click();
  await mp.waitForTimeout(1800);
  await shot(mp, '33-mobile-filter-sheet.png');
  const sheet = await mp.evaluate(() => {
    const cands = [...document.querySelectorAll('[role=dialog], .MuiDrawer-paper, .MuiModal-root, .MuiPaper-root')].filter(e => e.getBoundingClientRect().width > 250 && e.getBoundingClientRect().height > 300);
    const s = cands.map(e => ({ cls: (e.className || '').toString().slice(0, 80), text: e.innerText.slice(0, 1800) }));
    return s.slice(-3);
  });
  console.log('MOBILE SHEET:', JSON.stringify(sheet, null, 1).slice(0, 3000));
  fs.writeFileSync(path.join(ROOT, 'raw', 'mobile-filter-sheet.json'), JSON.stringify(sheet, null, 2));
  const mcolors = await mp.evaluate(() => {
    const pick = (el, props) => { if (!el) return null; const s = getComputedStyle(el); const o = {}; for (const p of props) o[p] = s[p]; const r = el.getBoundingClientRect(); o.rect = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; return o; };
    const sel = [...document.querySelectorAll('a,button')].find(e => /^Select/.test(e.innerText.trim()));
    const activeSort = [...document.querySelectorAll('[role=tab]')].find(e => e.getAttribute('aria-selected') === 'true');
    const blueBar = [...document.querySelectorAll('div')].find(e => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return r.y < 120 && r.width > 350 && /rgb\(24, 130, 255\)|rgb\(0, 100/.test(s.backgroundColor); });
    const orangeBar = [...document.querySelectorAll('div')].find(e => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return r.y > 50 && r.y < 160 && r.width > 350 && s.backgroundColor.includes('rgb(255') ; });
    const card = sel ? sel.closest('div[class*=MuiPaper], div[class*=Card]') : null;
    return {
      select: pick(sel, ['backgroundColor', 'color', 'borderRadius', 'fontSize', 'fontWeight', 'padding']),
      activeSort: pick(activeSort, ['backgroundColor', 'color', 'borderRadius', 'fontSize', 'fontWeight']),
      blueBar: blueBar ? pick(blueBar, ['backgroundColor', 'height']) : null,
      orangeBar: orangeBar ? pick(orangeBar, ['backgroundColor', 'height']) : null,
      card: pick(card, ['backgroundColor', 'borderRadius', 'boxShadow', 'border']),
    };
  });
  console.log('MOBILE COLORS', JSON.stringify(mcolors, null, 1));
  await mctx.close();

  // ---------- desktop
  const dctx = await newContext(browser, { width: 1440, height: 900 });
  const dp = await dctx.newPage();
  await dp.goto(domRes, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await dp.waitForTimeout(9000);
  const dcolors = await dp.evaluate(() => {
    const pick = (el, props) => { if (!el) return null; const s = getComputedStyle(el); const o = {}; for (const p of props) o[p] = s[p]; const r = el.getBoundingClientRect(); o.rect = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; return o; };
    const sel = [...document.querySelectorAll('a,button')].find(e => /^Select/.test(e.innerText.trim()));
    const activeSort = [...document.querySelectorAll('[role=tab]')].find(e => e.getAttribute('aria-selected') === 'true');
    // price box: ancestor with light blue bg
    let box = sel, priceBox = null;
    for (let i = 0; i < 8 && box; i++) { const s = getComputedStyle(box); if (/rgb\((2[0-9]{2}), (2[0-9]{2}), 255\)/.test(s.backgroundColor) || s.backgroundColor === 'rgb(240, 246, 255)') { priceBox = box; break; } box = box.parentElement; }
    const header = document.querySelector('header') || [...document.querySelectorAll('div')].find(e => { const r = e.getBoundingClientRect(); return r.y === 0 && r.height > 40 && r.height < 100 && r.width > 1000; });
    const card = sel ? (() => { let n = sel; for (let i = 0; i < 10 && n.parentElement; i++) { n = n.parentElement; const r = n.getBoundingClientRect(); if (r.width > 700 && r.height > 100) break; } return n; })() : null;
    return {
      select: pick(sel, ['backgroundColor', 'color', 'borderRadius', 'fontSize', 'fontWeight', 'padding']),
      activeSort: pick(activeSort, ['backgroundColor', 'color', 'borderRadius', 'fontSize', 'fontWeight']),
      priceBox: pick(priceBox, ['backgroundColor', 'borderRadius']),
      header: pick(header, ['backgroundColor', 'height', 'boxShadow']),
      card: pick(card, ['backgroundColor', 'borderRadius', 'boxShadow', 'border']),
      breadcrumbBar: pick(document.querySelector('#search-label-container')?.closest('.MuiBox-root') || null, ['backgroundColor']),
      bodyBg: getComputedStyle(document.body).backgroundColor,
      htmlBg: getComputedStyle(document.documentElement).backgroundColor,
      fontBody: getComputedStyle(document.body).fontFamily,
      mainBg: (() => { const main = [...document.querySelectorAll('div')].find(e => { const r = e.getBoundingClientRect(); return r.width > 1300 && r.height > 500; }); return main ? getComputedStyle(main).backgroundColor : null; })(),
    };
  });
  console.log('DESKTOP COLORS', JSON.stringify(dcolors, null, 1));
  fs.writeFileSync(path.join(ROOT, 'raw', 'color-samples.json'), JSON.stringify({ mobile: mcolors, desktop: dcolors }, null, 2));

  // landing search button desktop color
  await dp.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await dp.waitForTimeout(4500);
  const landing = await dp.evaluate(() => {
    const pick = (el, props) => { if (!el) return null; const s = getComputedStyle(el); const o = {}; for (const p of props) o[p] = s[p]; const r = el.getBoundingClientRect(); o.rect = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; return o; };
    const bottles = [...document.querySelectorAll('button.MuiButton-contained')];
    const search = bottles.find(b => b.getBoundingClientRect().width <= 60 && b.getBoundingClientRect().height >= 50);
    const modifyLike = bottles.filter(b => b.getBoundingClientRect().height === 40);
    const hero = [...document.querySelectorAll('div')].find(e => { const r = e.getBoundingClientRect(); return r.height > 150 && r.width > 1000 && getComputedStyle(e).backgroundImage !== 'none'; });
    return { search: pick(search, ['backgroundColor', 'color', 'borderRadius', 'height', 'width']), contained: bottles.slice(0, 5).map(b => ({ text: b.innerText.slice(0, 30), ...pick(b, ['backgroundColor', 'color', 'borderRadius']) })), hero: hero ? { h: hero.getBoundingClientRect().height, bg: getComputedStyle(hero).backgroundImage.slice(0, 160) } : null };
  });
  console.log('LANDING COLORS', JSON.stringify(landing, null, 1));
  await dctx.close();
  await browser.close();
})();
