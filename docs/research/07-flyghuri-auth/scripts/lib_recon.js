// Shared recon helpers for FlyGhuri auth pages (Playwright, read-only, POSTs mocked).
const PW = '/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core';
const { chromium } = require(PW);

const BASE = 'https://flyghuri.com';
const API = 'https://api.flyghuri.com/api/v1';

const MOCK_POST = {
  '/auth/send-email-verification': { status: 'success', code: 200, message: 'Verification code sent successfully' },
  '/auth/verify-email-otp': { status: 'success', code: 200, message: 'Email verified', data: { email_verified_at: '2026-12-29T12:00:00.000000Z' } },
  '/auth/verify-email': { status: 'success', code: 200, message: 'Email verified' },
  '/auth/forgot-password': { status: 'success', code: 200, message: 'Reset link sent' },
  '/auth/reset-password': { status: 'success', code: 200, message: 'Password reset successful' },
  '/uploads/file': { status: 'success', code: 200, message: 'ok', data: { file_url: 'https://api.flyghuri.com/media/uploads/recon-doc.png' } },
};

async function launch() {
  return chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
}

async function newPage(browser, viewport, log) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: 'en-US' });
  const page = await ctx.newPage();
  page.on('request', (req) => {
    const u = req.url();
    if (u.startsWith('https://api.flyghuri.com') || u.startsWith('https://flyghuri.com/api')) {
      log.push({ method: req.method(), url: u.replace(API, '/api/v1'), postData: req.postData() ? req.postData().slice(0, 600) : null });
    }
  });
  page.on('console', (m) => {
    if (m.type() === 'error') log.push({ console_error: m.text().slice(0, 300) });
  });
  // Safety net: never let a POST hit the live API. GETs pass through (public reads).
  await ctx.route('https://api.flyghuri.com/**', async (route) => {
    const req = route.request();
    if (req.method() === 'GET') return route.continue();
    const path = new URL(req.url()).pathname.replace('/api/v1', '');
    const body = MOCK_POST[path] || { status: 'success', code: 200, message: 'mocked' };
    log.push({ mocked: true, method: req.method(), path, sent: req.postData() });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  // Google GSI script / popups are not needed for form recon; let them fail quietly.
  await ctx.route('https://accounts.google.com/**', (route) => route.abort());
  return { ctx, page };
}

// Enumerate visible form controls + buttons with labels/help/aria.
async function dumpControls(page) {
  return page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const textOf = (el) => (el ? (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ') : '');
    const labelFor = (el) => {
      // floating label: previous sibling of input inside relative wrapper
      const wrap = el.closest('div.relative') || el.parentElement;
      const lab = wrap ? wrap.querySelector('label') : null;
      return lab ? textOf(lab) : '';
    };
    const out = [];
    document.querySelectorAll('input, select, textarea, button, [role="combobox"]').forEach((el) => {
      if (!vis(el)) return;
      const id = el.id || '';
      const r = el.getBoundingClientRect();
      out.push({
        tag: el.tagName.toLowerCase(),
        id,
        name: el.getAttribute('name') || '',
        type: el.getAttribute('type') || '',
        placeholder: el.getAttribute('placeholder') || '',
        autocomplete: el.getAttribute('autocomplete') || '',
        inputmode: el.getAttribute('inputmode') || '',
        maxlength: el.getAttribute('maxlength') || '',
        required: el.hasAttribute('required') || el.getAttribute('aria-required') === 'true',
        disabled: el.disabled === true,
        readOnly: el.readOnly === true,
        ariaLabel: el.getAttribute('aria-label') || '',
        ariaInvalid: el.getAttribute('aria-invalid') || '',
        label: el.tagName === 'BUTTON' ? textOf(el) : labelFor(el),
        text: el.tagName === 'BUTTON' ? textOf(el) : '',
        value: el.tagName === 'BUTTON' ? '' : (el.value || '').slice(0, 40),
        checked: el.type === 'checkbox' ? el.checked : undefined,
        accept: el.getAttribute('accept') || '',
        cls: (el.className || '').toString().slice(0, 160),
        box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      });
    });
    return out;
  });
}

async function errorTexts(page) {
  return page.evaluate(() => {
    const out = [];
    document.querySelectorAll('p, span, div').forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || '').trim();
      if (!t) return;
      const s = getComputedStyle(el);
      const red = /rgb\(2[0-9]{2}, (?:[0-9]{1,2}|1[0-9]{2}), (?:[0-9]{1,2}|1[0-9]{2})\)/.test(s.color) || s.color === 'rgb(220, 38, 38)' || s.color === 'rgb(239, 68, 68)';
      if (red && t.length < 160) out.push(t);
    });
    return [...new Set(out)];
  });
}

module.exports = { launch, newPage, dumpControls, errorTexts, BASE, API, MOCK_POST };
