// FlyGhuri login / forgot-password / reset-password recon. All POSTs are mocked; nothing is sent to the live API.
const fs = require('fs');
const path = require('path');
const { launch, newPage, dumpControls, errorTexts, BASE, MOCK_POST } = require('./lib_recon');

const ROOT = path.resolve(__dirname, '..');
const SCREENS = path.join(ROOT, 'screens');
const DATA = path.join(ROOT, 'data');
const FAKE_EMAIL = 'uddol.recon@example.com';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { meta: { urls: ['/auth/login', '/auth/forgot-password', '/auth/reset-password?token=<dummy>'], captured_at: new Date().toISOString(), viewport: '1440x900', note: 'All POSTs to api.flyghuri.com were intercepted and fulfilled with local mocks; no credentials were entered and no live write call was made.' }, requests: [], steps: {} };

async function shot(page, name) { await page.screenshot({ path: path.join(SCREENS, name) }); }

async function styleProbe(page, sel) {
  return page.evaluate((sel) => {
    const g = (s, props) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      const o = { _sel: s, w: Math.round(r.width), h: Math.round(r.height) };
      props.forEach((p) => (o[p] = cs[p]));
      return o;
    };
    return {
      card: g('.bg-white.rounded-2xl', ['backgroundColor', 'borderRadius', 'boxShadow', 'borderColor', 'padding']),
      h1: g('h1', ['fontSize', 'fontWeight', 'color', 'lineHeight']),
      sub: g('h1 + p', ['fontSize', 'color']),
      input: g('input.block', ['height', 'fontSize', 'borderColor', 'borderRadius', 'paddingLeft']),
      label: g('label.absolute', ['fontSize', 'color', 'backgroundColor']),
      primaryBtn: g('button[type=submit]', ['backgroundColor', 'color', 'fontSize', 'fontWeight', 'borderRadius', 'height']),
      googleBtn: g('button:has(img[alt="Google"])', ['backgroundColor', 'borderColor', 'color', 'fontSize', 'fontWeight', 'borderRadius', 'height']),
      checkbox: g('input[type=checkbox]', ['width', 'height', 'borderRadius', 'borderColor']),
      rememberLabel: g('label.cursor-pointer span', ['fontSize', 'color']),
      forgotLink: g('a[href="/auth/forgot-password"]', ['fontSize', 'fontWeight', 'color']),
      signupLink: g('a[href="/auth/signup"]', ['fontSize', 'fontWeight', 'color']),
      legal: g('p.text-\\[10px\\]', ['fontSize', 'color', 'letterSpacing', 'fontWeight']),
      divider: g('.my-6 span', ['fontSize', 'color', 'fontWeight', 'letterSpacing']),
      oauthButtons: [...document.querySelectorAll('button')].map((b) => b.innerText.trim()).filter(Boolean),
      iframes: [...document.querySelectorAll('iframe')].map((f) => ({ src: f.src.slice(0, 120), title: f.title })),
    };
  }, sel);
}

(async () => {
  const browser = await launch();
  try {
    MOCK_POST['/auth/login'] = { status: 'success', code: 201, message: 'OTP has been sent to your email', data: { otp_required: true } };
    MOCK_POST['/auth/validate-login-otp'] = { status: 'success', code: 200, message: 'Login successful', data: { user: { id: 0, first_name: 'Recon', last_name: 'Tester', email: FAKE_EMAIL, user_type: 'B2C' }, token: { access: 'REDACTED', refresh: 'REDACTED' } } };

    const { ctx, page } = await newPage(browser, { width: 1440, height: 900 }, out.requests);
    await page.goto(BASE + '/auth/login', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#email', { timeout: 30000 });
    await sleep(2500);
    out.steps.login_initial = await dumpControls(page);
    out.steps.login_styles = await styleProbe(page);
    out.steps.login_links = await page.evaluate(() => [...document.querySelectorAll('a')].filter((a) => a.offsetParent !== null).map((a) => ({ text: a.innerText.trim().slice(0, 60), href: a.getAttribute('href'), target: a.getAttribute('target') })));
    await shot(page, '12-desktop-login-1440.png');

    // empty submit
    await page.click('button[type=submit]');
    await sleep(400);
    out.steps.login_empty_errors = await errorTexts(page);
    await shot(page, '13-desktop-login-errors-1440.png');

    // invalid email
    await page.fill('#email', 'not-an-email');
    await page.fill('#password', 'x');
    await page.click('button[type=submit]');
    await sleep(400);
    out.steps.login_invalid_email_errors = await errorTexts(page);

    // remember-me toggle state
    out.steps.remember_me = await page.evaluate(() => {
      const cb = document.querySelector('input[type=checkbox]');
      const before = cb.checked;
      cb.click();
      return { found: !!cb, id: cb.id || '', name: cb.name || '', aria: cb.getAttribute('aria-label') || '', default_checked: before, after_click: cb.checked, label_text: (cb.closest('label') || {}).innerText };
    });

    // Fake-credential login → mocked 201 → login OTP modal (shows the 2FA step without a real account)
    await page.fill('#email', FAKE_EMAIL);
    await page.fill('#password', 'NotARealPassword1!');
    await page.click('button[type=submit]');
    await page.waitForSelector('text=6-digit code', { timeout: 15000 });
    await sleep(700);
    out.steps.login_otp_modal_text = await page.evaluate(() => {
      const inputs = document.querySelectorAll('input[aria-label^="OTP digit"]');
      let root = inputs[0];
      for (let i = 0; i < 6 && root; i++) root = root.parentElement;
      return root ? root.innerText : null;
    });
    out.steps.login_otp_modal_controls = await dumpControls(page);
    out.steps.login_otp_state = await page.evaluate(() => ({
      otp_inputs: document.querySelectorAll('input[aria-label^="OTP digit"]').length,
      checkbox_labels: [...document.querySelectorAll('.fixed label')].map((l) => l.innerText.trim()),
      checkbox_checked: [...document.querySelectorAll('.fixed input[type=checkbox]')].map((c) => c.checked),
      verify_button: [...document.querySelectorAll('.fixed button')].map((b) => ({ text: b.innerText.trim(), disabled: b.disabled })).filter((x) => x.text),
      resend_text: [...document.querySelectorAll('.fixed p')].map((p) => p.innerText.trim()).filter((t) => /Resend|receive/.test(t)),
    }));
    await shot(page, '14-desktop-login-otp-modal-1440.png');

    // enter OTP, submit (validate-login-otp mocked) → should redirect to '/'
    const otps = await page.$$('input[aria-label^="OTP digit"]');
    await otps[0].click();
    await page.keyboard.type('123456');
    await sleep(200);
    await page.click('.fixed button:has-text("Verify & Sign In")');
    await sleep(1500);
    out.steps.after_login_otp = { url: page.url(), session_show_promo: await page.evaluate(() => sessionStorage.getItem('show_promo_popup')).catch(() => null) };

    // ---------- FORGOT ----------
    await page.goto(BASE + '/auth/forgot-password', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#email', { timeout: 30000 });
    await sleep(1500);
    out.steps.forgot_initial = await dumpControls(page);
    await shot(page, '15-desktop-forgot-password-1440.png');
    await page.click('button[type=submit]');
    await sleep(300);
    out.steps.forgot_empty_errors = await errorTexts(page);
    await page.fill('#email', 'bad');
    await page.click('button[type=submit]');
    await sleep(300);
    out.steps.forgot_invalid_errors = await errorTexts(page);
    await page.fill('#email', FAKE_EMAIL);
    await page.click('button[type=submit]');
    await page.waitForSelector('text=Check your inbox', { timeout: 15000 });
    await sleep(400);
    out.steps.forgot_success_text = await page.evaluate(() => {
      const el = [...document.querySelectorAll('div')].find((d) => d.innerText && d.innerText.includes('Check your inbox'));
      return el ? el.innerText.slice(0, 500) : null;
    });
    await shot(page, '20-desktop-forgot-password-success-1440.png');

    // ---------- RESET ----------
    await page.goto(BASE + '/auth/reset-password?token=recon-dummy-token', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#password', { timeout: 30000 });
    await sleep(1200);
    out.steps.reset_initial = await dumpControls(page);
    out.steps.reset_without_token = null;
    await shot(page, '16-desktop-reset-password-1440.png');
    await page.click('button[type=submit]');
    await sleep(300);
    out.steps.reset_empty_errors = await errorTexts(page);
    await page.fill('#password', 'weak');
    await page.fill('#confirmPassword', 'weak2');
    await page.click('button[type=submit]');
    await sleep(300);
    out.steps.reset_invalid_errors = await errorTexts(page);
    await page.fill('#password', 'Recon@Pass1');
    await page.fill('#confirmPassword', 'Recon@Pass1');
    await page.click('button[type=submit]');
    await page.waitForSelector('text=Password reset successful', { timeout: 15000 });
    await sleep(300);
    out.steps.reset_success_text = await page.evaluate(() => {
      const el = [...document.querySelectorAll('div')].find((d) => d.innerText && d.innerText.includes('Password reset successful'));
      return el ? el.innerText.slice(0, 400) : null;
    });
    await shot(page, '22-desktop-reset-password-success-1440.png');
    // reset page with missing token
    await page.goto(BASE + '/auth/reset-password', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#password', { timeout: 30000 }).catch(() => {});
    await sleep(1200);
    out.steps.reset_missing_token_text = await page.evaluate(() => document.body.innerText.slice(0, 700));
    out.steps.requests_after_forgot_reset = out.requests.filter((r) => r.method === 'POST');

    // ---------- MOBILE ----------
    await ctx.close();
    const m = await newPage(browser, { width: 390, height: 844 }, out.requests);
    await m.page.goto(BASE + '/auth/login', { waitUntil: 'domcontentloaded' });
    await m.page.waitForSelector('#email', { timeout: 30000 });
    await sleep(2000);
    out.steps.mobile_login = await dumpControls(m.page);
    await m.page.screenshot({ path: path.join(SCREENS, '19-mobile-login-390.png') });
    await m.ctx.close();
  } catch (e) {
    out.error = String(e && e.stack ? e.stack : e);
  } finally {
    out.finished_at = new Date().toISOString();
    fs.writeFileSync(path.join(DATA, 'login_recon.json'), JSON.stringify(out, null, 2));
    console.log('wrote login_recon.json', out.error ? 'WITH ERROR ' + out.error : 'ok', 'requests:', out.requests.length);
    await browser.close();
  }
})();
