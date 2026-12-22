// Sprawdza, czy gra startuje bez internetu po pierwszej wizycie, oraz mierzy klatki w spokojnych warunkach.
import { chromium } from '@playwright/test'; import { preview } from 'vite';
const s = await preview({ preview: { port: 5399 } }), b = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), p = await c.newPage(); p.setDefaultTimeout(12000);
p.on('pageerror', (e) => console.log('  strona:', String(e))); p.on('requestfailed', (r) => console.log('  nieudane:', r.url()));
await p.goto('http://localhost:5399/?test'); await p.waitForFunction(() => window.__mk?.board.sys?.isActive());
console.log('sw:', await p.evaluate(() => Promise.race([navigator.serviceWorker.ready.then((r) => r.active.state), new Promise((r) => setTimeout(() => r('brak'), 8000))])));
await p.waitForTimeout(700); console.log('w pamięci:', await p.evaluate(async () => { const k = await caches.keys(); return [k, k[0] ? (await (await caches.open(k[0])).keys()).length : 0]; }));
const fps = () => p.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t > 2000 ? r(Math.round(n / 2)) : requestAnimationFrame(f); }; f(); }));
await p.evaluate(() => { const g = window.__mk.game; g.free().forEach((c, i) => (g.s.board[c] = 'noga'[i % 4] + (1 + (i % 8)))); g.touch(); }); await p.waitForTimeout(400); const f1 = await fps(); await p.evaluate(() => window.__mk.ui.go('kingdom')); await p.waitForTimeout(800); const f2 = await fps();
console.log('karta graficzna:', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; }), '| pełna plansza:', f1, 'kl./s | królestwo:', f2, 'kl./s');
await p.reload(); await p.waitForFunction(() => window.__mk?.board.sys?.isActive()); await c.setOffline(true);
await p.reload(); const ok = await p.waitForFunction(() => window.__mk?.board.sys?.isActive()).then(() => true, () => false); console.log(ok ? 'ok   gra startuje offline' : 'BŁĄD offline'); await b.close(); process.exit(ok ? 0 : 1);
