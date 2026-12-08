import { createRequire } from 'module';
const { chromium, devices } = createRequire(process.cwd() + '/')('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const COURT = { latitude: 40.7, longitude: -74.0 };
const PW = 'VenzeQA-2026';
const log = (...a) => console.log('•', ...a);
const browser = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
const ctx = async () => browser.newContext({ ...devices['iPhone 13'], geolocation: COURT, permissions: ['geolocation'], timezoneId: 'America/New_York', locale: 'en-US' });
const A = await (await ctx()).newPage(), B = await (await ctx()).newPage();
const errs = [];
for (const [n, p] of [['A', A], ['B', B]]) {
  p.on('pageerror', e => errs.push(`${n} pageerror: ${e.message}`));
  p.on('response', r => { if (r.status() >= 500) errs.push(`${n} ${r.status()} ${r.url()}`); });
}
const shot = (p, name) => p.screenshot({ path: `/tmp/vz/shots/${name}.png` });
const msg = async (p) => (await p.locator('.err,.okmsg').allInnerTexts()).join(' | ');

async function signin(p, email, handle, name) {
  await p.goto(BASE + '/login');
  await p.fill('#email', email); await p.fill('#password', PW);
  await p.click('button[type=submit]');
  await p.waitForURL(/onboarding|play/, { timeout: 20000 });
  await p.waitForLoadState('networkidle'); await p.waitForTimeout(1500);
  if (p.url().includes('onboarding')) {
    await shot(p, `${handle}-onboarding`);
    await p.fill('#name', name); await p.fill('#handle', handle); await p.fill('#area', 'Test Harbor');
    await p.fill('#birth', '1998-05-01');
    await p.click('button[type=submit]');
    await p.waitForURL(/\/play/, { timeout: 20000 });
  }
  log(handle, 'signed in →', new URL(p.url()).pathname);
}

await signin(A, 'qa-alpha@venze.test', 'qa_alpha', 'QA Alpha');
await signin(B, 'qa-bravo@venze.test', 'qa_bravo', 'QA Bravo');
await shot(A, '02-play-empty');

// clip
await A.goto(BASE + '/post/new'); await A.waitForLoadState('networkidle'); await A.waitForTimeout(1500);
await A.setInputFiles('input[type=file]', '/tmp/vz/clip.mp4');
await A.fill('#cap', 'QA test clip');
await A.click('button:has-text("Post")'); await A.waitForURL(/\/feed/, { timeout: 60000 }); await A.waitForTimeout(2500);
await shot(A, '10-feed'); log('feed posts:', await A.locator('.post').count());
await B.goto(BASE + '/feed'); await B.waitForLoadState('networkidle'); await B.waitForTimeout(2500);
await B.click('.post .rail button[aria-label=Like]'); await B.waitForTimeout(2000);
log('B liked:', await B.locator('.post .rail button[aria-label=Like]').first().innerText());
// goal
await A.goto(BASE + '/goals/weak-foot-50'); await A.waitForLoadState('networkidle'); await A.waitForTimeout(1500); await A.setInputFiles('input[type=file]', '/tmp/vz/clip.mp4');
await A.click('button:has-text("Send for review")'); await A.waitForURL(/goals\?sent/, { timeout: 60000 });
log('goal:', await msg(A)); await shot(A, '11-goals');
// crew chat
await A.goto(BASE + '/crew/chat'); await A.waitForLoadState('networkidle'); await A.waitForTimeout(1500); await A.fill('input[aria-label=Message]', 'Tonight 8 at the cage?'); await A.click('button[aria-label=Send]'); await A.waitForTimeout(2000);
log('chat bubbles:', await A.locator('.msg.me').count()); await shot(A, '12-chat');
await B.goto(BASE + '/notifications'); await B.waitForTimeout(1500); await shot(B, '13-activity');
log('B activity:', (await B.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 200));
await A.goto(BASE + '/play'); await A.waitForTimeout(2000); await shot(A, '14-play');
await A.goto(BASE + '/nearby'); await A.waitForTimeout(5000); await shot(A, '15-nearby');
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no page errors');
await browser.close();
