// Run a one-way DAC -> CXB search for 2027-01-20 via the home widget and capture the results page.
const { fs, path, ROOT, BASE, launch, attachNetLog, shot, mobileShot } = require('./lib');

(async () => {
  const { browser, context } = await launch();
  const page = await context.newPage();
  const net = [];
  attachNetLog(page, net);
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1200);

  // 1. One Way
  await page.locator('button', { hasText: 'One Way' }).first().click();
  await page.waitForTimeout(400);

  // 2. open departure picker
  await page.mouse.click(800, 320);
  await page.waitForTimeout(900);

  // 3. go to next month (Jan 2027)
  const monthNow = await page.evaluate(() => {
    const h3 = [...document.querySelectorAll('h3')].find((h) => /^[A-Z][a-z]+ \d{4}$/.test(h.innerText.trim()));
    return h3 ? h3.innerText.trim() : null;
  });
  console.log('calendar month:', monthNow);
  await page.evaluate(() => {
    const h3 = [...document.querySelectorAll('h3')].find((h) => /^[A-Z][a-z]+ \d{4}$/.test(h.innerText.trim()));
    let c = h3;
    for (let i = 0; i < 6 && c; i++) c = c.parentElement;
    const btn = [...c.querySelectorAll('button')].find((b) => b.querySelector('.lucide-chevron-right, svg'));
    // choose the last header button (next arrow)
    const hdr = h3.parentElement;
    const btns = [...hdr.querySelectorAll('button')];
    btns[btns.length - 1].click();
  });
  await page.waitForTimeout(500);
  const monthAfter = await page.evaluate(() => {
    const h3 = [...document.querySelectorAll('h3')].find((h) => /^[A-Z][a-z]+ \d{4}$/.test(h.innerText.trim()));
    return h3 ? h3.innerText.trim() : null;
  });
  console.log('calendar month after next:', monthAfter);

  // 4. pick 20
  await page.evaluate(() => {
    const h3 = [...document.querySelectorAll('h3')].find((h) => /^[A-Z][a-z]+ \d{4}$/.test(h.innerText.trim()));
    let c = h3;
    for (let i = 0; i < 6 && c; i++) c = c.parentElement;
    const b = [...c.querySelectorAll('button')].find((x) => x.innerText.trim() === '20');
    if (b) b.click(); else throw new Error('day 20 not found');
  });
  await page.waitForTimeout(800);
  const afterPick = await page.evaluate(() => document.body.innerText.slice(0, 420));
  console.log('after pick:', afterPick.replace(/\n+/g, ' | ').slice(0, 400));

  await shot(page, 'home-search-filled-desktop.png').catch(() => {});

  // 5. SEARCH
  let newPage = null;
  context.on('page', (p) => { newPage = p; });
  await page.locator('button', { hasText: /^SEARCH$/ }).click();
  await page.waitForTimeout(7000);
  const resultsPage = newPage || page;
  if (newPage) { try { await newPage.waitForLoadState('domcontentloaded'); } catch (e) {} await newPage.waitForTimeout(5000); }
  const url = resultsPage.url();
  console.log('RESULT URL:', url);
  attachNetLog(resultsPage, net);
  await resultsPage.waitForTimeout(3000);
  await shot(resultsPage, 'results-desktop.png');
  await mobileShot(context, resultsPage, 'results-mobile.png');

  const data = await resultsPage.evaluate(() => {
    const clean = (s) => (s || '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return {
      url: location.href, title: document.title,
      bodyText: clean(document.body.innerText),
      headings: [...document.querySelectorAll('h1,h2,h3,h4')].map((h) => ({ tag: h.tagName, text: clean(h.innerText).slice(0, 200) })).filter((h) => h.text),
      buttons: [...document.querySelectorAll('button')].filter((b) => b.offsetWidth).map((b) => clean(b.innerText || b.getAttribute('aria-label') || '').slice(0, 80)).filter(Boolean).slice(0, 80),
      inputs: [...document.querySelectorAll('input,select')].map((i) => ({ type: i.type, name: i.name, placeholder: i.placeholder, aria: i.getAttribute('aria-label'), visible: !!(i.offsetWidth || i.offsetHeight) })).slice(0, 40),
      links: [...document.querySelectorAll('a')].filter((a) => a.offsetWidth).map((a) => ({ text: clean(a.innerText).slice(0, 80), href: a.getAttribute('href') })).slice(0, 60),
      html: document.documentElement.outerHTML.slice(0, 20000),
    };
  });
  data.net = net;
  fs.writeFileSync(path.join(ROOT, 'data', 'search-results.json'), JSON.stringify(data, null, 2));
  fs.writeFileSync(path.join(ROOT, 'raw', 'search-results.html'), await resultsPage.content());
  console.log('TEXT LEN', data.bodyText.length);
  console.log(data.bodyText.slice(0, 9000));
  console.log('\nBUTTONS:', JSON.stringify(data.buttons));
  console.log('\nINPUTS:', JSON.stringify(data.inputs));
  console.log('\nLINKS:', JSON.stringify(data.links));
  console.log('\nNET:');
  for (const n of net) if (/api|search|flight|airport/i.test(n.url)) console.log(n.t, n.status || n.method, n.rt, n.url.slice(0, 200), n.post ? ('POST ' + n.post.slice(0, 300)) : '', n.json ? ('\n   JSON ' + n.json.slice(0, 500)) : '');
  await browser.close();
})();
