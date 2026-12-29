// Homepage interaction inventory: menus, widget tabs, traveller modal, airport dropdown, offers carousel, footer.
const fs = require('fs');
const path = require('path');
const { launch, newContext, attachNetLogger, sleep, shoot, OUT } = require('./lib');

(async () => {
  const browser = await launch();
  const out = {};

  // ---------- DESKTOP ----------
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  const net = [];
  attachNetLogger(page, net);
  // capture full bodies for b2c-api
  page.on('response', async (res) => {
    if (res.url().includes('b2c-api.takeoffbd.com') && res.status() === 200) {
      try {
        const t = await res.text();
        const name = res.url().split('/').pop().split('?')[0];
        fs.mkdirSync(path.join(OUT, 'raw', 'api'), { recursive: true });
        fs.writeFileSync(path.join(OUT, 'raw', 'api', `${name}.${Date.now()}.json`), t);
      } catch (e) {}
    }
  });
  await page.goto('https://takeoffbd.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await sleep(2500);

  // Header nav items incl icons
  out.header = await page.evaluate(() => {
    const h = document.querySelector('#header');
    if (!h) return null;
    return {
      text: h.innerText,
      rect: h.getBoundingClientRect().toJSON(),
      bg: getComputedStyle(h.firstElementChild || h).backgroundColor,
      links: [...h.querySelectorAll('a')].map((a) => ({ text: a.innerText.trim(), href: a.getAttribute('href') })),
      buttons: [...h.querySelectorAll('button')].map((b) => ({ text: b.innerText.trim(), aria: b.getAttribute('aria-label') })),
    };
  });

  // offers carousel: titles + images
  out.offers = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('a[href^="/blog/"]')].map((a) => {
      const img = a.querySelector('img');
      return { href: a.getAttribute('href'), text: a.innerText.replace(/\s+/g, ' ').trim(), img: img ? img.getAttribute('src') : null };
    });
    return cards;
  });

  // widget texts
  out.widget = await page.evaluate(() => {
    const w = [...document.querySelectorAll('div')].find((d) => d.innerText && d.innerText.includes('One Way') && d.innerText.includes('Student Fare') && d.innerText.length < 1500);
    if (!w) return null;
    return {
      text: w.innerText,
      html: w.outerHTML.slice(0, 25000),
      rect: w.getBoundingClientRect().toJSON(),
      bg: getComputedStyle(w).backgroundColor,
      inputs: [...w.querySelectorAll('input')].map((i) => ({ ph: i.placeholder, value: i.value, cls: i.className.slice(0, 100) })),
    };
  });

  // Click student fare tab
  try {
    const st = page.getByText('Student Fare', { exact: true }).first();
    await st.click({ timeout: 5000 });
    await sleep(700);
    await shoot(page, 'home-desktop-student-fare.png');
    out.studentFareAfterClick = await page.evaluate(() => document.body.innerText.slice(0, 1200));
  } catch (e) { out.studentFareErr = String(e).slice(0, 200); }

  // Click multi city
  try {
    await page.getByText('Multi City', { exact: true }).first().click({ timeout: 5000 });
    await sleep(800);
    await shoot(page, 'home-desktop-multicity.png');
    out.multiCityWidget = await page.evaluate(() => {
      const w = [...document.querySelectorAll('div')].find((d) => d.innerText && d.innerText.includes('Multi City') && d.innerText.includes('Departure') && d.innerText.length < 2500);
      return w ? w.innerText : null;
    });
  } catch (e) { out.multiCityErr = String(e).slice(0, 200); }

  // back to round trip
  try { await page.getByText('Round Trip', { exact: true }).first().click({ timeout: 5000 }); await sleep(500); } catch (e) {}

  // Open traveller/class
  try {
    await page.getByText('Traveller, Class', { exact: true }).first().click({ timeout: 5000 });
    await sleep(1000);
    await shoot(page, 'home-desktop-travellers.png');
    out.travellersModal = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]') || [...document.querySelectorAll('div')].find((d) => d.innerText && d.innerText.includes('Traveller') && d.innerText.includes('Class') && d.innerText.includes('Done') && d.innerText.length < 1200);
      if (!dlg) return null;
      return {
        text: dlg.innerText,
        buttons: [...dlg.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 40)),
        html: dlg.outerHTML.slice(0, 12000),
      };
    });
  } catch (e) { out.travellersErr = String(e).slice(0, 300); }

  // close via Escape
  await page.keyboard.press('Escape');
  await sleep(600);

  // Airport dropdown: click From input and type "Cox"
  try {
    const fromInput = page.locator('input[placeholder="Airport/City"]').first();
    await fromInput.click();
    await sleep(800);
    await fromInput.fill('Cox');
    await sleep(1600);
    await shoot(page, 'home-desktop-airport-dropdown.png');
    out.airportDropdown = await page.evaluate(() => {
      const body = document.body.innerText;
      const idx = body.indexOf('Cox');
      return { around: body.slice(Math.max(0, idx - 100), idx + 600), html: (document.querySelector('[class*="absolute"]') || {}).outerHTML || null };
    });
  } catch (e) { out.airportErr = String(e).slice(0, 300); }

  out.desktopNet = net;
  await ctx.close();

  // ---------- MOBILE ----------
  const mctx = await newContext(browser, { mobile: true });
  const mpage = await mctx.newPage();
  await mpage.goto('https://takeoffbd.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mpage.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await sleep(2000);
  // open hamburger
  try {
    await mpage.getByRole('button', { name: 'Open menu' }).click({ timeout: 5000 });
    await sleep(900);
    await shoot(mpage, 'home-mobile-menu.png');
    out.mobileMenu = await mpage.evaluate(() => document.body.innerText.slice(0, 1500));
  } catch (e) { out.mobileMenuErr = String(e).slice(0, 200); }

  fs.writeFileSync(path.join(OUT, 'data', 'home-interactions.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({
    header: out.header,
    offersCount: (out.offers || []).length,
    offers: (out.offers || []).map(o => o.text.slice(0, 90)),
    travellers: out.travellersModal && out.travellersModal.text,
    multiCity: out.multiCityWidget,
    airportAround: out.airportDropdown && out.airportDropdown.around.slice(0, 400),
    mobileMenu: out.mobileMenu && out.mobileMenu.slice(0, 600),
    errs: [out.studentFareErr, out.multiCityErr, out.travellersErr, out.airportErr, out.mobileMenuErr].filter(Boolean),
  }, null, 2));
  await browser.close();
})();
