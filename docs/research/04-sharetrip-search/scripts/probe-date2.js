const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  await page.getByText('One Way', { exact: true }).first().click();
  await page.waitForTimeout(500);
  await page.mouse.click(954, 456);
  await page.waitForTimeout(1500);
  const out = await page.evaluate(() => {
    const res = {};
    const dd = document.querySelector('.DateRangePicker, .SingleDatePicker, [class*=DateInput]');
    res.ranges = [...document.querySelectorAll('[class*=DateRangePicker],[class*=SingleDatePicker],[class*=DayPicker],[class*=CalendarMonth],[class*=DateInput]')].slice(0, 20).map(e => ({
      cls: (e.className || '').toString().slice(0, 120),
      rect: (() => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(),
      vis: getComputedStyle(e).display + '/' + getComputedStyle(e).visibility + '/' + getComputedStyle(e).opacity,
      text: (e.innerText || '').slice(0, 300),
    }));
    const inp = document.querySelector('input[placeholder="Date"]');
    if (inp) {
      const r = inp.getBoundingClientRect();
      res.inpRect = [r.x, r.y, r.width, r.height];
      res.inpStyle = getComputedStyle(inp).display + '/' + getComputedStyle(inp).visibility + '/' + getComputedStyle(inp).opacity;
      res.inpParentHtml = inp.closest('div[class*=DateInput]')?.outerHTML.slice(0, 1500);
      res.inpFocused = document.activeElement === inp;
    }
    res.active = document.activeElement ? document.activeElement.outerHTML.slice(0, 300) : null;
    res.allDialogs = [...document.querySelectorAll('[role=dialog]')].map(d => ({ html: d.outerHTML.slice(0, 2000), rect: (() => { const r = d.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })() }));
    return res;
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'datepicker-dom.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 1).slice(0, 6000));
  await browser.close();
})();
