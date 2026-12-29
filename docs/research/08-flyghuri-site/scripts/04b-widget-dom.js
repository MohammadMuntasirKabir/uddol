// Dump clickable elements and structure inside the hero search widget.
const { fs, path, ROOT, BASE, launch } = require('./lib');
(async () => {
  const { browser, context } = await launch();
  const page = await context.newPage();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const info = await page.evaluate(() => {
    const els = [...document.querySelectorAll('div,span,p,button,a,label')].filter((e) => {
      const r = e.getBoundingClientRect();
      if (!(r.width && r.height)) return false;
      if (r.y < 120 || r.y > 440) return false;
      if (r.x < 80 || r.x > 1360) return false;
      const cs = getComputedStyle(e);
      return cs.cursor === 'pointer' || e.getAttribute('role') === 'button' || e.tagName === 'BUTTON';
    }).map((e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return {
        tag: e.tagName, cls: (e.className || '').toString().slice(0, 160),
        text: (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 80),
        rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
        cursor: cs.cursor, role: e.getAttribute('role'), type: e.getAttribute('type'),
      };
    });
    const h1 = document.querySelector('h1');
    let card = h1;
    for (let i = 0; i < 7 && card; i++) card = card.parentElement;
    return { els, cardHTML: card ? card.outerHTML : '', bodyText: document.body.innerText.slice(0, 1200) };
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'home-widget-dom.html'), info.cardHTML);
  console.log('CARD LEN', info.cardHTML.length, 'ELS', info.els.length);
  for (const e of info.els) {
    console.log(e.tag, JSON.stringify(e.text), 'rect=' + e.rect.join(','), 'cursor=' + e.cursor, 'role=' + e.role, '|', e.cls.slice(0, 110));
  }
  await browser.close();
})();
