// Probe the home search widget DOM (no state changes besides opening the date picker).
const { fs, path, ROOT, BASE, launch } = require('./lib');
(async () => {
  const { browser, context } = await launch();
  const page = await context.newPage();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(2500);
  console.log('BODYLEN', (await page.evaluate(() => document.body.innerText.length)));
  const info = await page.evaluate(() => {
    const form = document.querySelector('form');
    const buttons = [...document.querySelectorAll('button')].filter((b) => b.offsetWidth).map((b) => ({
      text: b.innerText.replace(/\s+/g, ' ').trim().slice(0, 60), aria: b.getAttribute('aria-label'), title: b.getAttribute('title'),
      cls: (b.className || '').toString().slice(0, 100), type: b.type,
      rect: (() => { const r = b.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(),
    }));
    return {
      formHTML: form ? form.outerHTML.slice(0, 7000) : 'NO FORM',
      buttons: buttons.slice(0, 40),
      inputs: [...document.querySelectorAll('form input')].map((i) => i.outerHTML.slice(0, 300)),
    };
  });
  console.log('BUTTONS');
  info.buttons.forEach((b) => console.log(JSON.stringify(b)));
  console.log('INPUTS', info.inputs);
  console.log('FORM HTML\n', info.formHTML);
  fs.writeFileSync(path.join(ROOT, 'raw', 'home-widget-dom.txt'), info.formHTML + '\n\n' + JSON.stringify(info.buttons, null, 1));
  await browser.close();
})();
