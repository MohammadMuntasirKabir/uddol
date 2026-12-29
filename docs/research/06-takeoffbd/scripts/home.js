// Homepage recon: screenshots (desktop/mobile), hydrated text, links, DOM metrics, network.
const fs = require('fs');
const path = require('path');
const { launch, newContext, attachNetLogger, sleep, shoot, OUT } = require('./lib');

(async () => {
  const browser = await launch();
  const result = {};
  for (const mode of ['desktop', 'mobile']) {
    const mobile = mode === 'mobile';
    const ctx = await newContext(browser, { mobile });
    const page = await ctx.newPage();
    const net = [];
    attachNetLogger(page, net);
    await page.goto('https://takeoffbd.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    await sleep(2500);
    await shoot(page, `home-${mode}.png`);
    const data = await page.evaluate(() => {
      const header = document.querySelector('#header');
      const txt = (el) => (el ? el.innerText : null);
      const links = [...document.querySelectorAll('a')].map((a) => ({ text: (a.innerText || '').trim().slice(0, 80), href: a.getAttribute('href') }));
      const bodyText = document.body.innerText;
      const scrollH = document.documentElement.scrollHeight;
      const sectionEls = [...document.querySelectorAll('main > *, body > div > div > *')].slice(0, 40).map((e) => ({
        tag: e.tagName, cls: (e.className || '').toString().slice(0, 160), text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 120), h: e.getBoundingClientRect().height,
      }));
      const videos = [...document.querySelectorAll('video')].map((v) => ({ src: v.currentSrc || v.src, poster: v.poster, autoplay: v.autoplay, loop: v.loop, muted: v.muted }));
      const headerHTML = header ? header.outerHTML.slice(0, 12000) : null;
      const buttons = [...document.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60)).filter(Boolean);
      const inputs = [...document.querySelectorAll('input')].map((i) => ({ type: i.type, placeholder: i.placeholder, name: i.name, readonly: i.readOnly }));
      return { bodyText, links, scrollH, headerText: txt(header), headerHTML, videos, buttons, inputs, sectionEls };
    });
    result[mode] = data;
    result[mode].net = net;
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'data', 'home-dom.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ desktopScrollH: result.desktop.scrollH, mobileScrollH: result.mobile.scrollH, desktopButtons: result.desktop.buttons, desktopInputs: result.desktop.inputs, videos: result.desktop.videos, netD: result.desktop.net.length, netM: result.mobile.net.length }, null, 2));
  console.log('---DESKTOP TEXT---\n' + result.desktop.bodyText.slice(0, 4000));
  await browser.close();
})();
