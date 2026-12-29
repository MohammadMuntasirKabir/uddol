// Auth pages recon: /signin, /signup (+ soft-404 checks). No POST leaves the browser.
const fs = require('fs');
const path = require('path');
const { launch, newContext, attachNetLogger, sleep, shoot, OUT } = require('./lib');

const BLOCKED = [];
async function guard(page) {
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (req.method() !== 'GET' && req.method() !== 'OPTIONS') {
      BLOCKED.push({ method: req.method(), url: req.url(), postData: (req.postData() || '').slice(0, 300) });
      return route.abort();
    }
    return route.continue();
  });
}

const snapshot = (page) => page.evaluate(() => {
  const q = (s) => [...document.querySelectorAll(s)];
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  return {
    text: document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 2500),
    inputs: q('input').filter(vis).map((i) => ({ type: i.type, name: i.name, id: i.id, placeholder: i.placeholder, autocomplete: i.autocomplete, inputmode: i.inputMode, maxlength: i.maxLength, required: i.required, value: i.value })),
    selects: q('select').map((s) => ({ name: s.name, options: [...s.options].map((o) => o.value + ':' + o.text) })),
    buttons: q('button').filter(vis).map((b) => ({ text: b.innerText.trim().slice(0, 60), type: b.type, disabled: b.disabled, aria: b.getAttribute('aria-label') })),
    links: q('a').filter(vis).map((a) => ({ text: a.innerText.trim().slice(0, 50), href: a.getAttribute('href') })),
    html: (q('main').length ? q('main')[0] : document.body).innerHTML.slice(0, 18000),
  };
});

(async () => {
  const browser = await launch();
  const out = { blockedRequests: BLOCKED };

  // ---- /signin desktop ----
  let ctx = await newContext(browser, { mobile: false });
  let page = await ctx.newPage();
  await guard(page);
  const net = [];
  attachNetLogger(page, net);
  await page.goto('https://takeoffbd.com/signin', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await sleep(1800);
  await shoot(page, 'signin-desktop.png');
  out.signin = await snapshot(page);

  // click "Mobile Number" tab
  try {
    const mob = page.getByText('Mobile Number', { exact: true }).first();
    await mob.click({ timeout: 3000 });
    await sleep(600);
    await shoot(page, 'signin-desktop-mobile-tab.png');
    out.signinMobileTab = await snapshot(page);
  } catch (e) { out.signinMobileTabErr = String(e).slice(0, 200); }

  // try submitting empty form (blocked; just to see validation)
  try {
    const btn = page.getByRole('button', { name: /^Sign In$/ }).first();
    await btn.click({ timeout: 3000 });
    await sleep(900);
    out.signinEmptySubmit = { text: await page.evaluate(() => document.body.innerText.slice(0, 700)), blocked: BLOCKED.slice() };
  } catch (e) { out.signinEmptySubmitErr = String(e).slice(0, 300); }

  // inspect "with Testing" area
  out.signinHtmlButtons = await page.evaluate(() => [...document.querySelectorAll('button, a')].map((b) => ({ tag: b.tagName, text: (b.innerText || '').trim().slice(0, 80), href: b.getAttribute('href'), cls: (b.className || '').toString().slice(0, 120) })).filter((b) => b.text || b.href));
  out.signinNet = net;
  await ctx.close();

  // ---- /signup desktop ----
  ctx = await newContext(browser, { mobile: false });
  page = await ctx.newPage();
  await guard(page);
  const net2 = [];
  attachNetLogger(page, net2);
  await page.goto('https://takeoffbd.com/signup', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await sleep(1800);
  await shoot(page, 'signup-desktop.png');
  out.signup = await snapshot(page);

  // validation probes: empty email blur, bad email, empty mobile
  try {
    const email = page.locator('input[type="email"], input[placeholder*="Email" i], input[name*="email" i]').first();
    await email.click();
    await email.fill('not-an-email');
    await email.blur();
    await sleep(500);
    await page.getByRole('button', { name: /Send OTP/i }).first().click({ timeout: 3000 }).catch((e) => { out.sendOtpClickErr = String(e).slice(0, 200); });
    await sleep(700);
    await shoot(page, 'signup-desktop-bademail.png');
    out.signupBadEmail = { text: await page.evaluate(() => document.body.innerText.slice(0, 800)), blocked: BLOCKED.slice() };
  } catch (e) { out.signupBadEmailErr = String(e).slice(0, 300); }
  out.signupNet = net2;
  await ctx.close();

  // ---- /signin mobile ----
  ctx = await newContext(browser, { mobile: true });
  page = await ctx.newPage();
  await guard(page);
  await page.goto('https://takeoffbd.com/signin', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await sleep(1500);
  await shoot(page, 'signin-mobile.png');
  out.signinMobile = await snapshot(page);
  await ctx.close();

  // ---- /signup mobile ----
  ctx = await newContext(browser, { mobile: true });
  page = await ctx.newPage();
  await guard(page);
  await page.goto('https://takeoffbd.com/signup', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await sleep(1500);
  await shoot(page, 'signup-mobile.png');
  out.signupMobile = await snapshot(page);
  await ctx.close();

  // ---- soft-404 probes ----
  ctx = await newContext(browser, { mobile: false });
  page = await ctx.newPage();
  await guard(page);
  out.notFound = {};
  for (const p of ['login', 'register', 'forgot-password', 'this-route-does-not-exist-xyz']) {
    await page.goto('https://takeoffbd.com/' + p, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await sleep(900);
    out.notFound[p] = await page.evaluate(() => ({ title: document.title, url: location.href, text: document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 400) }));
    if (p === 'forgot-password') await shoot(page, 'forgot-password-404.png');
  }
  await ctx.close();

  fs.writeFileSync(path.join(OUT, 'data', 'auth.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({
    signin: { text: out.signin.text, inputs: out.signin.inputs, buttons: out.signin.buttons, links: out.signin.links },
    signinMobileTabInputs: out.signinMobileTab && out.signinMobileTab.inputs,
    emptySubmit: out.signinEmptySubmit,
    signup: { text: out.signup.text, inputs: out.signup.inputs, buttons: out.signup.buttons, links: out.signup.links },
    signupBadEmail: out.signupBadEmail,
    blocked: out.blockedRequests,
    notFound: out.notFound,
  }, null, 2).slice(0, 14000));
  await browser.close();
})();
