// One public flight search: DAC -> CXB, one-way, 2027-01-20. Captures URL, network, screenshots, results anatomy.
const fs = require('fs');
const path = require('path');
const { launch, newContext, attachNetLogger, sleep, shoot, OUT } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  const net = [];
  attachNetLogger(page, net);
  const apiBodies = [];
  page.on('response', async (res) => {
    const u = res.url();
    if (u.includes('b2c-api.takeoffbd.com')) {
      let body = null;
      try { body = (await res.text()).slice(0, 200000); } catch (e) {}
      apiBodies.push({ url: u, status: res.status(), method: res.request().method(), postData: (res.request().postData() || '').slice(0, 4000), body });
    }
  });

  await page.goto('https://takeoffbd.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await sleep(2000);

  // One way
  await page.locator('[data-testid="One Way-input"]').click({ timeout: 5000 });
  await sleep(700);
  // Departure date -> 20 Jan 2027
  await page.locator('[data-testid="departure-date-input-form-1"]').last().click({ timeout: 5000 });
  await sleep(1000);
  const header1 = await page.evaluate(() => { const h = document.querySelector('.react-datepicker__current-month'); return h ? h.innerText : null; });
  for (let i = 0; i < 3; i++) {
    const hdr = await page.evaluate(() => { const h = document.querySelector('.react-datepicker__current-month'); return h ? h.innerText : null; });
    if (hdr && hdr.includes('January 2027')) break;
    await page.locator('button.react-datepicker__navigation--next, [aria-label="Next Month"]').first().click({ timeout: 3000 });
    await sleep(600);
  }
  const header2 = await page.evaluate(() => { const h = document.querySelector('.react-datepicker__current-month'); return h ? h.innerText : null; });
  await page.locator('.react-datepicker__day--020:not(.react-datepicker__day--outside-month)').first().click({ timeout: 5000 });
  await sleep(900);
  const depText = await page.locator('[data-testid="departure-date-input-form-1"]').last().innerText().catch(() => null);

  // From airport retype (checks autocomplete use)
  const from = page.locator('input[data-testid="$departure-airport-input-form-1"]');
  await from.click({ timeout: 5000 });
  await from.fill('');
  await from.type('Dhaka', { delay: 60 });
  await sleep(1200);
  await page.locator('div.flex.h-\\[66px\\].cursor-pointer').filter({ hasText: 'DAC' }).first().click({ timeout: 5000 }).catch(async () => {
    await page.getByText('Hazrat Shahjalal International Airport').first().click({ timeout: 3000 }).catch(() => {});
  });
  await sleep(700);

  const beforeUrl = page.url();
  const widgetState = await page.evaluate(() => document.body.innerText.slice(document.body.innerText.indexOf('One Way'), document.body.innerText.indexOf('Save Big')));

  // click search
  await page.locator('[data-testid="search-flight-button"]').click({ timeout: 5000 });
  await sleep(1500);
  let afterUrl = page.url();
  // wait for navigation/results
  await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
  await sleep(6000);
  afterUrl = page.url();
  await shoot(page, 'results-desktop-top.png');

  const pageInfo = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    text: document.body.innerText.slice(0, 12000),
    scrollH: document.documentElement.scrollHeight,
    testids: [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))].slice(0, 80),
    buttons: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50)).slice(0, 80),
  }));

  fs.mkdirSync(path.join(OUT, 'raw', 'search'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'raw', 'search', 'search-api.json'), JSON.stringify(apiBodies, null, 2));
  fs.writeFileSync(path.join(OUT, 'raw', 'search', 'results.html'), await page.content());
  fs.writeFileSync(path.join(OUT, 'data', 'search-run.json'), JSON.stringify({ beforeUrl, afterUrl, dateHeaderBefore: header1, dateHeaderAfter: header2, depText, widgetState, pageInfo, net }, null, 2));
  console.log(JSON.stringify({ beforeUrl, afterUrl, dateHeaderBefore: header1, dateHeaderAfter: header2, depText, apiCalls: apiBodies.map((a) => ({ m: a.method, u: a.url, s: a.status, post: (a.postData || '').slice(0, 600), bodyLen: (a.body || '').length, bodyStart: (a.body || '').slice(0, 300) })), firstText: pageInfo.text.slice(0, 1500), scrollH: pageInfo.scrollH, testids: pageInfo.testids.slice(0, 40) }, null, 2).slice(0, 9000));
  await ctx.close();
  await browser.close();
})();
