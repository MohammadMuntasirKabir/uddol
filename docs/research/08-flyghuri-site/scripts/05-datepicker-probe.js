// Probe: click One Way + departure date field, dump the date-picker UI.
const { fs, path, ROOT, BASE, launch, shot } = require('./lib');
(async () => {
  const { browser, context } = await launch();
  const page = await context.newPage();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);

  await page.getByRole('radio', { name: 'One Way' }).click().catch(async () => {
    await page.locator('button', { hasText: 'One Way' }).first().click();
  });
  await page.waitForTimeout(500);
  console.log('After One Way, body snippet:\n', (await page.evaluate(() => document.body.innerText)).slice(0, 600));

  // click the departure date div
  await page.mouse.click(800, 320);
  await page.waitForTimeout(1200);
  await shot(page, 'datepicker-probe.png');
  const pop = await page.evaluate(() => {
    // find calendar: visible container with day numbers/grid and month name
    const cands = [...document.querySelectorAll('div')].filter((d) => {
      const t = d.innerText || '';
      if (!/January|February|March|April|May|June|July|August|September|October|November|December/.test(t)) return false;
      if (!/\b(15|16|17|18|19|20)\b/.test(t)) return false;
      const r = d.getBoundingClientRect();
      return r.width > 200 && r.width < 500 && r.height > 150;
    }).map((d) => ({ text: d.innerText.replace(/\n+/g, ' | ').slice(0, 800), html: d.outerHTML.slice(0, 3000), rect: (() => { const r = d.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })() }));
    // buttons inside any date picker
    const btns = [...document.querySelectorAll('button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.width < 60 && r.height < 60 && r.width > 10 && r.top > 200 && r.top < 700;
    }).map((b) => ({ text: (b.innerText || '').trim(), aria: b.getAttribute('aria-label'), title: b.getAttribute('title'), cls: (b.className || '').toString().slice(0, 80), rect: (() => { const r = b.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })() }));
    return { cands: cands.slice(-2), btnCount: btns.length, btns: btns.slice(0, 60) };
  });
  console.log('POP COUNT', pop.cands.length);
  for (const c of pop.cands) { console.log('CAND rect', c.rect, '\nTEXT:', c.text, '\nHTML:', c.html.slice(0, 1500)); }
  console.log('BTNS', pop.btnCount);
  for (const b of pop.btns) console.log(JSON.stringify(b));
  await browser.close();
})();
