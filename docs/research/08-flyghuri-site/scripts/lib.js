// Shared Playwright helpers for FlyGhuri recon (read-only, anonymous).
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://flyghuri.com';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function launch() {
  const browser = await chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: UA,
    locale: 'en-US',
  });
  // Kill noisy third-party analytics at the network layer is NOT needed; we only observe.
  return { browser, context };
}

function attachNetLog(page, log) {
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith('data:') || u.includes('google-analytics') || u.includes('facebook.net')) return;
    if (r.resourceType() === 'xhr' || r.resourceType() === 'fetch' || r.resourceType() === 'document') {
      log.push({ t: 'req', method: r.method(), url: u, rt: r.resourceType(), post: r.postData() ? r.postData().slice(0, 500) : null });
    }
  });
  page.on('response', async (r) => {
    const u = r.url();
    if (u.startsWith('data:')) return;
    if (!['xhr', 'fetch', 'document'].includes(r.request().resourceType())) return;
    const entry = { t: 'res', status: r.status(), url: u, rt: r.request().resourceType() };
    try {
      const ct = r.headers()['content-type'] || '';
      if (ct.includes('json')) {
        const body = await r.text();
        entry.json = body.slice(0, 2500);
      }
    } catch (e) {}
    log.push(entry);
  });
}

async function dismissOverlays(page) {
  // cookie banners / chat widgets etc: remove common overlays by CSS only if present
  await page.evaluate(() => {
    const sels = ['#onesignal-slidedown-container', '.cky-consent-container', '[id*="cookie" i]', '[class*="cookie-banner" i]'];
    for (const s of sels) document.querySelectorAll(s).forEach((e) => { if (e && e.style) e.style.display = 'none'; });
  }).catch(() => {});
}

async function shot(page, name, opts = {}) {
  const file = path.join(ROOT, 'screens', name);
  await page.screenshot({ path: file, fullPage: false, ...opts });
  return file;
}

async function mobileShot(context, page, name) {
  // Take mobile screenshot on the SAME page (no reload): set viewport, wait, screenshot, restore.
  const file = path.join(ROOT, 'screens', name);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: file, fullPage: false });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  return file;
}

module.exports = { chromium, fs, path, ROOT, BASE, UA, launch, attachNetLog, shot, mobileShot, dismissOverlays };
