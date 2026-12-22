// Sprawdza opublikowaną grę: start, połączenie, brak błędów i start offline.
import { chromium } from '@playwright/test';
const U = process.argv[2], b = await chromium.launch({ channel: 'msedge' }), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), bad = [];
p.setDefaultTimeout(20000); p.on('pageerror', (e) => bad.push(String(e))); p.on('response', (r) => r.status() >= 400 && bad.push(r.status() + ' ' + r.url()));
const up = () => p.waitForFunction(() => window.__mk?.board.sys?.isActive() && !document.getElementById('boot'));
await p.goto(U + '?test'); await up(); const r = await p.evaluate(() => window.__mk.board.act(16, 17)); console.log('połączenie:', r.k, r.made);
await p.evaluate(() => window.__mk.ui.go('kingdom')); await p.waitForTimeout(900); await p.screenshot({ path: 'e2e/zrzuty/live.png' });
await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(800); await p.reload(); await up(); console.log('zapis:', await p.evaluate(() => window.__mk.game.s.board[17]));
await c.setOffline(true); await p.reload(); console.log('offline:', await up().then(() => 'ok', () => 'BŁĄD')); console.log('błędy:', bad.length ? bad : 'brak'); await b.close();
