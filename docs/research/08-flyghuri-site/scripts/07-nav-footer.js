// Mobile hamburger nav + desktop footer recon.
const { fs, path, ROOT, BASE, launch, shot, mobileShot } = require('./lib');
(async () => {
  const { browser, context } = await launch();
  const page = await context.newPage();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);

  // Mobile menu
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  const header = await page.evaluate(() => {
    const h = document.querySelector('header');
    if (!h) return null;
    return { html: h.outerHTML.slice(0, 2500), buttons: [...h.querySelectorAll('button,a')].map((b) => ({ tag: b.tagName, text: (b.innerText || '').trim(), aria: b.getAttribute('aria-label'), href: b.getAttribute('href'), cls: (b.className || '').toString().slice(0, 100), rect: (() => { const r = b.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })() })) };
  });
  console.log('HEADER', JSON.stringify(header, null, 1).slice(0, 3000));
  // click the leftmost header button (hamburger)
  const clicked = await page.evaluate(() => {
    const h = document.querySelector('header');
    const b = h ? h.querySelector('button') : null;
    if (b) { b.click(); return b.outerHTML.slice(0, 300); }
    return null;
  });
  console.log('CLICKED', clicked);
  await page.waitForTimeout(1200);
  await shot(page, 'home-mobile-menu.png');
  const menu = await page.evaluate(() => {
    const overlays = [...document.querySelectorAll('div,aside,nav')].filter((d) => {
      const r = d.getBoundingClientRect();
      return r.x <= 10 && r.width > 200 && r.width < 420 && r.height > 400 && getComputedStyle(d).position === 'fixed';
    }).map((d) => ({ cls: (d.className || '').toString().slice(0, 120), text: d.innerText.replace(/\n+/g, ' | ').slice(0, 1200), links: [...d.querySelectorAll('a')].map((a) => ({ text: a.innerText.trim().slice(0, 60), href: a.getAttribute('href') })) }));
    return overlays.slice(0, 4);
  });
  console.log('MENU', JSON.stringify(menu, null, 1).slice(0, 4000));
  await page.keyboard.press('Escape').catch(() => {});
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(900);
  await shot(page, 'home-footer-desktop.png');
  const footer = await page.evaluate(() => {
    const f = document.querySelector('footer');
    if (!f) return null;
    const cs = getComputedStyle(f);
    return {
      cls: (f.className || '').toString(), bg: cs.backgroundColor, color: cs.color,
      html: f.outerHTML.slice(0, 6000),
      links: [...f.querySelectorAll('a')].map((a) => ({ text: a.innerText.trim().slice(0, 80), href: a.getAttribute('href') })),
      text: f.innerText,
    };
  });
  fs.writeFileSync(path.join(ROOT, 'data', 'footer.json'), JSON.stringify(footer, null, 2));
  console.log('FOOTER bg', footer && footer.bg, 'cls', footer && footer.cls);
  console.log('FOOTER LINKS', JSON.stringify(footer && footer.links));
  console.log('FOOTER HTML', (footer && footer.html || '').slice(0, 2500));
  await browser.close();
})();
