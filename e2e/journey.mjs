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

await A.goto(BASE + '/welcome'); await shot(A, '01-welcome');
await signin(A, 'qa-alpha@venze.test', 'qa_alpha', 'QA Alpha');
await signin(B, 'qa-bravo@venze.test', 'qa_bravo', 'QA Bravo');
await shot(A, '02-play-empty');

// crew
await A.goto(BASE + '/crews/new');
await A.fill('#name', 'QA Night Shift'); await A.fill('#tag', 'QAN');
await A.click('button[type=submit]'); await A.waitForURL(/\/crew$/, { timeout: 20000 });
log('crew created'); await shot(A, '03-crew');

// court
await A.goto(BASE + '/courts/new'); await A.waitForTimeout(4000);
await A.fill('#name', 'QA Test Cage');
await A.click('button[type=submit]'); await A.waitForURL(/\/courts\/[0-9a-f-]{36}/, { timeout: 20000 });
const courtUrl = A.url(); log('court', courtUrl); await shot(A, '04-court');

// game: 1v1 ranked, 20 minutes from now
await A.goto(courtUrl.replace(/courts\/(.+)/, 'games/new?mode=1v1&court=$1'));
const t = new Date(Date.now() + 20 * 60000);
const hh = t.toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' });
const dd = t.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
await A.fill('#date', dd); await A.fill('#time', hh);
await A.uncheck('input[name=crew]').catch(() => {});
await shot(A, '05-new-game');
await A.click('button[type=submit]:has-text("Create game")'); await A.waitForURL(/\/games\/[0-9a-f-]{36}$/, { timeout: 20000 });
const gameUrl = A.url(); const gameId = gameUrl.split('/').pop(); log('game', gameId);

console.log('GAME_ID=' + gameId); console.log('TRAVEL1'); await new Promise(r => process.stdin.once('data', r));
await B.goto(gameUrl); await B.click('button:has-text("Join Away")'); await B.waitForTimeout(2500); log('B join:', await msg(B));
for (const [n, p] of [['A', A], ['B', B]]) {
  await p.goto(gameUrl); await p.click('button:has-text("Check in at the court")'); await p.waitForTimeout(3500);
  log(n, 'check-in:', await msg(p));
}
await shot(A, '06-game-checked-in');
// test-only time travel: move kick-off 15 minutes into the past (done through the database by the runner)
const { execSync } = await import('child_process');
if (process.env.TRAVEL) execSync(process.env.TRAVEL.replace('GAME', gameId), { stdio: 'inherit' });
else { console.log('TRAVEL2'); await new Promise(r => { process.stdin.once('data', r); }); }
for (const p of [A, B]) await p.goto(gameUrl);
await A.fill('#home', '2'); await A.fill('#away', '1'); await A.click('button:has-text("Send score")'); await A.waitForTimeout(3000);
log('A report:', await msg(A));
await B.goto(gameUrl); await shot(B, '07-confirm');
await B.click('button:has-text("Confirm 2–1")'); await B.waitForTimeout(3500); log('B confirm:', await msg(B));
await A.goto(gameUrl); await A.waitForTimeout(1500); await shot(A, '08-final');
log('A result card:', (await A.locator('.card.tier').first().innerText()).replace(/\s+/g, ' ').slice(0, 160));
await A.goto(BASE + '/me'); await A.waitForTimeout(1500); await shot(A, '09-me');
log('A me:', (await A.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 220));
// clip
await A.goto(BASE + '/post/new');
await A.setInputFiles('input[type=file]', '/tmp/vz/clip.mp4');
await A.fill('#cap', 'QA test clip');
await A.click('button:has-text("Post")'); await A.waitForURL(/\/feed/, { timeout: 60000 }); await A.waitForTimeout(2500);
await shot(A, '10-feed'); log('feed posts:', await A.locator('.post').count());
await B.goto(BASE + '/feed'); await B.waitForTimeout(2500);
await B.click('.post .rail button[aria-label=Like]'); await B.waitForTimeout(2000);
log('B liked:', await B.locator('.post .rail button[aria-label=Like]').first().innerText());
// goal
await A.goto(BASE + '/goals/juggle-25'); await A.setInputFiles('input[type=file]', '/tmp/vz/clip.mp4');
await A.click('button:has-text("Send for review")'); await A.waitForURL(/goals\?sent/, { timeout: 60000 });
log('goal:', await msg(A)); await shot(A, '11-goals');
// crew chat
await A.goto(BASE + '/crew/chat'); await A.fill('input[aria-label=Message]', 'Tonight 8 at the cage?'); await A.click('button[aria-label=Send]'); await A.waitForTimeout(2000);
log('chat bubbles:', await A.locator('.msg.me').count()); await shot(A, '12-chat');
await B.goto(BASE + '/notifications'); await B.waitForTimeout(1500); await shot(B, '13-activity');
log('B activity:', (await B.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 200));
await A.goto(BASE + '/play'); await A.waitForTimeout(2000); await shot(A, '14-play');
await A.goto(BASE + '/nearby'); await A.waitForTimeout(5000); await shot(A, '15-nearby');
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no page errors');
await browser.close();
