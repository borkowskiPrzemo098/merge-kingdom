// ARCHIWUM: test klasycznej wersji 0.2 (klasyczna.html), nie jest częścią npm run test:e2e.
// Test na zbudowanej grze: prawdziwe przeciąganie, zapis, królestwo, małe ekrany. Uruchom: npm run build && npm run test:e2e
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
const OUT = process.env.SHOTS ?? 'e2e/zrzuty'; mkdirSync(OUT, { recursive: true });
const srv = await preview({ preview: { port: 5398 } }), url = 'http://localhost:5398/?test';
const br = await chromium.launch({ channel: 'msedge' }); let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'BŁĄD', m); if (!c) bad++; };
async function open(w, h, mobile = true) {
  const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, hasTouch: mobile, isMobile: mobile, serviceWorkers: 'block' }), p = await ctx.newPage();
  p.setDefaultTimeout(20000); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text()));
  await p.goto(url); await p.waitForFunction(() => window.__mk?.board.sys?.isActive() && !document.getElementById('boot')); return p;
}
const xy = (p, c) => p.evaluate((c) => { const m = window.__mk, q = m.board.pos(c), o = document.getElementById('app').getBoundingClientRect(), d = m.ph.scale.width / o.width; return [o.left + q.x / d, o.top + q.y / d]; }, c);
const drag = async (p, a, b) => { const [x, y] = await xy(p, a), [u, v] = await xy(p, b); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + u) / 2, (y + v) / 2, { steps: 4 }); await p.mouse.move(u, v, { steps: 4 }); await p.mouse.up(); };
const S = (p, f) => p.evaluate(`(()=>{const g=window.__mk.game,s=g.s;return ${f}})()`);

async function main() {
  const p = await open(390, 844), shot = (n) => p.screenshot({ path: `${OUT}/${n}.png` });
  await p.waitForTimeout(1700); await shot('1-start');
  await drag(p, 16, 17); await p.waitForTimeout(190); await shot('2-merge'); await p.waitForTimeout(600);
  ok((await S(p, 's.board[17]')) === 'n2', 'pierwsze połączenie palcem/myszą');
  const cdp = await p.context().newCDPSession(p), [ax, ay] = await xy(p, 30), [bx, by] = await xy(p, 32), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await T('touchStart', ax, ay); for (let i = 1; i <= 8; i++) await T('touchMove', ax + ((bx - ax) * i) / 8, ay + ((by - ay) * i) / 8); await p.waitForTimeout(60); await shot('0-dotyk'); await T('touchEnd'); await p.waitForTimeout(600);
  ok((await S(p, 's.board[32]')) === 'o2', 'połączenie dotykiem');
  const u0 = await S(p, 'g.used()'); for (let i = 0; i < 8; i++) await p.locator('.gen[data-v=n]').click({ delay: 5, force: true }); ok((await S(p, 'g.used()')) === u0 + 8, 'osiem szybkich stuknięć = osiem obiektów');
  await p.waitForTimeout(500); const sp = await p.evaluate(() => { const m = window.__mk; return m.game.s.board.every((id, i) => { const q = m.board.spr.get(i); if (!id) return !q; const a = m.board.pos(i); return q && q.texture.key === id && Math.hypot(q.x - a.x, q.y - a.y) < 2; }); }); ok(sp, 'obrazki zgodne ze stanem planszy');
  await p.evaluate(() => { const { game: g } = window.__mk, s = g.s; Object.assign(s.res, { gold: 5200, wood: 900, stone: 700 }); ['o3','n4','g4','a4','o4','n5','g2','g3','a2','a3','g5'].forEach((id, k) => { s.disc[id] = 1; s.board[g.free()[k * 2 % g.free().length]] = id; }); g.addXp(700); g.touch(); });
  await p.waitForTimeout(900); await shot('3-poziomy'); for (let i = 0; i < 4; i++) { if (await p.locator('.veil .btn').count()) await p.locator('.veil .btn').first().click(); await p.waitForTimeout(480); }
  const c = await S(p, "s.board.indexOf('o4')"), [x, y] = await xy(p, c); await p.mouse.click(x, y); await p.waitForTimeout(250); await shot('4-plansza');
  await p.locator('[data-a=toTray]').click(); await p.waitForTimeout(700); await shot('5-stawianie');
  await p.locator('[data-a=confirm]').click(); await p.waitForTimeout(700); ok((await S(p, 's.placed.length')) === 2, 'budynek stoi w królestwie');
  await p.evaluate(() => { const g = window.__mk.game; for (const id of ['las', 'jezioro', 'wzgorza']) g.unlock(id); const put = (id, x, y) => { g.s.tray.push(id); g.place(g.s.tray.length - 1, x, y); }; put('n3', 560, 1550); put('d1', 640, 1650); put('g4', 860, 1620); put('n5', 300, 1130); put('o3', 420, 1180); put('a4', 1090, 1140); put('g6', 330, 600); put('a5', 700, 1540); });
  for (let i = 0; i < 3; i++) { if (await p.locator('.veil .btn').count()) await p.locator('.veil .btn').first().click(); await p.waitForTimeout(300); }
  await p.waitForTimeout(1900); ok(await p.evaluate(() => window.__mk.kingdom.fog.size === 3), 'chmury znikają z odkrytych terenów'); await shot('6-krolestwo'); await p.evaluate(() => { const k = window.__mk.kingdom, c = k.cameras.main; c.panEffect.reset(); c.setZoom(k.zMin); c.centerOn(672, 896); k.layout(); }); await p.waitForTimeout(300); await shot('7-mapa');
  await p.locator('[data-a=shop]').click(); await p.waitForTimeout(350); await shot('8-sklep'); await p.locator('.veil .x').click();
  await p.locator('.nav [data-v=quests]').click(); await p.waitForTimeout(350); await shot('9-zadania'); await p.locator('.nav [data-v=book]').click(); await p.waitForTimeout(500); await shot('10-kolekcja');
  await p.locator('.card').nth(4).click(); await p.waitForTimeout(350); await shot('11-karta'); await p.locator('.veil .x').click(); await p.locator('.nav [data-v=board]').click(); await p.waitForTimeout(200);
  await p.locator('.up[data-v=n]').click(); await p.waitForTimeout(350); await shot('12-generator'); await p.locator('.veil .x').click();
  await p.waitForTimeout(500); const a = await S(p, 'JSON.stringify([s.board,s.placed,s.regions,s.lvl,s.xp])'); await p.evaluate(() => { try { localStorage.clear(); } catch {} });
  await p.reload(); await p.waitForFunction(() => window.__mk?.board.sys?.isActive()); ok((await S(p, 'JSON.stringify([s.board,s.placed,s.regions,s.lvl,s.xp])')) === a, 'stan po odświeżeniu identyczny');
  const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t > 1500 ? r(Math.round(n / 1.5)) : requestAnimationFrame(f); }; f(); })); console.log('     klatki/s na tym komputerze:', fps);
  const sw = await p.evaluate(async () => { const m = window.__mk; m.ui.go('kingdom'); await new Promise((r) => setTimeout(r, 400)); m.ui.go('board'); await new Promise((r) => setTimeout(r, 300)); return m.board.sys.isActive() && !m.kingdom.sys.isActive(); }); ok(sw, 'przełączanie widoków');
  ok(!p.errs.length, 'brak błędów w konsoli ' + p.errs.join(' | '));
}
async function sizes() {
  for (const [w, h, m] of [[360, 640, true], [320, 568, true], [1366, 768, false]]) {
    const p = await open(w, h, m); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/ekran-${w}.png` });
    const r = await p.evaluate(() => { const m = window.__mk, d = m.ph.scale.width / document.getElementById('app').clientWidth, b = document.querySelector('.info').getBoundingClientRect(); return { cell: m.board.s / d, bottom: (m.board.oy + m.board.s * 7) / d, info: b.top, over: [...document.querySelectorAll('.hud,.orders,.gens,.nav')].some((e) => e.scrollWidth > e.clientWidth + 1), navB: document.querySelector('.nav').getBoundingClientRect().bottom, H: innerHeight }; });
    ok(r.cell >= (h < 600 ? 32 : 38) && r.bottom <= r.info && !r.over && Math.abs(r.navB - r.H) < 1.5, `${w}x${h}: ${JSON.stringify(r)}`); ok(!p.errs.length, `${w}: bez błędów ${p.errs}`);
  }
}
await Promise.all([main(), sizes()]).catch((e) => { console.error(e); bad++; });
await br.close(); await new Promise((r) => srv.httpServer.close(r)); process.exit(bad ? 1 : 0);
