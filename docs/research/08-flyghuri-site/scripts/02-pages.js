// Generic content-page recon: text, headings, links, images, screenshots (desktop + mobile), network.
const { fs, path, ROOT, BASE, launch, attachNetLog, shot, mobileShot } = require('./lib');

const paths = process.argv.slice(2);

(async () => {
  const { browser, context } = await launch();
  for (const p of paths) {
    const slug = p.replace(/^\//, '').replace(/[^a-z0-9-]/gi, '_') || 'home';
    const page = await context.newPage();
    const net = [];
    attachNetLog(page, net);
    try {
      await page.goto(BASE + p, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(3000);
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 700) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 200));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(1200);
      await shot(page, `page-${slug}-desktop.png`);
      await mobileShot(context, page, `page-${slug}-mobile.png`);

      const data = await page.evaluate(() => {
        const clean = (s) => (s || '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
        const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5')].map((h) => ({
          tag: h.tagName, text: clean(h.innerText).slice(0, 400), cls: (h.className || '').toString().slice(0, 160),
        })).filter((h) => h.text);
        const links = [...document.querySelectorAll('a')].map((a) => ({
          text: clean(a.innerText || a.getAttribute('aria-label') || '').slice(0, 120),
          href: a.getAttribute('href'),
          visible: !!(a.offsetWidth || a.offsetHeight),
        }));
        const images = [...document.querySelectorAll('img')].map((i) => ({ src: i.currentSrc || i.src, alt: i.alt })).slice(0, 40);
        const sections = [...document.querySelectorAll('section, header, footer, main > div')].slice(0, 30).map((s) => ({
          tag: s.tagName, cls: (s.className || '').toString().slice(0, 180), bg: getComputedStyle(s).backgroundColor,
          h: Math.round(s.getBoundingClientRect().height),
          txt: clean(s.innerText).slice(0, 160),
        }));
        return {
          url: location.href, title: document.title,
          metaDesc: (document.querySelector('meta[name=description]') || {}).content || '',
          bodyText: clean(document.body.innerText),
          headings, links, images, sections,
          bodyFont: getComputedStyle(document.body).fontFamily,
          bodyBg: getComputedStyle(document.body).backgroundColor,
          header: (() => { const h = document.querySelector('header'); return h ? { cls: h.className.toString(), bg: getComputedStyle(h).backgroundColor, h: Math.round(h.getBoundingClientRect().height), text: clean(h.innerText).slice(0, 300) } : null; })(),
        };
      });
      data.net = net;
      fs.writeFileSync(path.join(ROOT, 'data', `page-${slug}.json`), JSON.stringify(data, null, 2));
      console.log(`\n========== ${p} (${data.title}) ==========`);
      console.log('meta:', data.metaDesc);
      console.log('HEADINGS:');
      for (const h of data.headings) console.log(' ', h.tag, h.text.slice(0, 160).replace(/\n/g, ' / '));
      console.log('BODY LEN', data.bodyText.length);
      console.log('BODY:\n' + data.bodyText.slice(0, 7000));
    } catch (e) {
      console.log('ERR', p, e.message);
    }
    await page.close();
    await new Promise((r) => setTimeout(r, 800));
  }
  await browser.close();
})();
