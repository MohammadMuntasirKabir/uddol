// ShareTrip routes section: click International tab; capture app badges & airlines grid info.
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4500);
  const out = {};

  // locate all elements with exact text International
  out.intlEls = await page.evaluate(() => Array.from(document.querySelectorAll('*'))
    .filter(e => (e.textContent || '').trim() === 'International' && e.children.length === 0)
    .map(e => ({ tag: e.tagName, cls: e.className.toString().slice(0, 80), parentTag: e.parentElement.tagName, parentRole: e.parentElement.getAttribute('role'), parentCls: e.parentElement.className.toString().slice(0, 80) })));
  // click the button ancestor
  try {
    const intlBtn = page.locator('button:has-text("International"), [role=button]:has-text("International")').first();
    await intlBtn.scrollIntoViewIfNeeded();
    await sleep(400);
    await intlBtn.click({ timeout: 5000 });
    await sleep(1500);
    out.afterClick = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a[href*="/flight-routes/"], a[href*="/air-ticket-price"]')).map(a => ({ text: (a.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 80), href: a.getAttribute('href') }));
      // find container with most route links
      const counts = {};
      links.forEach(l => {});
      return { routeLinks: links };
    });
    await page.screenshot({ path: path.join(OUT, 'screens', '19c-routes-intl.png') });
  } catch (e) { out.clickErr = e.message.slice(0, 200); }

  // domestic route links (after page state possibly switched) + section card texts
  out.cards = await page.evaluate(() => {
    const h = Array.from(document.querySelectorAll('h2')).find(e => /Top Domestic & International Routes/.test(e.innerText));
    if (!h) return null;
    // climb until container has >= 6 links or cards
    let root = h.parentElement;
    for (let i = 0; i < 6 && root.parentElement; i++) {
      if (root.querySelectorAll('a').length >= 6) break;
      root = root.parentElement;
    }
    return {
      links: Array.from(root.querySelectorAll('a')).map(a => ({ text: (a.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 100), href: a.getAttribute('href') })).slice(0, 20),
      text: root.innerText.slice(0, 1200),
    };
  });

  // app badges
  out.appBadges = await page.evaluate(() => Array.from(document.querySelectorAll('a')).filter(a => /apple\.co|tinyurl|play\.google|apps\.apple/i.test(a.href || '')).map(a => ({
    href: a.href, imgs: Array.from(a.querySelectorAll('img')).map(i => ({ src: i.src, alt: i.alt })), text: a.innerText.trim().slice(0, 60),
  })));

  // airlines: all links + count, find show-more
  out.airlineTiles = await page.evaluate(() => Array.from(document.querySelectorAll('a[href^="/airline/"]')).map(a => ({
    href: a.getAttribute('href'), text: a.innerText.trim().replace(/\s+/g, ' '),
    logo: a.querySelector('img') ? a.querySelector('img').src : null,
  })));
  out.showMore = await page.evaluate(() => Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim()).filter(t => /more|view all|see all/i.test(t)).slice(0, 10));

  fs.writeFileSync(path.join(OUT, 'data', 'routes-probe.json'), JSON.stringify(out, null, 2));
  console.log('intlEls', JSON.stringify(out.intlEls).slice(0, 400));
  console.log('afterClick', JSON.stringify(out.afterClick).slice(0, 800));
  console.log('cards', JSON.stringify(out.cards).slice(0, 1200));
  console.log('appBadges', JSON.stringify(out.appBadges).slice(0, 500));
  console.log('airlineTiles', out.airlineTiles.length, JSON.stringify(out.airlineTiles).slice(0, 400));
  console.log('showMore', out.showMore);
  await browser.close();
})();
