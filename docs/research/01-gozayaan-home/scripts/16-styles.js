// Visual identity: computed styles, palette, fonts, radii, shadows, buttons, logo
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  const out = await page.evaluate(() => {
    const cs = (el, props) => {
      if (!el) return null;
      const c = getComputedStyle(el);
      const o = {};
      for (const p of props) o[p] = c[p];
      o.__cls = (el.className && el.className.toString ? el.className.toString() : '').slice(0, 70);
      o.__text = (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      return o;
    };
    const common = ['color', 'backgroundColor', 'backgroundImage', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'borderRadius', 'border', 'borderColor', 'boxShadow', 'padding', 'height', 'width', 'textTransform'];
    const q = (s) => document.querySelector(s);
    const res = {};
    res.cssVars = {};
    const rootStyle = getComputedStyle(document.documentElement);
    const sheets = [...document.styleSheets];
    const vars = {};
    try {
      for (const sh of sheets) {
        let rules; try { rules = sh.cssRules; } catch (e) { continue; }
        for (const r of rules) {
          if (r.selectorText === ':root' || r.selectorText === 'html' || r.selectorText === 'body') {
            const st = r.style;
            for (let i = 0; i < st.length; i++) { const p = st[i]; if (p.startsWith('--')) vars[p] = st.getPropertyValue(p).trim(); }
          }
        }
      }
    } catch (e) {}
    res.cssVars = vars;
    res.fonts = {
      loaded: [...document.fonts].map((f) => ({ family: f.family, weight: f.weight, style: f.style, status: f.status })).filter((x, i, a) => a.findIndex((y) => y.family === x.family && y.weight === x.weight && y.style === x.style) === i).slice(0, 40),
      body: getComputedStyle(document.body).fontFamily,
      html: getComputedStyle(document.documentElement).fontFamily,
    };
    res.elements = {
      body: cs(document.body, common),
      header: cs(q('#brand-header'), common),
      headerContainer: cs(q('#brand-header .container'), common),
      logo: cs(q('.brand-logo'), common),
      navLink: cs(q('.nav.brand-nav .nav-link'), common),
      support: cs(q('.user-auth .chat'), common),
      supportTitle: cs(q('.user-auth .chat .title'), common),
      signInBtn: cs(q('.user-auth .btn-primary'), common),
      burger: cs(q('.user-auth .btn-link:last-child'), common),
      hero: cs(q('.home-banner'), common),
      searchbar: cs(q('#searchbar'), common),
      searchTypes: cs(q('.search-type'), common),
      searchTypeActive: cs(q('.search-type-tab.active'), common),
      searchTypeInactive: cs(q('.search-type-tab:not(.active)'), common),
      radioLabel: cs(q('.flight-type-wrapper .radio'), common),
      radioBtn: cs(q('.flight-type-wrapper .radio-btn'), common),
      box: cs(q('#searchbar .box.location.from'), common),
      boxLabel: cs(q('#searchbar .box.location.from .label'), common),
      boxValue: cs(q('#searchbar .box.location.from .value'), common),
      boxSub: cs(q('#searchbar .box.location.from .sub-value'), common),
      swap: cs(q('#searchbar .swapper'), common),
      searchBtn: cs(q('#searchbar .search-btn'), common),
      dealsWrap: cs(q('.promotion-wrapper'), common),
      dealsTitle: cs(q('.promotion-wrapper .promotion-navbar h4'), common),
      dealTab: cs(q('.promotion-tab li'), common),
      dealTabActive: cs(q('.promotion-tab li.active'), common),
      dealCard: cs(q('.promotion-content'), common),
      dealImg: cs(q('.promotion-content .img-placeholder'), common),
      dealTitle: cs(q('.promotion-title'), common),
      dealSub: cs(q('.promotion-subtext'), common),
      codeTag: cs(q('.code-tag'), common),
      codeWrap: cs(q('.code-wrapper'), common),
      brandBtn: cs(q('a.brand-btn'), common),
      offerCard: cs(q('.promotion-wrapper:nth-of-type(2) .promotion-content'), common),
      offerTitle: cs(q('.promotion-wrapper:nth-of-type(2) .promotion-title'), common),
      tutorialImg: cs(q('.tutorial'), common),
      footer: cs(q('#footer'), common),
      footerHeading: cs(q('#footer h6'), common),
      footerLink: cs(q('#footer .footer-link a'), common),
      footerCopy: cs(q('#footer .footer-copyright'), common),
      smallText: cs(q('.text-small-regular'), common),
      cookieBar: cs(q('#cookie-consent, [class*="cookie"]'), common),
    };
    // color frequency
    const colorCount = {}, bgCount = {}, borderCount = {}, radiusCount = {}, shadowCount = {}, fontCount = {}, fsCount = {};
    const all = [...document.querySelectorAll('body *')].slice(0, 2500);
    for (const el of all) {
      const c = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const add = (m, k) => { if (!k || k === 'rgba(0, 0, 0, 0)' || k === 'transparent' || k === 'none') return; m[k] = (m[k] || 0) + 1; };
      add(colorCount, c.color); add(bgCount, c.backgroundColor); add(borderCount, c.borderTopColor); add(radiusCount, c.borderRadius); add(shadowCount, c.boxShadow); add(fontCount, c.fontFamily); add(fsCount, c.fontSize);
    }
    const top = (m, n) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);
    res.freq = { color: top(colorCount, 14), bg: top(bgCount, 16), border: top(borderCount, 12), radius: top(radiusCount, 14), shadow: top(shadowCount, 10), font: top(fontCount, 8), fontSize: top(fsCount, 14) };
    // logo svg info
    const logoSvg = q('.brand-logo svg');
    res.logo = logoSvg ? { w: logoSvg.getAttribute('width'), h: logoSvg.getAttribute('height'), viewBox: logoSvg.getAttribute('viewBox'), paths: logoSvg.querySelectorAll('path').length, html: logoSvg.outerHTML.slice(0, 5000) } : null;
    // hero image
    const heroImg = q('.home-banner img');
    res.heroImage = heroImg ? { src: heroImg.currentSrc || heroImg.src, darkOverlay: cs(q('.home-banner'), ['backgroundImage'])?.backgroundImage } : null;
    // section vertical map
    res.sections = [...document.querySelectorAll('.home-banner, .tutorials-container, .hero-campaign-banner, .promotions .promotion-wrapper, #footer, .app-banner')].map((e) => { const r = e.getBoundingClientRect(); return { cls: (e.className || '').toString().slice(0, 60), top: Math.round(r.top + scrollY), h: Math.round(r.height), w: Math.round(r.width) }; });
    res.container = cs(q('.container'), common);
    return res;
  });
  fs.writeFileSync(OUT + '/data/styles.json', JSON.stringify(out, null, 1));
  console.log('VARS', JSON.stringify(out.cssVars).slice(0, 800));
  console.log('FONTS', JSON.stringify(out.fonts).slice(0, 900));
  for (const [k, v] of Object.entries(out.elements)) {
    if (!v) continue;
    console.log(k, '|', JSON.stringify({ color: v.color, bg: v.backgroundColor, bgi: (v.backgroundImage || '').slice(0, 80), ff: v.fontFamily, fs: v.fontSize, fw: v.fontWeight, lh: v.lineHeight, br: v.borderRadius, bd: v.border, sh: (v.boxShadow || '').slice(0, 90), pad: v.padding }));
  }
  console.log('FREQ', JSON.stringify(out.freq).slice(0, 3000));
  console.log('LOGO', JSON.stringify({ w: out.logo?.w, h: out.logo?.h, vb: out.logo?.viewBox, paths: out.logo?.paths }));
  console.log('HERO', out.heroImage);
  console.log('SECTIONS', JSON.stringify(out.sections));
  console.log('CONTAINER', out.container.width, out.container.padding, out.container.__cls);
  await browser.close();
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
