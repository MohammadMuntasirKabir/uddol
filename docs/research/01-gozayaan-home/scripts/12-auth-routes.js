// Auth entry routes: /account/signin and signup
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const snap = async () => page.evaluate(() => {
    const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
    return {
      url: location.href, title: document.title,
      links: [...document.querySelectorAll('main a, .auth a, form a, a')].filter((a) => a.getBoundingClientRect().height > 0).map((a) => ({ t: clean(a.innerText).slice(0, 60), h: a.getAttribute('href') })).filter((x, i, arr) => arr.findIndex((y) => y.h === x.h && y.t === x.t) === i).slice(0, 40),
      inputs: [...document.querySelectorAll('input')].map((i) => ({ type: i.type, name: i.name, placeholder: i.placeholder, id: i.id })),
      buttons: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0).map((b) => clean(b.innerText).slice(0, 80)).slice(0, 20),
      text: clean(document.querySelector('#__layout')?.innerText || document.body.innerText).slice(0, 1400),
      cards: [...document.querySelectorAll('[class*="auth"], [class*="signin"], [class*="signup"], [class*="login"]')].slice(0, 6).map((e) => ({ cls: (e.className || '').toString().slice(0, 80), text: clean(e.innerText).slice(0, 300) })),
    };
  });
  const out = {};
  await page.goto('https://gozayaan.com/account/signin', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  out.signin = await snap();
  await page.screenshot({ path: '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/screens/raw/d-signin.png' });
  const signupHref = out.signin.links.find((l) => /sign up|signup|register/i.test(l.t))?.h;
  out.signupHref = signupHref;
  if (signupHref) {
    const url = signupHref.startsWith('http') ? signupHref : 'https://gozayaan.com' + signupHref;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);
    out.signup = await snap();
    await page.screenshot({ path: '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/screens/raw/d-signup.png' });
  }
  // forgot password
  const fp = out.signin.links.find((l) => /forgot/i.test(l.t));
  out.forgot = fp || null;
  fs.writeFileSync('/home/rownak/Projects/uddol/docs/research/01-gozayaan-home/data/auth-routes.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ signin: { url: out.signin.url, links: out.signin.links, inputs: out.signin.inputs, buttons: out.signin.buttons, text: out.signin.text.slice(0, 600) }, signupHref, signup: out.signup ? { url: out.signup.url, inputs: out.signup.inputs, buttons: out.signup.buttons, text: out.signup.text.slice(0, 800), links: out.signup.links } : null, forgot: out.forgot }, null, 1));
  await browser.close();
})().catch((e) => { console.error('ERR', e.stack); process.exit(1); });
