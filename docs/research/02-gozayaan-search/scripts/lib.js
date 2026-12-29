// Shared helpers for GoZayaan recon (read-only, logged-out).
const fs = require('fs');
const path = require('path');
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');

const ROOT = path.resolve(__dirname, '..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function launch() {
  return chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
}

function attachNet(page, tag, outFile) {
  const out = outFile || path.join(ROOT, 'raw', `network-${tag}.jsonl`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const seen = [];
  page.on('response', async (res) => {
    try {
      const req = res.request();
      const url = req.url();
      const rt = req.resourceType();
      const interesting = rt === 'xhr' || rt === 'fetch' || /\.(json|graphql)(\?|$)/.test(url);
      if (!interesting) return;
      const entry = {
        ts: new Date().toISOString(),
        tag,
        method: req.method(),
        url,
        resourceType: rt,
        status: res.status(),
        reqHeaders: sanitizeHeaders(req.headers()),
        postData: req.postData() ? redact(req.postData()).slice(0, 6000) : null,
      };
      try {
        const body = await res.text();
        entry.responseSnippet = redact(body).slice(0, 12000);
        entry.responseBytes = body.length;
        entry.contentType = res.headers()['content-type'] || '';
      } catch (e) { entry.responseErr = String(e).slice(0, 200); }
      seen.push(entry);
      fs.appendFileSync(out, JSON.stringify(entry) + '\n');
    } catch (e) { /* ignore listener errors */ }
  });
  page.on('requestfailed', (req) => {
    try {
      const url = req.url();
      if (req.resourceType() === 'xhr' || req.resourceType() === 'fetch') {
        fs.appendFileSync(out, JSON.stringify({ ts: new Date().toISOString(), tag, failed: url, reason: req.failure() && req.failure().errorText }) + '\n');
      }
    } catch (e) {}
  });
  return seen;
}

function sanitizeHeaders(h) {
  const drop = ['cookie', 'authorization', 'set-cookie', 'x-api-key', 'x-auth-token'];
  const out = {};
  for (const [k, v] of Object.entries(h || {})) {
    if (drop.includes(k.toLowerCase())) { out[k] = '[REDACTED]'; continue; }
    out[k] = String(v).length > 200 ? String(v).slice(0, 200) + '…' : String(v);
  }
  return out;
}

// Redact long tokens / emails / phone-like strings from captured text.
function redact(s) {
  if (typeof s !== 'string') return s;
  return s
    .replace(/(eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,})/g, '[JWT_REDACTED]')
    .replace(/("(?:token|access_token|refresh_token|authorization|password|secret|api_key|apiKey|session_id|sessionId)"\s*:\s*")[^"]+(")/gi, '$1[REDACTED]$2')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL_REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+\/-]+=*/gi, '$1[REDACTED]');
}

async function shot(page, name, opts = {}) {
  const dir = path.join(ROOT, 'screens');
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, name.endsWith('.png') || name.endsWith('.jpg') ? name : name + '.png');
  await page.screenshot({ path: p, fullPage: !!opts.fullPage, type: p.endsWith('.jpg') ? 'jpeg' : 'png', quality: p.endsWith('.jpg') ? 80 : undefined });
  console.log('SHOT', p);
  return p;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function dumpText(sel, limit = 4000) {
  // helper snippet for page.evaluate
  return `(() => { const el = document.querySelector(${JSON.stringify(sel)}); return el ? el.innerText.slice(0, ${limit}) : null; })()`;
}

module.exports = { ROOT, UA, launch, attachNet, shot, sleep, redact };
