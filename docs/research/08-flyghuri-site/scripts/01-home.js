// Home page recon: render, extract nav/footer/links/text, computed styles, network log.
const { fs, path, ROOT, BASE, launch, attachNetLog, shot, mobileShot } = require('./lib');

(async () => {
  const { browser, context } = await launch();
  const page = await context.newPage();
  const net = [];
  attachNetLog(page, net);

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3500);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

  // Try to scroll to bottom to trigger lazily-loaded home sections
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 700) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 250));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);

  await shot(page, 'home-desktop.png');
  await mobileShot(context, page, 'home-mobile.png');

  const data = await page.evaluate(() => {
    const txt = (el) => (el ? el.innerText.replace(/\s+\n/g, '\n').trim() : '');
    const links = [...document.querySelectorAll('a')].map((a) => ({
      text: (a.innerText || a.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      href: a.getAttribute('href'),
      visible: !!(a.offsetWidth || a.offsetHeight),
      cls: (a.className || '').toString().slice(0, 120),
    }));
    const buttons = [...document.querySelectorAll('button')].map((b) => ({
      text: (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 80),
      aria: b.getAttribute('aria-label'),
      visible: !!(b.offsetWidth || b.offsetHeight),
    })).filter((b) => b.text || b.aria);
    const images = [...document.querySelectorAll('img')].map((i) => ({ src: i.currentSrc || i.src, alt: i.alt, w: i.naturalWidth, h: i.naturalHeight })).slice(0, 60);
    const headings = [...document.querySelectorAll('h1,h2,h3,h4')].map((h) => ({ tag: h.tagName, text: txt(h).slice(0, 300), cls: (h.className || '').toString().slice(0, 120) })).filter((h) => h.text);
    const inputs = [...document.querySelectorAll('input,select,textarea')].map((i) => ({
      type: i.type, name: i.name, placeholder: i.placeholder, aria: i.getAttribute('aria-label'), id: i.id,
      label: i.labels && i.labels[0] ? i.labels[0].innerText.trim().slice(0, 60) : null,
      visible: !!(i.offsetWidth || i.offsetHeight),
    }));
    const bodyFont = getComputedStyle(document.body).fontFamily;
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const htmlVars = {};
    const cs = getComputedStyle(document.documentElement);
    for (const sheet of document.styleSheets) {
      // skip cross-origin
    }
    const rootStyle = getComputedStyle(document.documentElement);
    for (const k of ['--tw-ring-color']) {}
    // collect custom properties that contain 'primary' or 'secondary' or 'font'
    const bags = [getComputedStyle(document.documentElement), getComputedStyle(document.body)];
    const vars = {};
    for (const st of bags) {
      for (let i = 0; i < st.length; i++) {
        const p = st[i];
        if (/^(--primary|--secondary|--accent|--font|--color)/.test(p)) vars[p] = st.getPropertyValue(p).trim();
      }
    }
    return {
      title: document.title,
      meta: [...document.querySelectorAll('meta')].map((m) => ({ name: m.getAttribute('name') || m.getAttribute('property'), content: (m.getAttribute('content') || '').slice(0, 300) })).filter((m) => m.name),
      bodyText: document.body.innerText,
      links, buttons, images, headings, inputs,
      bodyFont, bodyBg, vars,
      htmlClass: document.documentElement.className,
      localStorage: (() => { try { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!/token|auth|user/i.test(k)) o[k] = (localStorage.getItem(k) || '').slice(0, 200); } return o; } catch (e) { return {}; } })(),
      localStorageKeys: (() => { try { return Object.keys(localStorage); } catch (e) { return []; } })(),
      classNameSamples: [...new Set([...document.querySelectorAll('[class]')].slice(0, 400).flatMap((e) => (e.className || '').toString().split(' ')).filter((c) => /primary|secondary|hero|font|rounded/.test(c)))].slice(0, 80),
    };
  });
  data.net = net;
  fs.writeFileSync(path.join(ROOT, 'data', 'home.json'), JSON.stringify(data, null, 2));
  console.log('TITLE', data.title);
  console.log('BODY TEXT:\n', data.bodyText.slice(0, 6000));
  console.log('\nLINKS:');
  for (const l of data.links.filter((l) => l.visible || l.href)) console.log(`${l.href} | ${l.text}`);
  console.log('\nHEADINGS:');
  for (const h of data.headings) console.log(h.tag, h.text.slice(0, 140));
  console.log('\nFONT', data.bodyFont, 'BG', data.bodyBg);
  console.log('\nVARS', JSON.stringify(data.vars));
  console.log('\nLS KEYS', data.localStorageKeys);
  console.log('\nNET:');
  for (const n of net) console.log(n.t, n.status || n.method, n.rt, n.url.slice(0, 160));
  await browser.close();
})();
