// ShareTrip auth screens recon — read-only. POSTs to API are aborted so no auth attempt can leave the browser.
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function inspectForm(page) {
  return page.evaluate(() => {
    const vis = el => { const r = el.getBoundingClientRect(); const c = getComputedStyle(el); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden'; };
    const fields = [];
    document.querySelectorAll('input, textarea, select').forEach(el => {
      if (!vis(el)) return;
      const lab = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null;
      const wrapLabel = el.closest('label');
      fields.push({
        tag: el.tagName, type: el.getAttribute('type'), name: el.getAttribute('name'), id: el.id,
        placeholder: el.getAttribute('placeholder'), autocomplete: el.getAttribute('autocomplete'),
        aria: el.getAttribute('aria-label'), ariaInvalid: el.getAttribute('aria-invalid'),
        label: (lab && lab.innerText.trim()) || (wrapLabel && wrapLabel.innerText.trim()) || '',
        value: el.type === 'password' ? (el.value ? '[value len ' + el.value.length + ']' : '') : el.value,
        // nearest label-ish text
        near: (el.parentElement?.parentElement?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 140),
      });
    });
    const buttons = Array.from(document.querySelectorAll('button, [role=button], a.MuiButton-root')).filter(vis).map(b => ({
      tag: b.tagName, type: b.getAttribute('type'), text: (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 80),
      aria: b.getAttribute('aria-label'), disabled: b.disabled, href: b.getAttribute('href'),
      bg: getComputedStyle(b).backgroundColor, color: getComputedStyle(b).color, radius: getComputedStyle(b).borderRadius,
      w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height),
    }));
    const links = Array.from(document.querySelectorAll('a')).filter(vis).map(a => ({ text: a.innerText.trim().replace(/\s+/g, ' ').slice(0, 60), href: a.getAttribute('href') }));
    const text = Array.from(document.querySelectorAll('main, [class*=container i], form, body'))
      .map(e => e.innerText).filter(Boolean).sort((a, b) => a.length - b.length)[0] || '';
    return { fields, buttons, links: links.filter(l => l.href && !/^\/(flight|hotel|shop|holiday|visa|gift-card|about|terms|faq|hotel-sitemap|promotions|travel-guide)/.test(l.href)), text: text.slice(0, 4000) };
  });
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/sbin/chromium', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const out = {};
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  // block all mutating requests to the API
  const blocked = [];
  await page.route('**/*', route => {
    const req = route.request();
    if (req.method() !== 'GET' && req.method() !== 'OPTIONS') {
      blocked.push({ method: req.method(), url: req.url(), body: (req.postData() || '').slice(0, 300) });
      return route.abort();
    }
    return route.continue();
  });
  const api = [];
  page.on('request', r => {
    if (r.url().includes('api.sharetrip.net')) api.push({ method: r.method(), url: r.url(), body: r.postData() ? r.postData().slice(0, 400) : undefined });
  });

  // ---------------- LOGIN ----------------
  await page.goto('https://sharetrip.net/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4500);
  await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
  await page.screenshot({ path: path.join(OUT, 'screens', '40-login-desktop.png') });
  out.login = await inspectForm(page);
  out.loginUrl = page.url();

  // empty submit -> client validation messages (POSTs blocked)
  try {
    const btn = page.locator('button[type=submit], button:has-text("Sign in"), button:has-text("Sign In")').first();
    if (await btn.count()) {
      await btn.click({ timeout: 4000 });
      await sleep(1500);
      out.loginAfterEmptySubmit = await page.evaluate(() => document.body.innerText.slice(0, 2500));
      await page.screenshot({ path: path.join(OUT, 'screens', '41-login-validation.png') });
    }
  } catch (e) { out.loginSubmitErr = e.message.slice(0, 150); }

  // invalid-looking email then blur (no submit)
  try {
    const email = page.locator('input[type=email], input[name*=email i], input[placeholder*=mail i]').first();
    if (await email.count()) {
      await email.fill('not-an-email');
      await email.blur();
      await sleep(900);
      out.loginEmailBlur = await page.evaluate(() => document.body.innerText.slice(0, 2000));
    }
  } catch (e) {}

  // toggle password visibility
  try {
    const pw = page.locator('input[type=password]').first();
    await pw.fill('Abcd1234');
    await sleep(300);
    const iconBtn = page.locator('input[type=password] ~ button, button[aria-label*="password" i]').first();
    if (await iconBtn.count()) {
      await iconBtn.click();
      await sleep(400);
      out.loginPwTypeAfterToggle = await pw.getAttribute('type');
    }
    await pw.fill('');
  } catch (e) { out.pwToggleErr = e.message.slice(0, 120); }

  // forgot password link/page
  out.loginLinks = out.login.links;

  // ---------------- SIGNUP ----------------
  await page.goto('https://sharetrip.net/signup', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4500);
  await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
  await page.screenshot({ path: path.join(OUT, 'screens', '42-signup-desktop.png') });
  out.signup = await inspectForm(page);
  // scroll signup card to see full form (maybe taller than viewport)
  await page.evaluate(() => window.scrollTo(0, 400)); await sleep(500);
  await page.screenshot({ path: path.join(OUT, 'screens', '43-signup-desktop-scrolled.png') });

  // empty submit -> validation
  try {
    const btn = page.locator('button[type=submit], button:has-text("Sign Up"), button:has-text("Sign up"), button:has-text("Create")').first();
    if (await btn.count()) {
      await btn.click({ timeout: 4000 });
      await sleep(1500);
      out.signupAfterEmptySubmit = await page.evaluate(() => document.body.innerText.slice(0, 3000));
      await page.screenshot({ path: path.join(OUT, 'screens', '44-signup-validation.png') });
    }
  } catch (e) { out.signupSubmitErr = e.message.slice(0, 150); }

  // password rules: type progressively and capture helper text
  try {
    const pw = page.locator('input[type=password]').first();
    if (await pw.count()) {
      await pw.click();
      for (const val of ['a', 'abcdef', 'Abcd1234', 'Abcd1234!']) {
        await pw.fill(val);
        await sleep(600);
        const hint = await page.evaluate(() => {
          const el = document.querySelector('input[type=password]');
          const box = el.closest('.MuiFormControl-root') || el.parentElement.parentElement;
          return (box.innerText || '').trim().slice(0, 300);
        });
        out['signupPwHint_' + val.length] = { val, hint };
      }
      await pw.fill('');
    }
  } catch (e) { out.signupPwErr = e.message.slice(0, 150); }

  fs.writeFileSync(path.join(OUT, 'data', 'auth-explore.json'), JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(OUT, 'data', 'auth-blocked-posts.json'), JSON.stringify(blocked, null, 2));
  fs.writeFileSync(path.join(OUT, 'data', 'auth-api-requests.json'), JSON.stringify(api, null, 2));
  await ctx.close();

  // ---------------- MOBILE login/signup ----------------
  const mctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', locale: 'en-US',
  });
  const mp = await mctx.newPage();
  await mp.route('**/*', route => { const r = route.request(); return (r.method() !== 'GET' && r.method() !== 'OPTIONS') ? route.abort() : route.continue(); });
  await mp.goto('https://sharetrip.net/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);
  await mp.screenshot({ path: path.join(OUT, 'screens', '45-login-mobile.png') });
  await mp.goto('https://sharetrip.net/signup', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);
  await mp.screenshot({ path: path.join(OUT, 'screens', '46-signup-mobile.png') });
  await mp.screenshot({ path: path.join(OUT, 'screens', '47-signup-mobile-full.jpg'), fullPage: true, type: 'jpeg', quality: 60 });
  await mctx.close();

  // ---------------- FORGOT PASSWORD ----------------
  const fctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const fp = await fctx.newPage();
  await fp.route('**/*', route => { const r = route.request(); return (r.method() !== 'GET' && r.method() !== 'OPTIONS') ? route.abort() : route.continue(); });
  await fp.goto('https://sharetrip.net/forgot-password', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);
  await fp.screenshot({ path: path.join(OUT, 'screens', '48-forgot-password.png') });
  out.forgot = await inspectForm(fp);
  fs.writeFileSync(path.join(OUT, 'data', 'auth-explore.json'), JSON.stringify(out, null, 2));
  await fctx.close();

  console.log('login fields', out.login.fields.length, 'signup fields', out.signup.fields.length, 'blocked', blocked.length, 'api', api.length);
  await browser.close();
})();
