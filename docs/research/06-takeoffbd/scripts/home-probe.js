// Deeper widget probe: computed styles, traveller modal, student fare, offers cards.
const fs = require('fs');
const path = require('path');
const { launch, newContext, attachNetLogger, sleep, shoot, OUT } = require('./lib');

const probe = async (page, label, fn) => {
  try { return await fn(); } catch (e) { return { error: label + ': ' + String(e).slice(0, 300) }; }
};

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  const net = [];
  attachNetLogger(page, net);
  await page.goto('https://takeoffbd.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await sleep(2500);

  const out = {};

  // Overlay/drawer/menu for header (desktop). Track body text deltas.
  // 1) Offers: image alt/src/title
  out.offers = await page.evaluate(() => {
    const sec = [...document.querySelectorAll('section, div')].find((d) => d.innerText && d.innerText.trim().startsWith('Save Big with Limited-Time Travel Offers') && d.innerText.length < 500);
    const root = sec || document.body;
    const cards = [...root.querySelectorAll('a')].map((a) => {
      const img = a.querySelector('img');
      return { href: a.getAttribute('href'), aria: a.getAttribute('aria-label'), imgAlt: img && img.alt, imgSrc: img && img.getAttribute('src'), text: (a.innerText || '').trim().slice(0, 120) };
    });
    return { sectionText: sec ? sec.innerText.slice(0, 500) : null, cards };
  });

  // 2) Computed style signatures
  out.styles = await page.evaluate(() => {
    const cs = (el, props) => { if (!el) return null; const c = getComputedStyle(el); const o = {}; props.forEach((p) => (o[p] = c[p])); return o; };
    const pick = (sel) => document.querySelector(sel);
    const h1 = [...document.querySelectorAll('h1,h2,h3,div,p')].find((e) => (e.innerText || '').trim() === "It's Time to Take Off");
    const sub = [...document.querySelectorAll('h1,h2,h3,div,p')].find((e) => (e.innerText || '').trim() === 'Explore The World');
    const searchBtn = [...document.querySelectorAll('button')].find((b) => (b.innerText || '').trim() === 'Search');
    const video = document.querySelector('video');
    const header = document.querySelector('#header > div');
    const footer = document.querySelector('footer');
    const widget = searchBtn ? searchBtn.closest('form') || searchBtn.closest('div[class*="rounded"]') : null;
    return {
      body: cs(document.body, ['backgroundColor', 'fontFamily', 'color']),
      header: cs(header, ['backgroundColor', 'height']),
      h1: h1 ? { text: h1.innerText, ...cs(h1, ['fontFamily', 'fontSize', 'fontWeight', 'color', 'lineHeight', 'letterSpacing', 'textTransform']) } : null,
      h1rect: h1 ? h1.getBoundingClientRect().toJSON() : null,
      sub: sub ? { text: sub.innerText, ...cs(sub, ['fontFamily', 'fontSize', 'fontWeight', 'color']) } : null,
      searchBtn: searchBtn ? { ...cs(searchBtn, ['backgroundColor', 'color', 'fontFamily', 'fontSize', 'fontWeight', 'borderRadius', 'height', 'width', 'boxShadow']) } : null,
      video: video ? { rect: video.getBoundingClientRect().toJSON(), ...cs(video, ['objectFit', 'width', 'height']) } : null,
      footer: footer ? cs(footer, ['backgroundColor', 'color', 'fontFamily']) : null,
      widgetCandidates: [...document.querySelectorAll('div')].filter((d) => { const r = d.getBoundingClientRect(); return r.width > 800 && r.width < 1250 && r.height > 150 && r.height < 500 && d.innerText.includes('One Way') && d.innerText.includes('Search'); }).slice(0, 3).map((d) => ({ cls: d.className.toString().slice(0, 200), rect: d.getBoundingClientRect().toJSON(), ...cs(d, ['backgroundColor', 'borderRadius', 'boxShadow', 'border']) })),
      widget: widget ? { cls: widget.className.toString().slice(0, 200), ...cs(widget, ['backgroundColor', 'borderRadius', 'boxShadow', 'padding']) } : null,
    };
  });

  // 3) Student Fare click via element handle with forced click
  const before = await page.evaluate(() => document.body.innerText.length);
  await probe(page, 'student', async () => {
    const el = page.locator('div', { hasText: /^Student Fare$/ }).first();
    await el.click({ timeout: 4000, force: true });
    await sleep(700);
    await shoot(page, 'home-desktop-student-fare.png');
    const after = await page.evaluate(() => document.body.innerText);
    return { len: after.length, widgetPart: after.slice(after.indexOf('One Way'), after.indexOf('One Way') + 500) };
  }).then((r) => (out.studentFare = r));
  await page.getByText('Regular Fare', { exact: true }).first().click({ timeout: 4000, force: true }).catch(() => {});
  await sleep(400);

  // 4) Travellers: click element containing "Traveller, Class"
  out.travellers = await probe(page, 'travellers', async () => {
    const beforeText = await page.evaluate(() => document.body.innerText);
    const el = page.getByText('Traveller, Class', { exact: true }).first();
    const box = await el.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await sleep(1200);
    await shoot(page, 'home-desktop-travellers.png');
    const afterText = await page.evaluate(() => document.body.innerText);
    const added = afterText.length > beforeText.length ? afterText.slice(0, 2000) : null;
    // find popovers: absolutely positioned elements with high z
    const pop = await page.evaluate(() => {
      const els = [...document.querySelectorAll('div')].filter((d) => {
        const c = getComputedStyle(d); const r = d.getBoundingClientRect();
        return (c.position === 'absolute' || c.position === 'fixed') && r.width > 200 && r.height > 80 && parseInt(c.zIndex || 0) > 10 && (d.innerText || '').length > 5 && d.querySelectorAll('*').length > 3;
      });
      return els.slice(-4).map((d) => ({ cls: d.className.toString().slice(0, 160), pos: getComputedStyle(d).position, z: getComputedStyle(d).zIndex, rect: d.getBoundingClientRect().toJSON(), text: d.innerText.slice(0, 900) }));
    });
    return { added, pop, box };
  });

  await page.keyboard.press('Escape');
  await page.mouse.click(10, 300);
  await sleep(500);

  // 5) One Way tab
  out.oneWay = await probe(page, 'oneway', async () => {
    await page.getByText('One Way', { exact: true }).first().click({ timeout: 4000, force: true });
    await sleep(700);
    return await page.evaluate(() => { const t = document.body.innerText; return t.slice(t.indexOf('One Way'), t.indexOf('One Way') + 450); });
  });

  await ctx.close();
  fs.writeFileSync(path.join(OUT, 'data', 'home-probe.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2).slice(0, 12000));
  await browser.close();
})();
