// Dump auth page structure (read-only, desktop viewport, no submits).
// Usage: node dump-auth.js
const path = require('path');
const fs = require('fs');
const { chromium } = require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');

const PAGES = [
  ['flyghuri', 'login', 'https://flyghuri.com/auth/login'],
  ['flyghuri', 'signup', 'https://flyghuri.com/auth/signup'],
  ['sharetrip', 'login', 'https://sharetrip.net/login'],
  ['sharetrip', 'signup', 'https://sharetrip.net/signup'],
  ['firsttrip', 'signin', 'https://firsttrip.com/signin'],
  ['firsttrip', 'signup', 'https://firsttrip.com/signup'],
  ['takeoffbd', 'signin', 'https://takeoffbd.com/signin'],
  ['takeoffbd', 'signup', 'https://takeoffbd.com/signup'],
];

const DUMP = () => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 2 && r.height > 2 && s.display !== 'none' && s.visibility !== 'hidden'; };
  const txt = (el) => (el.innerText || '').replace(/\s+/g, ' ').trim();
  const card = document.querySelector('[class*="auth-card" i], [class*="auth_card" i], form') || document.body;
  const cardText = (card.innerText || '').replace(/\n{2,}/g, '\n').trim().slice(0, 2500);
  return {
    url: location.href,
    title: document.title,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    headings: Array.from(document.querySelectorAll('h1,h2,h3,[class*="title" i]')).filter(vis).map(txt).filter(Boolean).slice(0, 12),
    fields: Array.from(document.querySelectorAll('input, select, textarea')).filter(vis).map(i => ({
      tag: i.tagName.toLowerCase(), type: i.getAttribute('type'), name: i.getAttribute('name'), id: i.id,
      placeholder: i.getAttribute('placeholder'), autocomplete: i.getAttribute('autocomplete'),
      ariaLabel: i.getAttribute('aria-label'), required: i.hasAttribute('required'),
    })),
    labels: Array.from(document.querySelectorAll('label')).filter(vis).map(txt).filter(Boolean).slice(0, 20),
    buttons: Array.from(document.querySelectorAll('button, [role="button"], input[type="submit"]')).filter(vis).map(b => txt(b) || b.getAttribute('value') || b.getAttribute('aria-label')).filter(Boolean).slice(0, 20),
    links: Array.from(document.querySelectorAll('a')).filter(vis).map(a => txt(a)).filter(Boolean).slice(0, 30),
    social: Array.from(document.querySelectorAll('[class*="google" i], [class*="social" i], [class*="oauth" i], iframe')).slice(0, 8).map(e => ({ tag: e.tagName, cls: String(e.className).slice(0, 80), txt: txt(e).slice(0, 80), src: (e.src || '').slice(0, 100) })),
    tabs: Array.from(document.querySelectorAll('[role="tab"], [class*="tab" i] button, [class*="tab" i] a')).filter(vis).map(txt).filter(Boolean).slice(0, 8),
    checkboxes: Array.from(document.querySelectorAll('input[type="checkbox"], input[type="radio"]')).slice(0, 8).map(c => ({ type: c.type, label: c.labels && c.labels[0] ? txt(c.labels[0]) : null, checked: c.checked })),
    cardText,
    fullTextSample: (document.body.innerText || '').replace(/\n{2,}/g, '\n').trim().slice(0, 1200),
  };
};

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const out = {};
  for (const [site, slug, url] of PAGES) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
    const page = await ctx.newPage();
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(5000);
      out[`${site}-${slug}`] = await page.evaluate(DUMP);
      console.log('OK', site, slug, 'fields', out[`${site}-${slug}`].fields.length);
    } catch (e) {
      out[`${site}-${slug}`] = { url, error: String(e).slice(0, 200) };
      console.log('ERR', site, slug, String(e).slice(0, 100));
    }
    await ctx.close();
  }
  fs.writeFileSync(path.join(ROOT, 'data', 'auth-forms.json'), JSON.stringify(out, null, 1));
  await browser.close();
})();
