const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function launch() {
  const browser = await chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  return browser;
}

async function newContext(browser, viewport) {
  return browser.newContext({
    viewport,
    userAgent: UA,
    locale: 'en-US',
    timezoneId: 'Asia/Dhaka',
    deviceScaleFactor: 1,
  });
}

function attachNetLogger(context, outFile, opts = {}) {
  const records = [];
  const interesting = opts.interesting || /(api|search|flight|graphql|fare|airport|hotel|auth|login|price)/i;
  context.on('response', async (resp) => {
    try {
      const req = resp.request();
      const type = req.resourceType();
      if (!['xhr', 'fetch', 'document'].includes(type)) return;
      const url = req.url();
      if (!interesting.test(url)) return;
      const rec = {
        method: req.method(),
        url,
        status: resp.status(),
        type,
        reqContentType: req.headers()['content-type'] || null,
        postData: req.postData() ? req.postData().slice(0, 4000) : null,
        ts: Date.now(),
      };
      const ct = (resp.headers()['content-type'] || '');
      if (ct.includes('json')) {
        const body = await resp.text().catch(() => null);
        if (body) rec.bodySample = body.slice(0, 6000);
      }
      records.push(rec);
    } catch (e) { /* ignore */ }
  });
  return {
    records,
    save() {
      fs.writeFileSync(outFile, JSON.stringify(records, null, 2));
    },
  };
}

async function shot(page, name, fullPage = false) {
  const dir = path.join(ROOT, 'screens');
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, name);
  await page.screenshot({ path: p, fullPage });
  console.log('SHOT', p);
  return p;
}

module.exports = { ROOT, launch, newContext, attachNetLogger, shot };
