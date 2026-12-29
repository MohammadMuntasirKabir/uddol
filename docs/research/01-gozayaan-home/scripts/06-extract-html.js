// Save raw HTML snippets of key regions + links
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/data';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('https://gozayaan.com/?search=flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6500);
  const res = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const qa = (s) => [...document.querySelectorAll(s)];
    const html = (el, max) => (el ? el.outerHTML.slice(0, max || 200000) : null);
    const links = (root) => [...root.querySelectorAll('a')].map((a) => ({ text: (a.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 120), href: a.getAttribute('href'), cls: (a.className || '').toString().slice(0, 80), title: a.getAttribute('title') }));
    const header = q('#brand-header');
    const menu = q('.menu-container');
    const hero = q('.searchbar-wrapper');
    const wrappers = qa('.promotions .promotion-wrapper');
    const footer = q('#footer');
    return {
      headerHTML: html(header), menuHTML: html(menu), heroHTML: html(hero, 120000),
      dealsHTML: wrappers[0] ? html(wrappers[0]) : null,
      specialHTML: wrappers[1] ? html(wrappers[1]) : null,
      thirdHTML: wrappers[2] ? html(wrappers[2]) : null,
      tutorialsHTML: html(q('.tutorials-container')),
      campaignHTML: html(q('.hero-campaign-banner')),
      footerHTML: html(footer),
      headerLinks: header ? links(header) : [],
      menuLinks: menu ? links(menu) : [],
      footerLinks: footer ? links(footer) : [],
      hiddenPopular: qa('.featured-products').map((e) => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 400)),
      hiddenPopularLinks: qa('.featured-products a').map((a) => a.getAttribute('href')),
      allHrefs: [...new Set(qa('a[href]').map((a) => a.getAttribute('href')))].slice(0, 300),
      icons: [...new Set(qa('i[class*="icon-"], i[class*="fa-"]').map((i) => i.className.toString()))],
    };
  });
  for (const [k, v] of Object.entries(res)) {
    if (typeof v === 'string') fs.writeFileSync(path.join(OUT, k + '.html'), v);
    else fs.writeFileSync(path.join(OUT, k + '.json'), JSON.stringify(v, null, 1));
  }
  console.log('headerLinks', res.headerLinks.length, 'menuLinks', res.menuLinks.length, 'footerLinks', res.footerLinks.length);
  console.log('headerLinks:', JSON.stringify(res.headerLinks).slice(0, 1500));
  console.log('menuLinks:', JSON.stringify(res.menuLinks).slice(0, 2500));
  console.log('footerLinks:', JSON.stringify(res.footerLinks).slice(0, 2500));
  console.log('icons:', res.icons.join(' '));
  console.log('hiddenPopular:', res.hiddenPopular);
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
