// Signin mode reveal probe + profile redirect check (GET only, no POST).
const fs = require('fs');
const path = require('path');
const { launch, newContext, attachNetLogger, sleep, shoot, OUT } = require('./lib');

(async () => {
  const browser = await launch();
  const out = {};
  const ctx = await newContext(browser, { mobile: false });
  const page = await ctx.newPage();
  const net = [];
  attachNetLogger(page, net);
  await page.route('**/*', (route) => {
    const m = route.request().method();
    if (m !== 'GET' && m !== 'OPTIONS' && !route.request().url().includes('cdn-cgi/rum')) { out.blocked = out.blocked || []; out.blocked.push(m + ' ' + route.request().url()); return route.abort(); }
    return route.continue();
  });
  await page.goto('https://takeoffbd.com/signin', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await sleep(1500);
  const grab = () => page.evaluate(() => ({
    text: document.body.innerText.split('MoCAT')[0].slice(0, 900),
    inputs: [...document.querySelectorAll('input')].filter((i) => i.getBoundingClientRect().width > 0).map((i) => ({ type: i.type, name: i.name, ph: i.placeholder, testid: i.getAttribute('data-testid'), max: i.maxLength })),
    buttons: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => ({ text: b.innerText.trim().slice(0, 40), type: b.type, testid: b.getAttribute('data-testid') })),
    testids: [...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')),
  }));
  out.initial = await grab();
  await page.locator('[data-testid="auth_email-button"]').click();
  await sleep(700);
  await shoot(page, 'signin-desktop-email-mode.png');
  out.emailMode = await grab();
  // try submitting empty (blocked POSTs)
  const submit = page.locator('button[type="submit"]').filter({ hasText: /^Sign In$/ }).first();
  if (await submit.count()) { await submit.click({ timeout: 3000 }).catch(() => {}); await sleep(800); }
  out.emailEmptySubmit = await grab();
  // reload then switch to phone mode
  await page.goto('https://takeoffbd.com/signin', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await sleep(1200);
  await page.locator('[data-testid="auth_phone-button"]').click({ timeout: 5000 });
  await sleep(700);
  await shoot(page, 'signin-desktop-phone-mode.png');
  out.phoneMode = await grab();
  // click "Sign In with Password"
  try { await page.getByText('Sign In with Password', { exact: true }).first().click({ timeout: 3000 }); await sleep(600); out.phonePassword = await grab(); } catch (e) { out.phonePasswordErr = String(e).slice(0, 150); }
  out.net = net.filter((n) => n.kind === 'request').map((n) => ({ m: n.method, u: n.url.split('?')[0] }));
  await ctx.close();

  // Profile redirect behaviour in browser
  const ctx2 = await newContext(browser, { mobile: false });
  const p2 = await ctx2.newPage();
  await p2.goto('https://takeoffbd.com/profile/my-bookings', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p2.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await sleep(1200);
  out.profileRedirect = { url: p2.url(), text: (await p2.evaluate(() => document.body.innerText)).split('MoCAT')[0].slice(0, 500) };
  await shoot(p2, 'profile-mybookings-redirect-desktop.png');
  await ctx2.close();

  const ctx3 = await newContext(browser, { mobile: true });
  const p3 = await ctx3.newPage();
  await p3.goto('https://takeoffbd.com/profile/support', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p3.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await sleep(1200);
  out.profileSupportMobile = { url: p3.url(), text: (await p3.evaluate(() => document.body.innerText)).split('MoCAT')[0].slice(0, 300) };
  await ctx3.close();

  fs.writeFileSync(path.join(OUT, 'data', 'signin-modes.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({
    initial: out.initial,
    emailMode: out.emailMode,
    emailEmptySubmit: out.emailEmptySubmit,
    phoneMode: out.phoneMode,
    phonePassword: out.phonePassword,
    phonePasswordErr: out.phonePasswordErr,
    profileRedirect: out.profileRedirect,
    profileSupportMobile: out.profileSupportMobile,
    blocked: out.blocked,
  }, null, 2).slice(0, 9000));
  await browser.close();
})();
