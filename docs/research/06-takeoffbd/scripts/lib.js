// Shared Playwright helpers for TakeoffBD recon (read-only, no auth/POST).
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');

const OUT = path.resolve(__dirname, '..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function launch() {
  return chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--lang=en-US'],
  });
}

async function newContext(browser, { mobile = false } = {}) {
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    userAgent: mobile
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
      : UA,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
    locale: 'en-US',
  });
  return ctx;
}

function attachNetLogger(page, log) {
  const redact = (s) => {
    if (!s) return s;
    return s
      .replace(/("(?:password|token|access_token|refresh_token|authorization|otp|secret)"\s*:\s*)"[^"]*"/gi, '$1"[REDACTED]"')
      .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/g, '$1[REDACTED]');
  };
  page.on('request', (req) => {
    const t = req.resourceType();
    if (['xhr', 'fetch'].includes(t)) {
      log.push({ kind: 'request', method: req.method(), url: req.url(), resourceType: t, postData: redact(req.postData() || null), headers: sanitizeHeaders(req.headers()) });
    }
  });
  page.on('response', async (res) => {
    const req = res.request();
    const t = req.resourceType();
    if (['xhr', 'fetch'].includes(t)) {
      let body = null;
      try {
        const ct = (res.headers()['content-type'] || '');
        if (ct.includes('json') || ct.includes('text')) body = (await res.text()).slice(0, 1200);
      } catch (e) {}
      log.push({ kind: 'response', status: res.status(), url: res.url(), method: req.method(), bodyPreview: redact(body) });
    }
  });
  page.on('document', (req) => {
    if (req.resourceType() === 'document') log.push({ kind: 'document', url: req.url() });
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') log.push({ kind: 'console-error', text: msg.text().slice(0, 300) });
  });
}

function sanitizeHeaders(h) {
  const out = {};
  for (const k of Object.keys(h || {})) {
    if (['cookie', 'authorization', 'set-cookie'].includes(k.toLowerCase())) out[k] = '[REDACTED]';
    else out[k] = h[k];
  }
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function shoot(page, name) {
  const p = path.join(OUT, 'screens', name);
  await page.screenshot({ path: p });
  return p;
}

module.exports = { launch, newContext, attachNetLogger, sleep, shoot, OUT, UA };
