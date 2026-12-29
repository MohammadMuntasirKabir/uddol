// Homepage sections: Hot Deals / Special Offers tab counts & card metadata; tutorials & campaign click behaviour
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home';
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const out = { dealsTabs: {}, offersTabs: {}, popups: [] };
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  try { await page.locator('button:has-text("I Understand")').first().click({ timeout: 1500 }); } catch (e) {}
  await page.waitForTimeout(800);

  const readCards = async (sel) => page.evaluate((sel) => {
    const wrap = document.querySelectorAll('.promotion-wrapper')[sel];
    if (!wrap) return null;
    const cards = [...wrap.querySelectorAll('.promotion-content')];
    return cards.map((c) => ({
      title: (c.querySelector('.promotion-title')?.innerText || '').replace(/\s+/g, ' ').trim(),
      sub: (c.querySelector('.promotion-subtext')?.innerText || '').replace(/\s+/g, ' ').trim(),
      code: (c.querySelector('.code-tag')?.innerText || '').replace(/\s+/g, ' ').trim(),
      link: c.querySelector('a')?.getAttribute('href'),
      img: c.querySelector('img')?.getAttribute('src')?.slice(0, 180),
      btn: (c.querySelector('a.brand-btn')?.innerText || '').replace(/\s+/g, ' ').trim(),
    }));
  }, sel);

  // Hot Deals tabs
  const dealsWrap = page.locator('.promotion-wrapper').nth(0);
  const dealTabNames = await dealsWrap.locator('.promotion-tab li').allInnerTexts();
  for (let i = 0; i < dealTabNames.length; i++) {
    const t = dealTabNames[i].trim();
    await dealsWrap.locator('.promotion-tab li').nth(i).click();
    await page.waitForTimeout(900);
    out.dealsTabs[t] = await readCards(0);
  }
  await dealsWrap.locator('.promotion-tab li').first().click();
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelectorAll('.promotion-wrapper')[0].scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-deals.png') });

  // Special Offers tabs
  const offWrap = page.locator('.promotion-wrapper').nth(1);
  const offTabNames = await offWrap.locator('.promotion-tab li').allInnerTexts();
  for (let i = 0; i < offTabNames.length; i++) {
    const t = offTabNames[i].trim();
    await offWrap.locator('.promotion-tab li').nth(i).click();
    await page.waitForTimeout(900);
    out.offersTabs[t] = await readCards(1);
  }
  await offWrap.locator('.promotion-tab li').first().click();
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelectorAll('.promotion-wrapper')[1].scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-offers.png') });

  // third strip (featured ads) metadata
  out.featuredAds = await page.evaluate(() => [...document.querySelectorAll('.promotion-wrapper')[2].querySelectorAll('.gz-promotion-content')].map((c) => ({
    link: c.querySelector('a')?.getAttribute('href') || null,
    btn: (c.querySelector('a')?.innerText || '').replace(/\s+/g, ' ').trim(),
    img: c.querySelector('img')?.getAttribute('src'),
    mobileImg: c.querySelector('source')?.getAttribute('srcset'),
  })));
  await page.evaluate(() => document.querySelectorAll('.promotion-wrapper')[2].scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-feature-strip.png') });

  // tutorials metadata + click
  out.tutorials = await page.evaluate(() => [...document.querySelectorAll('.tutorials-container .tutorial')].map((c) => ({ img: c.querySelector('img')?.getAttribute('src'), mobile: c.querySelector('source')?.getAttribute('srcset'), alt: c.querySelector('img')?.alt })));
  await page.evaluate(() => document.querySelector('.tutorials-container').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'screens/raw/d-tutorials.png') });
  const pagesBefore = ctx.pages().length;
  let popupPromise = ctx.waitForEvent('page', { timeout: 4000 }).catch(() => null);
  await page.locator('.tutorials-container .tutorial').first().click({ timeout: 3000 }).catch((e) => out.tutClickErr = e.message);
  await page.waitForTimeout(2000);
  out.afterTutorialClick = { url: page.url(), popup: null, modal: await page.evaluate(() => {
    const m = [...document.querySelectorAll('[class*="modal"], [class*="video"], iframe')].filter((e) => e.getBoundingClientRect().height > 100);
    return m.slice(0, 3).map((e) => ({ tag: e.tagName, cls: (e.className || '').toString().slice(0, 80), src: e.getAttribute('src') })).concat(m.length ? [] : [{ text: document.body.innerText.slice(0, 100) }]);
  }) };
  const pp = await popupPromise;
  if (pp) { out.afterTutorialClick.popup = pp.url(); await pp.close().catch(() => {}); }
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(500);

  // campaign banner click
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  try { await page.locator('button:has-text("I Understand")').first().click({ timeout: 1200 }); } catch (e) {}
  await page.evaluate(() => document.querySelector('.hero-campaign-banner')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  const pp2 = ctx.waitForEvent('page', { timeout: 4000 }).catch(() => null);
  await page.locator('.hero-campaign-banner .campaign-image').click({ timeout: 3000 }).catch((e) => out.campClickErr = e.message);
  await page.waitForTimeout(2000);
  out.afterCampaignClick = { url: page.url(), modal: await page.evaluate(() => {
    const m = [...document.querySelectorAll('[class*="modal"], [class*="video"], iframe')].filter((e) => e.getBoundingClientRect().height > 100);
    return m.slice(0, 4).map((e) => ({ tag: e.tagName, cls: (e.className || '').toString().slice(0, 90), src: e.getAttribute('src'), html: e.outerHTML.slice(0, 300) }));
  }) };
  const pp2r = await pp2;
  if (pp2r) { out.afterCampaignClick.popup = pp2r.url(); await pp2r.close().catch(() => {}); }

  fs.writeFileSync(path.join(OUT, 'data/home-sections.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify({
    dealsCounts: Object.fromEntries(Object.entries(out.dealsTabs).map(([k, v]) => [k, v ? v.length : null])),
    offersCounts: Object.fromEntries(Object.entries(out.offersTabs).map(([k, v]) => [k, v ? v.length : null])),
    dealsFirst: out.dealsTabs['All']?.[0],
    offersTabNames: Object.keys(out.offersTabs),
    offersFirst: out.offersTabs['All']?.[0],
    featuredAds: out.featuredAds,
    tutorials: out.tutorials,
    afterTutorialClick: out.afterTutorialClick,
    afterCampaignClick: out.afterCampaignClick,
    errs: [out.tutClickErr, out.campClickErr],
  }, null, 1));
  await browser.close();
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
