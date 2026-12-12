// Opens every screen as a signed-in player and fails on crashes, server errors or the error screen.
import { createRequire } from 'module';
const { chromium, devices } = createRequire(process.cwd() + '/')('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const ROUTES = ['/play', '/feed', '/feed?tab=trending', '/feed?tab=crew', '/feed?tab=following', '/nearby', '/nearby?tab=games', '/nearby?tab=events', '/nearby?d=Miraflores', '/crew?tab=friends', '/crew', '/crew/chat', '/zones', '/me', '/me/edit', '/path', '/ranking', '/ranking?tab=teams', '/ranking?tab=districts', '/ranking?when=all', '/ranking?tab=teams&when=all',
  '/goals', '/goals/juggle-25', '/review', '/notifications', '/championships', '/championships/new', '/league/invite', '/how', '/games/new', '/courts/new', '/post/new', '/levelup'];
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
const bad = [];
p.on('pageerror', (e) => bad.push(`${p.url()} pageerror: ${e.message}`));
p.on('response', (r) => { if (r.status() >= 500) bad.push(`${r.status()} ${r.url()}`); });
await p.goto(BASE + '/login'); await p.fill('#email', process.env.EMAIL || 'qa-alpha@venze.test'); await p.fill('#password', process.env.PASSWORD || 'VenzeQA-2026');
await p.click('button[type=submit]'); await p.waitForURL(/feed|play|how|onboarding/);
for (const r of ROUTES) {
  const res = await p.goto(BASE + r); await p.waitForTimeout(600);
  const errScreen = await p.locator('text=FUERA DE JUEGO').count();
  const ok = (res?.status() ?? 0) < 400 && !errScreen;
  console.log(ok ? 'ok ' : 'BAD', r, res?.status(), errScreen ? '(error screen)' : '');
  if (!ok) bad.push(r);
}
console.log(bad.length ? `\nFAILED:\n${bad.join('\n')}` : '\nall screens ok');
await b.close();
process.exit(bad.length ? 1 : 0);
