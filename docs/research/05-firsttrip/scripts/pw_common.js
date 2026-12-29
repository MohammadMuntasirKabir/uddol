// Shared Playwright helpers for Firsttrip recon (read-only, anonymous).
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..');
const shots = path.join(OUT, 'screens');
const raw = path.join(OUT, 'raw');
fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(raw, { recursive: true });

async function launch() {
  return chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
}

function logNet(page, sink) {
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith('data:') || u.includes('/_next/static/media')) return;
    const rec = { method: r.method(), url: u, type: r.resourceType() };
    if (r.postData()) rec.postData = r.postData().slice(0, 600);
    sink.push(rec);
  });
}

async function shot(page, name, opts = {}) {
  const p = path.join(shots, name);
  await page.screenshot({ path: p, fullPage: !!opts.fullPage, type: 'png', ...opts });
  return p;
}

module.exports = { launch, logNet, shot, OUT, shots, raw };
