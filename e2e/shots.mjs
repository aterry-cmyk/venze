// Screenshots of every screen at phone size, for checking the design: `OUT=dir BASE=url node e2e/shots.mjs`.
import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const { chromium, devices } = createRequire(process.cwd() + '/')('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const OUT = process.env.OUT || 'test-results/shots';
mkdirSync(OUT, { recursive: true });
const PUBLIC = ['/welcome', '/login', '/signup', '/privacy'];
const ROUTES = ['/feed', '/play', '/nearby', '/nearby?tab=games', '/nearby?tab=events', '/crew', '/crew?tab=friends', '/crew/chat', '/me', '/me/edit', '/path',
  '/goals', '/review', '/notifications', '/championships', '/championships/new', '/how', '/games/new', '/courts/new', '/post/new', '/levelup', '/zones', '/onboarding'];
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const b = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
const p = await ctx.newPage();
const name = (r) => r.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '_') || 'root';
const shot = async (r) => {
  await p.goto(BASE + r, { waitUntil: 'networkidle' }).catch(() => {});
  await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(() => {});
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/${name(r)}.png`, fullPage: !!process.env.FULL });
  console.log('shot', r);
};
for (const r of PUBLIC) await shot(r);
await p.goto(BASE + '/login'); await p.fill('#email', process.env.EMAIL || 'qa-alpha@venze.test'); await p.fill('#password', process.env.PASSWORD || 'VenzeQA-2026');
await p.click('button[type=submit]'); await p.waitForURL(/feed|play|how|onboarding/);
for (const r of ROUTES) await shot(r);
// one of each detail page, found from the lists
for (const [list, re] of [['/nearby?tab=games', /^\/games\/[0-9a-f-]+$/], ['/championships', /^\/championships\/[0-9a-f-]+$/], ['/nearby', /^\/courts\/[^/]+$/], ['/crew?tab=friends', /^\/u\/[^/]+$/]]) {
  await p.goto(BASE + list); await p.waitForTimeout(600);
  const hrefs = await p.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
  const h = hrefs.find((x) => x && re.test(x));
  if (h) await shot(h); else console.log('none for', list);
}
await b.close();
