// Expand all 19 Terms & Conditions accordion sections and dump full text.
const { fs, path, ROOT, BASE, launch, shot } = require('./lib');
(async () => {
  const { browser, context } = await launch();
  const page = await context.newPage();
  await page.goto(BASE + '/terms-and-conditions', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  const count = await page.evaluate(() => document.querySelectorAll('button h2').length);
  console.log('sections:', count);
  const sections = [];
  for (let i = 0; i < count; i++) {
    const txt = await page.evaluate((i) => {
      const btns = [...document.querySelectorAll('button')].filter((b) => b.querySelector('h2'));
      const b = btns[i];
      if (!b) return null;
      if (b.getAttribute('aria-expanded') === 'false' || !b.parentElement.innerText.includes('\n')) {
        // click to expand; accordion may close others
      }
      b.click();
      return null;
    }, i);
    await page.waitForTimeout(200);
    const content = await page.evaluate((i) => {
      const btns = [...document.querySelectorAll('button')].filter((b) => b.querySelector('h2'));
      const b = btns[i];
      // section container: the parent of the button that contains the heading + panel
      let c = b.parentElement;
      // find nearest ancestor whose text includes the heading and more than heading
      while (c && c.parentElement && c.innerText.trim().split('\n').length < 2) c = c.parentElement;
      return { heading: b.querySelector('h2').innerText, containerText: (c ? c.innerText : '').trim() };
    }, i);
    sections.push(content);
    if (i === 1) await shot(page, 'terms-expanded-desktop.png').catch(() => {});
  }
  const uniq = [];
  for (const s of sections) if (s && !uniq.find((u) => u.heading === s.heading)) uniq.push(s);
  fs.writeFileSync(path.join(ROOT, 'data', 'terms-sections.json'), JSON.stringify(uniq, null, 2));
  for (const s of uniq) console.log('\n### ' + s.heading + '\n' + s.containerText);
  await browser.close();
})();
