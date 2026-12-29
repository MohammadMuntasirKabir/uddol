// Auth page sub-flows: Sign Up link, Forgot Password link
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const out = {};
  await page.goto('https://gozayaan.com/account/signin', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  await page.locator('.auth-card .suggestions span:has-text("Sign Up")').click().catch((e) => out.signupErr = e.message);
  await page.waitForTimeout(3500);
  out.signup = await page.evaluate(() => ({
    url: location.href, title: document.title,
    text: document.querySelector('.auth-card')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 1000),
    inputs: [...document.querySelectorAll('input')].map((i) => ({ type: i.type, id: i.id, placeholder: i.placeholder })),
    buttons: [...document.querySelectorAll('.auth-card button, .auth-card .social-btn')].map((b) => b.innerText.replace(/\s+/g, ' ').trim().slice(0, 60)),
    links: [...document.querySelectorAll('a')].map((a) => ({ t: a.innerText.replace(/\s+/g, ' ').trim().slice(0, 40), h: a.getAttribute('href') })).filter((x) => x.h && /account|terms|policy/.test(x.h)).slice(0, 20),
  }));
  await page.screenshot({ path: '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/screens/raw/d-signup.png' });

  await page.goto('https://gozayaan.com/account/signin', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  await page.locator('.auth-card .additional-action span:has-text("Forgot Password")').click().catch((e) => out.forgotErr = e.message);
  await page.waitForTimeout(2500);
  out.forgot = await page.evaluate(() => ({ url: location.href, cardText: document.querySelector('.auth-card')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 700), inputs: [...document.querySelectorAll('input')].map((i) => ({ type: i.type, id: i.id, placeholder: i.placeholder })) }));
  await page.screenshot({ path: '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/screens/raw/d-forgot.png' });
  fs.writeFileSync('/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/data/auth-subflows.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
