const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, shot } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);

  const dump = async () => page.evaluate(() => {
    const pops = [...document.querySelectorAll('.MuiPopover-paper, .MuiPopper-root, [role=presentation] .MuiPaper-root')].filter(e => e.getBoundingClientRect().width > 60);
    return pops.map(p => ({ text: p.innerText.replace(/\n+/g, ' | ').slice(0, 600), html: p.outerHTML.slice(0, 1200) }));
  });

  await page.getByText('Economy', { exact: true }).first().click();
  await page.waitForTimeout(1200);
  await shot(page, 'raw-cabin-popover.png');
  let d = await dump();
  console.log('CABIN POPOVER:', JSON.stringify(d, null, 1).slice(0, 2000));
  const cabin = d;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.mouse.click(700, 400);
  await page.waitForTimeout(500);

  await page.getByText('1 Traveller', { exact: true }).first().click();
  await page.waitForTimeout(1200);
  await shot(page, 'raw-traveller-popover.png');
  d = await dump();
  console.log('TRAVELLER POPOVER:', JSON.stringify(d, null, 1).slice(0, 2500));
  const traveller = d;
  // also grab buttons inside popover
  const btns = await page.evaluate(() => [...document.querySelectorAll('.MuiPopover-paper button, .MuiPopper-root button')].filter(b => b.getBoundingClientRect().width > 0).map(b => ({ text: b.innerText.trim().slice(0, 30), aria: b.getAttribute('aria-label') })));
  console.log('TRAVELLER BUTTONS', JSON.stringify(btns, null, 1));
  fs.writeFileSync(path.join(ROOT, 'raw', 'cabin-traveller-popovers.json'), JSON.stringify({ cabin, traveller, btns }, null, 2));
  await browser.close();
})();
