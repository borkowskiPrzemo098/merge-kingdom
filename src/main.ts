import Phaser from 'phaser';
import './style.css';
import * as C from './config/content';
import { Game, loadSave, newSave } from './sim/game';
import * as store from './storage';
import * as audio from './audio';
import { UI } from './ui/ui';
import { BoardScene } from './scenes/board';
import { KingdomScene } from './scenes/kingdom';
import type { Host } from './host';
import { person } from './scenes/life';

const app = document.getElementById('app')!, boot = document.getElementById('boot')!;
const progress = (v: number) => { boot.querySelector<HTMLElement>('.bar i')!.style.transform = `scaleX(${Math.max(0.05, v)})`; };

class Boot extends Phaser.Scene {
  constructor(private done: () => void) { super('boot'); }
  preload() {
    this.load.on('progress', progress);
    const k = [...Object.keys(C.ITEMS), ...(['gold', 'wood', 'stone', 'crystal', 'cloud'] as const).map((r) => `i-${r}`), 'mapa', 'tlo', 'g6b', 'g6s'];
    for (const id of k) this.load.image(id, `./art/${id}.webp`);
  }
  create() {
    const g = this.make.graphics({}, false);
    g.fillStyle(0xffffff); g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 4 : 15; g[i ? 'lineTo' : 'moveTo'](16 + Math.cos(a) * r, 16 + Math.sin(a) * r); } g.closePath(); g.fillPath(); g.generateTexture('spark', 32, 32); g.clear();
    for (let i = 20; i > 0; i--) g.fillStyle(0xffffff, 0.07).fillCircle(64, 64, i * 3.2); g.generateTexture('glow', 128, 128); g.clear();
    g.fillStyle(0xffffff).fillEllipse(6, 7, 11, 13).fillEllipse(18, 7, 11, 13).fillStyle(0x3a2a18).fillRect(11, 2, 2, 12); g.generateTexture('fly', 24, 16); g.clear();
    for (let i = 0; i < 6; i++) person(this.textures.createCanvas(`p${i}`, 72, 100)!, i);
    // Dłoń samouczka
    g.fillStyle(0x46290f).fillRoundedRect(20, 2, 24, 60, 12).fillRoundedRect(10, 40, 66, 52, 22); g.fillStyle(0xffe3c2).fillRoundedRect(24, 6, 16, 58, 8).fillRoundedRect(14, 44, 58, 44, 18); g.lineStyle(3, 0xd9a878).lineBetween(46, 48, 46, 60).lineBetween(58, 50, 58, 60); g.generateTexture('hand', 80, 96); g.destroy();
    this.done();
  }
}

async function start() {
  const [raw] = await Promise.all([store.read().catch(() => null), document.fonts.load('800 20px "Baloo 2 Variable"', 'Łąka 1').catch(() => null)]);
  const now = Date.now(), loaded = loadSave(raw, now), away = loaded ? now - (loaded.savedAt ?? now) : 0;
  if (raw && !loaded) store.keepBroken(raw); // nieczytelny zapis odkładamy, zamiast go nadpisać
  const game = new Game(loaded ?? newSave(now)), ui = new UI(game);
  audio.setVolume(game.s.settings);

  const dpr = Math.min(2, window.devicePixelRatio || 1), size = () => ({ w: Math.max(200, app.clientWidth), h: Math.max(300, app.clientHeight) });
  const host: Host = { game, dpr, slot: (n) => ui.slot(n), busy: () => ui.busy(), onSelect: (i) => ui.select(i), onLocked: () => ui.corner(), onDeny: (k) => ui.deny(k), tapGen: (c) => ui.tapGen(c), undo: () => ui.undo(), onRegion: (id) => ui.region(id), onEdit: (e, ok) => ui.setEdit(e, ok) };

  const ph = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', backgroundColor: '#3c5f2b', banner: false, disableContextMenu: true,
    scale: { mode: Phaser.Scale.NONE, width: size().w * dpr, height: size().h * dpr, zoom: 1 / dpr },
    render: { antialias: true, powerPreference: 'low-power', mipmapFilter: 'LINEAR_MIPMAP_LINEAR' },
    fps: { target: 60 }, audio: { noAudio: true }, input: { activePointers: 3 },
  });
  const board = new BoardScene(), kingdom = new KingdomScene();
  ui.board = board; ui.kingdom = kingdom;
  ph.registry.set('host', host);
  ph.scene.add('board', board); ph.scene.add('kingdom', kingdom);
  ph.scene.add('boot', new Boot(() => {
    ph.scene.stop('boot'); ph.scene.start('board');
    progress(1); setTimeout(() => boot.classList.add('out'), 150); setTimeout(() => { boot.remove(); ui.welcome(away); }, 700);
  }), true);
  ui.onTab = (t) => {
    const other = t === 'board' ? 'kingdom' : 'board';
    if (ph.scene.isActive(other)) ph.scene.sleep(other);
    if (ph.scene.isSleeping(t)) ph.scene.wake(t); else if (!ph.scene.isActive(t)) ph.scene.start(t);
  };
  game.on((e) => { if (e.t !== 'change') return; if (board.sys?.isActive()) board.sync(); if (kingdom.sys?.isActive()) kingdom.sync(); });

  // ---------- zapis ----------
  let timer = 0, wiped = false, left = Date.now();
  void navigator.storage?.persist?.().catch(() => false); // prosimy, żeby przeglądarka nie usuwała zapisu
  game.on((e) => { if (e.t === 'change' && !timer) timer = window.setTimeout(() => { timer = 0; if (!wiped) void store.write(game.s); }, 350); });
  const flush = () => { if (!wiped) store.writeSync(game.s); };
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { audio.pause(document.hidden); if (document.hidden) { flush(); left = Date.now(); } else { game.tick(); ui.render(); ui.welcome(Date.now() - left); } });
  ui.onImport = (s) => { wiped = true; void store.write(s as typeof game.s).then(() => { store.writeSync(s as typeof game.s); location.reload(); }); };
  ui.onWipe = () => { wiped = true; void store.wipe().then(() => location.reload()); };

  const resize = () => { const s = size(); ph.scale.resize(s.w * dpr, s.h * dpr); };
  new ResizeObserver(resize).observe(app);
  addEventListener('pointerdown', () => audio.unlock(), { capture: true }); addEventListener('keydown', () => audio.unlock(), { capture: true });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js');
  if (new URLSearchParams(location.search).has('test')) Object.assign(window, { __mk: { game, ui, board, kingdom, ph } });
}
void start();
