// Header Support, Sign In, hamburger menu; datepicker DOM
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home';
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const out = {};
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);

  // ---- Datepicker capture ----
  await page.locator('#searchbar .box.date.depart').click({ timeout: 5000 }).catch((e) => out.dateErr = e.message);
  await page.waitForTimeout(1500);
  out.datepicker = await page.evaluate(() => {
    const el = [...document.querySelectorAll('div')].find((d) => (d.innerText || '').includes('Select journey date') && d.children.length >= 2 && d.innerText.length < 4000);
    if (!el) return null;
    // climb to a reasonably sized popup
    let box = el;
    for (let i = 0; i < 4 && box.parentElement; i++) {
      const r = box.getBoundingClientRect();
      if (r.width < 500 || r.height < 300) box = box.parentElement; else break;
    }
    const r = box.getBoundingClientRect();
    return { cls: (box.className || '').toString().slice(0, 100), top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), text: box.innerText.replace(/\s+/g, ' ').trim().slice(0, 1200), html: box.outerHTML.slice(0, 16000) };
  });
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-datepicker.png') });
  // click next-month arrow
  out.calAfterNext = await page.evaluate(() => {
    const pop = [...document.querySelectorAll('div')].find((d) => (d.innerText || '').includes('Select journey date') && d.innerText.length < 4000 && d.querySelectorAll('button, [class*="chevron"], [class*="arrow"]').length);
    return pop ? pop.innerText.replace(/\s+/g, ' ').trim().slice(0, 300) : null;
  });
  await page.mouse.click(1300, 400);
  await page.waitForTimeout(400);

  // ---- Hamburger menu ----
  const burger = page.locator('.user-auth button.btn-link').last();
  await burger.click({ timeout: 4000 }).catch((e) => out.burgerErr = e.message);
  await page.waitForTimeout(1200);
  out.menuOpen = await page.evaluate(() => {
    const m = document.querySelector('.menu-container .menu-wrapper');
    if (!m) return null;
    const r = m.getBoundingClientRect();
    return { top: Math.round(r.top), h: Math.round(r.height), visible: r.top >= 0 && r.height > 50, text: m.innerText.replace(/\s+/g, ' ').trim().slice(0, 600), cls: m.className };
  });
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-menu-open.png') });
  // close menu via its button
  const closeBtn = page.locator('.menu-wrapper .menu-header button').first();
  await closeBtn.click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(800);

  // ---- Support click ----
  const support = page.locator('.user-auth button.chat');
  out.supportBefore = { url: page.url(), iframes: await page.evaluate(() => [...document.querySelectorAll('iframe')].map((f) => f.src)) };
  await support.click({ timeout: 4000 }).catch((e) => out.supportErr = e.message);
  await page.waitForTimeout(3500);
  out.supportAfter = await page.evaluate(() => ({
    url: location.href,
    iframes: [...document.querySelectorAll('iframe')].map((f) => ({ src: (f.src || '').slice(0, 160), id: f.id, cls: f.className })),
    newText: [...document.querySelectorAll('[class*="chat"], [id*="chat"], [class*="messenger"], [class*="support"]')].filter((e) => e.getBoundingClientRect().height > 30).slice(0, 8).map((e) => ({ cls: (e.className || '').toString().slice(0, 80), text: e.innerText.replace(/\s+/g, ' ').trim().slice(0, 200) })),
  }));
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-support-click.png') });

  // close chat if possible
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(500);

  // ---- Sign In click ----
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  const signIn = page.locator('.user-auth button.btn-primary');
  out.signInBefore = page.url();
  await signIn.click({ timeout: 4000 }).catch((e) => out.signInErr = e.message);
  await page.waitForTimeout(3500);
  out.signInAfter = { url: page.url(), title: await page.title() };
  out.signInBody = clean(await page.evaluate(() => document.body.innerText)).slice(0, 1500);
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-signin.png') });

  fs.writeFileSync(path.join(OUT, 'data/header-date-auth.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ datepickerText: out.datepicker?.text?.slice(0, 500), datepickerCls: out.datepicker?.cls, menuOpen: out.menuOpen, support: { before: out.supportBefore, after: out.supportAfter }, signIn: { after: out.signInAfter, body: out.signInBody?.slice(0, 800) } }, null, 1));
  await browser.close();
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
