// FlyGhuri signup deep recon: individual + business wizard + OTP + validation (read-only; POSTs mocked).
const fs = require('fs');
const path = require('path');
const { launch, newPage, dumpControls, errorTexts, BASE } = require('./lib_recon');

const ROOT = path.resolve(__dirname, '..');
const SCREENS = path.join(ROOT, 'screens');
const DATA = path.join(ROOT, 'data');
const FAKE_EMAIL = 'uddol.recon@example.com';
const FAKE_PASS = 'Recon@Pass1'; // NB: '#' is NOT accepted by their regex (only @$!%*?&)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { meta: { url: BASE + '/auth/signup', captured_at: new Date().toISOString(), viewport: '1440x900', note: 'All POSTs to api.flyghuri.com were intercepted and fulfilled with mocks; no live write calls were made.' }, requests: [], steps: {} };

async function shot(page, name) {
  await page.screenshot({ path: path.join(SCREENS, name) });
}

async function styleProbe(page) {
  return page.evaluate(() => {
    const g = (sel, props) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const o = { _sel: sel, w: Math.round(r.width), h: Math.round(r.height) };
      props.forEach((p) => (o[p] = s[p]));
      return o;
    };
    const card = document.querySelector('.bg-white.rounded-2xl');
    return {
      body: g('body', ['backgroundColor', 'fontFamily', 'fontSize', 'color']),
      card: g('.bg-white.rounded-2xl', ['backgroundColor', 'borderRadius', 'boxShadow', 'borderColor', 'padding', 'maxWidth']),
      h2: g('h2', ['fontSize', 'fontWeight', 'color', 'letterSpacing', 'lineHeight']),
      subtext: g('h2 + p', ['fontSize', 'color']),
      tabActive: g('.bg-gray-100.rounded-xl button.bg-white', ['backgroundColor', 'color', 'fontSize', 'fontWeight', 'borderRadius', 'padding']),
      tabIdle: g('.bg-gray-100.rounded-xl button:not(.bg-white)', ['color', 'fontSize', 'fontWeight']),
      input: g('input.block', ['height', 'fontSize', 'borderColor', 'borderRadius', 'color', 'paddingLeft', 'paddingRight', 'backgroundColor']),
      inputLabel: g('label.absolute', ['fontSize', 'color', 'backgroundColor', 'paddingLeft', 'paddingRight']),
      primaryBtn: g('button[type=submit]', ['backgroundColor', 'color', 'fontSize', 'fontWeight', 'borderRadius', 'paddingTop', 'paddingBottom', 'boxShadow']),
      verifyBtn: g('button[type=button]', ['backgroundColor', 'color', 'fontSize', 'fontWeight', 'borderRadius', 'borderColor', 'paddingTop', 'paddingBottom']),
      errorText: g('.text-red-600', ['fontSize', 'color']),
      helperText: g('p.text-\\[10px\\]', ['fontSize', 'color']),
      trustRow: g('.text-\\[10px\\].text-gray-400', ['fontSize', 'color', 'letterSpacing', 'fontWeight']),
      root: g('html', ['backgroundColor']),
      primaryVars: (() => { const s = getComputedStyle(document.documentElement); return { p50: s.getPropertyValue('--primary-50').trim(), p100: s.getPropertyValue('--primary-100').trim(), p500: s.getPropertyValue('--primary-500').trim(), p600: s.getPropertyValue('--primary-600').trim(), p700: s.getPropertyValue('--primary-700').trim(), p800: s.getPropertyValue('--primary-800').trim(), tone: document.documentElement.dataset.primaryTone || null }; })(),
      fonts: [...new Set([...document.fonts].map((f) => f.family + ' ' + f.weight))].slice(0, 12),
    };
  });
}

(async () => {
  const browser = await launch();
  try {
    const { ctx, page } = await newPage(browser, { width: 1440, height: 900 }, out.requests);
    await page.goto(BASE + '/auth/signup', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#firstName', { timeout: 30000 });
    await sleep(2500); // let country/currency GETs settle

    // ---------- INDIVIDUAL ----------
    out.steps.individual_initial = await dumpControls(page);
    out.steps.styles = await styleProbe(page);
    await shot(page, '01-desktop-signup-individual-1440.png');

    // empty submit
    await page.click('button[type=submit]');
    await sleep(400);
    out.steps.individual_empty_errors = await errorTexts(page);
    await shot(page, '02-desktop-signup-individual-errors-1440.png');

    // invalid values
    await page.fill('#firstName', 'Recon');
    await page.fill('#lastName', 'Tester');
    await page.fill('#email', 'not-an-email');
    await page.fill('#password', 'short');
    await page.fill('#confirmPassword', 'different');
    await page.click('button[type=submit]');
    await sleep(400);
    out.steps.individual_invalid_errors = await errorTexts(page);

    // Verify button with invalid email
    await page.click('button:has-text("Verify")');
    await sleep(500);
    out.steps.individual_verify_invalid = await errorTexts(page);
    out.steps.requests_after_invalid_verify = out.requests.filter((r) => r.method === 'POST');

    // Auto Generate
    await page.click('button:has-text("Auto Generate")');
    await sleep(300);
    out.steps.auto_generate = await page.evaluate(() => {
      const p = document.querySelector('#password');
      const c = document.querySelector('#confirmPassword');
      return { password_type: p.type, password_len: p.value.length, has_upper: /[A-Z]/.test(p.value), has_lower: /[a-z]/.test(p.value), has_digit: /\d/.test(p.value), has_special: /[@$!%*?&]/.test(p.value), confirm_equals_password: c.value === p.value, confirm_type: c.type };
    });

    // Password hint text present?
    out.steps.password_hint = await page.evaluate(() => {
      const el = [...document.querySelectorAll('p')].find((p) => p.textContent.includes('Must be at least 8 characters'));
      return el ? el.textContent.trim() : null;
    });

    // Verify with fake email -> mocked
    await page.fill('#email', FAKE_EMAIL);
    await page.click('button:has-text("Verify")');
    await page.waitForSelector('text=We\'ve sent a 6-digit code', { timeout: 15000 });
    await sleep(600);
    out.steps.otp_modal_controls = await dumpControls(page);
    out.steps.otp_modal_text = await page.evaluate(() => {
      const portal = document.querySelector('.fixed[class*="z-\\[999999\\]"]');
      return portal ? portal.innerText : null;
    });
    await shot(page, '03-desktop-signup-otp-modal-1440.png');

    // try verify OTP empty (button disabled)
    out.steps.otp_button_disabled_when_empty = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /Verify Email|Verify & Sign In/.test(x.innerText));
      return b ? b.disabled : null;
    });

    // fill OTP
    const otpInputs = await page.$$('input[aria-label^="OTP digit"]');
    out.steps.otp_input_count = otpInputs.length;
    await otpInputs[0].click();
    await page.keyboard.type('123456');
    await sleep(300);
    await page.click('button:has-text("Verify Email")');
    await sleep(1200);
    out.steps.individual_verified_text = await page.evaluate(() => {
      const el = [...document.querySelectorAll('span')].find((s) => /Verified/.test(s.innerText));
      return el ? el.innerText.trim() : null;
    });
    await shot(page, '04-desktop-signup-individual-verified-1440.png');

    // submit again with verified email but empty required + mismatched -> collect errors
    await page.fill('#password', '');
    await page.fill('#confirmPassword', '');
    await page.fill('input[placeholder*="digits"]', '');
    await page.click('button[type=submit]');
    await sleep(400);
    out.steps.individual_post_verify_errors = await errorTexts(page);
    out.steps.post_calls_so_far = out.requests.filter((r) => r.method === 'POST');

    // tab switch state loss check
    await page.fill('#firstName', 'PersistCheck');
    await page.click('button:has-text("Business")');
    await sleep(500);
    await page.click('button:has-text("Individual")');
    await sleep(500);
    out.steps.tab_switch_resets = await page.evaluate(() => ({
      firstName_value_after_switch_back: (document.querySelector('#firstName') || {}).value,
      email_value_after_switch_back: (document.querySelector('#email') || {}).value,
      verified_badge: [...document.querySelectorAll('span')].some((s) => /Verified/.test(s.innerText)),
      errors_visible: [...document.querySelectorAll('p.text-red-600')].map((p) => p.innerText),
    }));

    out.steps.tabs = await page.evaluate(() => [...document.querySelectorAll('.bg-gray-100.rounded-xl button')].map((b) => ({ text: b.innerText.trim(), active: b.className.includes('bg-white'), aria: b.getAttribute('aria-selected'), role: b.getAttribute('role') })));

    // ---------- BUSINESS ----------
    await page.click('button:has-text("Business")');
    await sleep(700);
    // ensure individual points didn't move; reset any lingering value
    out.steps.business_step1_controls = await dumpControls(page);
    out.steps.business_wizard_labels = await page.evaluate(() => [...document.querySelectorAll('.rounded-full')].map((e) => e.innerText.trim()).filter(Boolean));
    await shot(page, '05-desktop-signup-business-step1-user-info-1440.png');

    await page.click('button:has-text("Continue")');
    await sleep(400);
    out.steps.business_step1_empty_errors = await errorTexts(page);
    await shot(page, '06-desktop-signup-business-step1-errors-1440.png');

    // fill step 1 (mocked email verify, same as individual)
    await page.fill('#firstName', 'Recon');
    await page.fill('#lastName', 'Tester');
    await page.fill('#userEmail', FAKE_EMAIL);
    const phoneInputs = await page.$$('input[placeholder*="digits"]');
    out.steps.business_phone_inputs = phoneInputs.length;
    await phoneInputs[0].fill('1712345678');
    await page.fill('#password', FAKE_PASS);
    await page.fill('#confirmPassword', FAKE_PASS);
    // verify email to satisfy "Please verify your email address"
    await page.click('button:has-text("Verify")');
    await page.waitForSelector('text=We\'ve sent a 6-digit code', { timeout: 15000 });
    await sleep(500);
    const otp2 = await page.$$('input[aria-label^="OTP digit"]');
    await otp2[0].click();
    await page.keyboard.type('123456');
    await sleep(200);
    await page.click('button:has-text("Verify Email")');
    await sleep(1000);

    // Continue: W=0 -> W=1 (Company Information)
    await page.click('button:has-text("Continue")');
    await sleep(700);
    out.steps.business_step1_after_continue = await page.evaluate(() => ({
      step_labels: [...document.querySelectorAll('.rounded-full')].map((e) => e.innerText.trim()),
      errors: [...document.querySelectorAll('p.text-red-600')].map((p) => p.innerText),
      visible_ids: [...document.querySelectorAll('input,button')].filter((el) => el.offsetParent !== null).map((el) => el.id || el.innerText.trim().slice(0, 40)),
    }));
    out.steps.business_step1b_controls = await dumpControls(page);
    await shot(page, '06-desktop-signup-business-step2-company-info-1440.png');

    // open country select (searchable combobox)
    const countryBox = await page.evaluate(() => {
      const el = [...document.querySelectorAll('div')].find((d) => d.className && typeof d.className === 'string' && d.className.includes('block px-2.5') && /Select Country/.test(d.innerText));
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), h: Math.round(r.height) };
    });
    out.steps.country_trigger_box = countryBox;
    out.steps.country_trigger_found = !!countryBox;
    if (countryBox) {
      await page.mouse.click(countryBox.x, countryBox.y);
      await sleep(700);
      out.steps.country_dropdown = await page.evaluate(() => {
        const opts = [...document.querySelectorAll('[data-option-index]')];
        return { count: opts.length, first5: opts.slice(0, 5).map((o) => o.innerText.trim().replace(/\s+/g, ' ')), has_search: !!document.querySelector('input[placeholder*="Search countries"]') };
      });
      await shot(page, '07-desktop-signup-business-country-dropdown-1440.png');
      await page.keyboard.press('Escape');
      await sleep(300);
    }

    // fill minimal agency data (mock, non-personal)
    await page.fill('#agencyName', 'Recon Demo Travels');
    await page.fill('#iataNumber', '00-0 0000 0');
    await page.fill('#address', 'Recon Road 1');
    const ph2 = await page.$$('input[placeholder*="digits"]');
    if (ph2[1]) await ph2[1].fill('1712345679');
    await page.click('button:has-text("Continue")');
    await sleep(700);

    out.steps.business_step2_controls = await dumpControls(page);
    await shot(page, '08-desktop-signup-business-step3-upload-documents-1440.png');

    await page.click('button:has-text("Continue")');
    await sleep(400);
    out.steps.business_step2_empty_errors = await errorTexts(page);
    await shot(page, '10-desktop-signup-business-step2-errors-1440.png');

    // Upload two tiny local PNGs (POST to /uploads/file is mocked by lib route) to reach step 3
    out.steps.upload_result = [];
    const fileInputs = await page.$$('input[type=file]');
    out.steps.file_input_count = fileInputs.length;
    const tinyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    for (const fi of fileInputs) {
      await fi.setInputFiles({ name: 'recon-doc.png', mimeType: 'image/png', buffer: tinyPng });
      await sleep(900);
    }
    out.steps.after_upload_errors = await errorTexts(page);
    await shot(page, '11-desktop-signup-business-step2-filled-1440.png');
    await page.click('button:has-text("Continue")');
    await sleep(800);

    // W=3: Review
    out.steps.review_controls = await dumpControls(page);
    out.steps.review_text = await page.evaluate(() => {
      const el = [...document.querySelectorAll('div')].find((d) => d.innerText && d.innerText.includes('Please review your information carefully'));
      return el ? el.innerText.slice(0, 2600) : null;
    });
    await shot(page, '09-desktop-signup-business-step4-review-1440.png');

    // open confirmation modal but cancel
    await page.click('button:has-text("Register Agency")');
    await sleep(600);
    out.steps.confirm_modal_text = await page.evaluate(() => {
      const el = [...document.querySelectorAll('div')].find((d) => d.innerText && d.innerText.includes('Submit Agency Registration?'));
      return el ? el.innerText.slice(0, 600) : null;
    });
    await shot(page, '11-desktop-signup-business-confirm-modal-1440.png');
    const reviewAgain = await page.$('button:has-text("Review Again")');
    if (reviewAgain) await reviewAgain.click();
    await sleep(400);

    // ---------- MOBILE ----------
    await ctx.close();
    const m = await newPage(browser, { width: 390, height: 844 }, out.requests);
    await m.page.goto(BASE + '/auth/signup', { waitUntil: 'domcontentloaded' });
    await m.page.waitForSelector('#firstName', { timeout: 30000 });
    await sleep(2000);
    out.steps.mobile_individual = await dumpControls(m.page);
    await m.page.screenshot({ path: path.join(SCREENS, '17-mobile-signup-individual-390.png') });
    await m.page.click('button:has-text("Business")');
    await sleep(700);
    out.steps.mobile_business = await dumpControls(m.page);
    await m.page.screenshot({ path: path.join(SCREENS, '18-mobile-signup-business-390.png') });
    await m.ctx.close();
  } catch (e) {
    out.error = String(e && e.stack ? e.stack : e);
  } finally {
    out.finished_at = new Date().toISOString();
    fs.writeFileSync(path.join(DATA, 'signup_recon.json'), JSON.stringify(out, null, 2));
    console.log('wrote signup_recon.json', out.error ? 'WITH ERROR ' + out.error : 'ok', 'requests:', out.requests.length);
    await browser.close();
  }
})();
