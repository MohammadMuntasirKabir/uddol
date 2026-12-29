// Re-run Business wizard to the Review step, scroll to bottom, capture the Uploaded Documents + actions area.
const path = require('path');
const { launch, newPage } = require('./lib_recon');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FAKE = 'uddol.recon@example.com';
(async () => {
  const browser = await launch();
  try {
    const { ctx, page } = await newPage(browser, { width: 1440, height: 900 }, []);
    await page.goto('https://flyghuri.com/auth/signup', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#firstName', { timeout: 30000 });
    await sleep(1500);
    await page.click('button:has-text("Business")');
    await sleep(500);
    await page.fill('#firstName', 'Recon');
    await page.fill('#lastName', 'Tester');
    await page.fill('#userEmail', FAKE);
    const phones = await page.$$('input[placeholder*="digits"]');
    await phones[0].fill('1712345678');
    await page.fill('#password', 'Recon@Pass1');
    await page.fill('#confirmPassword', 'Recon@Pass1');
    await page.click('button:has-text("Verify")');
    await page.waitForSelector('text=6-digit code', { timeout: 15000 });
    await sleep(400);
    const otp = await page.$$('input[aria-label^="OTP digit"]');
    await otp[0].click();
    await page.keyboard.type('123456');
    await sleep(200);
    await page.click('button:has-text("Verify Email")');
    await sleep(900);
    await page.click('button:has-text("Continue")');
    await sleep(600);
    await page.fill('#agencyName', 'Recon Demo Travels');
    await page.click('button:has-text("Continue")');
    await sleep(600);
    const tiny = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    for (const fi of await page.$$('input[type=file]')) { await fi.setInputFiles({ name: 'recon-doc.png', mimeType: 'image/png', buffer: tiny }); await sleep(600); }
    await page.click('button:has-text("Continue")');
    await sleep(800);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await sleep(600);
    await page.screenshot({ path: path.join(__dirname, '..', 'screens', '10-desktop-signup-business-step4-review-bottom-1440.png') });
    console.log('ok');
    await ctx.close();
  } catch (e) { console.log('ERR', e.message); } finally { await browser.close(); }
})();
