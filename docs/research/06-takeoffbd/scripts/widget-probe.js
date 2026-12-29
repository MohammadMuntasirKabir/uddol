// List data-testids + widget structure + datepicker structure on homepage.
const fs = require('fs');
const path = require('path');
const { launch, newContext, sleep, shoot, OUT } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  await page.goto('https://takeoffbd.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await sleep(2500);
  const out = {};
  out.testids = await page.evaluate(() => [...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')));
  out.buttons = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => ({ t: b.innerText.trim().slice(0, 40), testid: b.getAttribute('data-testid') })));
  // find the widget root: element containing "One Way" & "Traveller, Class" & "Search" but smallest area
  out.widgetHtml = await page.evaluate(() => {
    const cands = [...document.querySelectorAll('div')].filter((d) => { const t = d.innerText || ''; return t.includes('One Way') && t.includes('Traveller, Class') && t.includes('Regular Fare') && t.length < 800; });
    cands.sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height);
    const el = cands[0];
    if (!el) return null;
    const html = el.outerHTML.replace(/\s(?:srcSet|srcset|sizes)="[^"]*"/g, (m) => m.slice(0, 0)).replace(/<img[^>]*>/g, '<img/>').replace(/<svg.*?<\/svg>/gs, '');
    return { cls: el.className.toString(), rect: el.getBoundingClientRect().toJSON(), html: html.slice(0, 20000) };
  });
  // open date picker
  try {
    const dep = page.getByText('Departure', { exact: true }).first();
    const box = await dep.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + 30);
    await sleep(1000);
    await shoot(page, 'home-desktop-datepicker.png');
    out.datepicker = await page.evaluate(() => {
      const pops = [...document.querySelectorAll('div')].filter((d) => { const c = getComputedStyle(d); const r = d.getBoundingClientRect(); return (c.position === 'absolute' || c.position === 'fixed') && r.width > 250 && r.height > 150 && (d.innerText || '').match(/January 2027|Dec 2026|December 2026|Mo|Tu|We/); });
      const el = pops[pops.length - 1];
      return el ? { cls: el.className.toString().slice(0, 150), rect: el.getBoundingClientRect().toJSON(), text: el.innerText.slice(0, 700) } : null;
    });
  } catch (e) { out.dateErr = String(e).slice(0, 200); }
  fs.writeFileSync(path.join(OUT, 'data', 'home-widget.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ testids: out.testids, buttons: out.buttons, datepicker: out.datepicker, widgetCls: out.widgetHtml && out.widgetHtml.cls, widgetRect: out.widgetHtml && out.widgetHtml.rect }, null, 2).slice(0, 5000));
  fs.writeFileSync(path.join(OUT, 'raw', 'widget.html'), (out.widgetHtml && out.widgetHtml.html) || '');
  await browser.close();
})();
