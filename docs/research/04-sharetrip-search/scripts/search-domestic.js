const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, attachNetLogger, shot } = require('./lib');

async function clickByText(page, text, exact = true) {
  const loc = page.getByText(text, { exact });
  const n = await loc.count();
  console.log('clickByText', text, 'count', n);
  await loc.first().click({ timeout: 10000 });
}

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const net = attachNetLogger(ctx, path.join(ROOT, 'raw', 'net-search-domestic.json'), { interesting: /sharetrip|flight|search|airport/i });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);

  // One way
  await clickByText(page, 'One Way');
  await page.waitForTimeout(800);

  // Open date picker - click the element containing 'December'
  const dec = page.getByText('December', { exact: true }).first();
  console.log('December visible', await dec.isVisible().catch(() => false));
  await dec.click({ timeout: 10000 });
  await page.waitForTimeout(1500);
  await shot(page, 'raw-datepicker-open.png');
  // dump dialog text + buttons
  const dump = await page.evaluate(() => {
    const dialogs = [...document.querySelectorAll('[role=dialog], .MuiDialog-root, .MuiPopover-root, .MuiPopper-root')];
    return dialogs.map(d => ({
      cls: d.className, text: d.innerText.slice(0, 1200),
      buttons: [...d.querySelectorAll('button')].map(b => ({ aria: b.getAttribute('aria-label'), text: (b.innerText || '').trim().slice(0, 40) })),
    }));
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'datepicker-dump.json'), JSON.stringify(dump, null, 2));
  console.log(JSON.stringify(dump, null, 1).slice(0, 3000));

  // next month button
  const next = page.locator('button[aria-label*="next" i], button[title*="next" i], [aria-label*="Next" i]').first();
  console.log('next count', await next.count());
  if (await next.count()) {
    await next.click();
    await page.waitForTimeout(800);
  }
  await shot(page, 'raw-datepicker-jan.png');
  const day = page.locator('button:has-text("20"), [role=gridcell]:has-text("20")').filter({ visible: true }).first();
  // pick enabled day 20
  const candidates = page.locator('button.MuiPickersDay-root, button[role="gridcell"], [role="gridcell"] button');
  console.log('day candidates', await candidates.count());
  const texts = await candidates.allInnerTexts();
  console.log('days', texts.join(','));
  const target = page.locator('button.MuiPickersDay-root:not([disabled])', { hasText: /^20$/ }).first();
  if (await target.count()) {
    await target.click();
    await page.waitForTimeout(1000);
  } else {
    console.log('no target day button');
  }
  // If there is an OK/Done button
  for (const t of ['OK', 'Ok', 'Done', 'Select']) {
    const b = page.getByRole('button', { name: t, exact: true });
    if (await b.count()) { await b.first().click(); await page.waitForTimeout(500); console.log('clicked', t); }
  }
  await page.waitForTimeout(800);
  await shot(page, '02-search-filled-desktop.png');

  // dump current date labels
  const bodyNow = await page.evaluate(() => document.body.innerText.slice(0, 800));
  console.log('BODY NOW:', bodyNow.slice(0, 500));

  // Click Search
  const searchBtn = page.getByRole('button', { name: /search/i }).first();
  console.log('searchBtn count', await searchBtn.count());
  const anySearchText = await page.getByText(/^Search$/i).count();
  console.log('search text count', anySearchText);
  if (await searchBtn.count()) {
    await searchBtn.click();
  } else {
    // fall back: click button near the search icon at approx (1216, 465)
    await page.mouse.click(1216, 465);
  }
  await page.waitForTimeout(6000);
  console.log('URL AFTER SEARCH', page.url());
  await shot(page, '03-results-first-load.png');
  net.save();
  const relevant = net.records.filter(r => /api\.sharetrip|search/i.test(r.url));
  console.log('RELEVANT NET', relevant.length);
  for (const r of relevant) console.log(r.method, r.status, r.url.slice(0, 220), '\n   post:', (r.postData || '').slice(0, 600));
  fs.writeFileSync(path.join(ROOT, 'raw', 'results-url-after-search.txt'), page.url());
  await browser.close();
})();
