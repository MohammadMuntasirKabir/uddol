const fs = require('fs');
const path = require('path');
const { ROOT, launch, newContext, shot } = require('./lib');

(async () => {
  const browser = await launch();
  const ctx = await newContext(browser, { width: 1440, height: 900 });
  const page = await ctx.newPage();
  await page.goto('https://sharetrip.net/flight', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  await page.getByText('One Way', { exact: true }).first().click();
  await page.waitForTimeout(600);

  const before = await page.evaluate(() => {
    const els = [...document.querySelectorAll('p,span,div')].filter(e => e.childElementCount === 0 && e.textContent.trim() === 'December');
    return els.map(e => {
      const r = e.getBoundingClientRect();
      const chain = [];
      let n = e;
      for (let i = 0; i < 6 && n; i++) { chain.push({ tag: n.tagName, cls: (n.className || '').toString().slice(0, 80), role: n.getAttribute('role'), tabindex: n.getAttribute('tabindex') }); n = n.parentElement; }
      const clickable = e.closest('button, [role=button], .MuiButtonBase-root, .MuiTouchRipple-root') || null;
      return { text: e.textContent, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], chain, clickableHtml: clickable ? clickable.outerHTML.slice(0, 800) : null };
    });
  });
  fs.writeFileSync(path.join(ROOT, 'raw', 'date-field-probe.json'), JSON.stringify(before, null, 2));
  console.log(JSON.stringify(before, null, 1).slice(0, 2500));

  if (before.length) {
    const [x, y, w, h] = before[0].rect;
    await page.mouse.click(x + w / 2, y + h / 2);
    await page.waitForTimeout(2000);
    await shot(page, 'raw-datepicker-open2.png');
    const after = await page.evaluate(() => {
      const out = { text: document.body.innerText.slice(0, 2500) };
      out.dialogs = [...document.querySelectorAll('[role=dialog],[role=grid],[class*=MuiPickers],[class*=MuiPopover],[class*=MuiPopper]')].map(d => ({
        tag: d.tagName, role: d.getAttribute('role'), cls: (d.className || '').toString().slice(0, 100),
        visible: d.getBoundingClientRect().width > 0, text: d.innerText.slice(0, 500),
        buttons: [...d.querySelectorAll('button')].slice(0, 60).map(b => ({ aria: b.getAttribute('aria-label'), text: b.innerText.trim().slice(0, 10), disabled: b.disabled, cls: (b.className || '').toString().slice(0, 60) }))
      }));
      out.inputs = [...document.querySelectorAll('input')].map(i => ({ type: i.type, placeholder: i.placeholder, value: i.value, aria: i.getAttribute('aria-label'), cls: (i.className||'').toString().slice(0,80) }));
      return out;
    });
    fs.writeFileSync(path.join(ROOT, 'raw', 'datepicker-after.json'), JSON.stringify(after, null, 2));
    console.log('AFTER dialogs:', JSON.stringify(after.dialogs, null, 1).slice(0, 4000));
    console.log('INPUTS', JSON.stringify(after.inputs.filter(i => i.type !== 'radio' && i.type !== 'checkbox'), null, 1).slice(0, 2000));
  }
  await browser.close();
})();
