import Phaser from 'phaser';
import * as C from '../config/content';
import type { Game, MoveResult } from '../sim/game';
import { sfx } from '../audio';
import type { Host } from '../host';

const N = C.BOARD;
interface Cell { x: number; y: number }

export class BoardScene extends Phaser.Scene {
  private g!: Game; private host!: Host;
  private s = 50; private ox = 0; private oy = 0; private dpr = 1;
  private bg!: Phaser.GameObjects.Image; private frame!: Phaser.GameObjects.Graphics; private marks!: Phaser.GameObjects.Graphics; private ring!: Phaser.GameObjects.Graphics;
  private spr = new Map<number, Phaser.GameObjects.Image>(); private fog = new Map<number, Phaser.GameObjects.Image>();
  private hand!: Phaser.GameObjects.Image;
  private drag: { cell: number; sp: Phaser.GameObjects.Image; x: number; y: number; moved: boolean; touch: boolean } | null = null;
  sel = -1; private cur = -1; private kbd = -1; private idle = 0; private hover = -1;
  constructor() { super('board'); }

  create() {
    this.host = this.registry.get('host'); this.g = this.host.game;
    this.bg = this.add.image(0, 0, 'tlo').setOrigin(0.5);
    this.frame = this.add.graphics(); this.marks = this.add.graphics().setDepth(1);
    this.ring = this.add.graphics().setDepth(2);
    this.hand = this.add.image(0, 0, 'hand').setDepth(900).setVisible(false).setOrigin(0.32, 0.08);
    this.add.particles(0, 0, 'spark', { emitting: false }).setName('p').setDepth(800);
    this.input.on('pointerdown', this.down, this); this.input.on('pointermove', this.moveP, this);
    this.input.on('pointerup', this.up, this); this.input.on('pointerupoutside', this.up, this); this.input.on('gameout', () => this.cancel());
    this.input.keyboard?.on('keydown', this.key, this);
    const re = () => this.layout();
    this.scale.on('resize', re); this.events.once('shutdown', () => this.scale.off('resize', re));
    this.events.on('wake', () => { this.layout(); this.sync(); });
    this.events.on('sleep', () => this.cancel());
    this.layout();
  }

  layout() {
    const r = this.host.slot('board'); if (!r || r.width < 10) return;
    this.dpr = this.host.dpr;
    const w = this.scale.width, h = this.scale.height;
    this.cameras.main.setViewport(0, 0, w, h);
    this.bg.setPosition(w / 2, h / 2).setScale(Math.max(w / this.bg.width, h / this.bg.height));
    const pad = 9 * this.dpr, side = Math.min(r.width * this.dpr - 16 * this.dpr, r.height * this.dpr - 6 * this.dpr);
    this.s = Math.floor((side - pad * 2) / N);
    this.ox = Math.round((w - this.s * N) / 2); this.oy = Math.round((r.top + r.height / 2) * this.dpr - (this.s * N) / 2);
    this.drawFrame(pad); this.sync();
  }
  private drawFrame(pad: number) {
    const f = this.frame.clear(), s = this.s, W = s * N, d = this.dpr;
    f.fillStyle(0x2a1807, 0.35).fillRoundedRect(this.ox - pad, this.oy - pad + 4 * d, W + pad * 2, W + pad * 2, 18 * d);
    f.fillStyle(0x7d4a20).fillRoundedRect(this.ox - pad, this.oy - pad, W + pad * 2, W + pad * 2, 18 * d);
    f.fillStyle(0xa8692f).fillRoundedRect(this.ox - pad + 2 * d, this.oy - pad + 2 * d, W + pad * 2 - 4 * d, W + pad * 2 - 6 * d, 16 * d);
    f.fillStyle(0x5a7a2c).fillRoundedRect(this.ox - 3 * d, this.oy - 3 * d, W + 6 * d, W + 6 * d, 11 * d);
    for (let i = 0; i < N * N; i++) {
      const x = this.ox + (i % N) * s, y = this.oy + Math.floor(i / N) * s, odd = (i + Math.floor(i / N) * (N % 2 ? 0 : 1)) % 2;
      const lock = this.g.locked(i);
      f.fillStyle(lock ? 0x4c6b2b : odd ? 0xa9cf63 : 0x9cc557).fillRoundedRect(x + d, y + d, s - 2 * d, s - 2 * d, 8 * d);
      if (!lock) f.fillStyle(0xffffff, 0.13).fillRoundedRect(x + 3 * d, y + 3 * d, s - 6 * d, 3 * d, 1.5 * d);
    }
  }
  pos(i: number): Cell { return { x: this.ox + ((i % N) + 0.5) * this.s, y: this.oy + (Math.floor(i / N) + 0.5) * this.s }; }
  private size(id: string) { return (this.s * (C.lvlOf(id) >= 4 ? 1.08 : 1.02)) / 288; }
  private at(x: number, y: number) { const c = Math.floor((x - this.ox) / this.s), r = Math.floor((y - this.oy) / this.s); return c >= 0 && r >= 0 && c < N && r < N ? r * N + c : -1; }

  /** Doprowadza obrazki do stanu gry. Animacje są tylko dodatkiem, nigdy źródłem prawdy. */
  sync() {
    const b = this.g.s.board;
    for (let i = 0; i < b.length; i++) {
      let sp = this.spr.get(i); const id = b[i];
      if (!id) { if (sp && sp !== this.drag?.sp) { sp.destroy(); this.spr.delete(i); } }
      else {
        if (!sp) { sp = this.add.image(0, 0, id); this.spr.set(i, sp); }
        if (sp.texture.key !== id) sp.setTexture(id);
        if (sp !== this.drag?.sp && !this.tweens.isTweening(sp)) { const p = this.pos(i); sp.setPosition(p.x, p.y).setScale(this.size(id)).setDepth(10 + i).setAlpha(1).setAngle(0); }
      }
      const lock = this.g.locked(i); let f = this.fog.get(i);
      if (lock && !f) { f = this.add.image(0, 0, 'i-cloud').setDepth(60 + i); this.fog.set(i, f); }
      if (!lock && f) { this.fog.delete(i); this.tweens.add({ targets: f, alpha: 0, scale: f.scale * 1.7, duration: 450, delay: (i % 3) * 70, onComplete: () => f!.destroy() }); this.drawFrame(9 * this.dpr); }
      else if (f && lock) { const p = this.pos(i); f.setPosition(p.x, p.y).setScale((this.s * 1.14) / 288); }
    }
    if (this.sel >= 0 && !b[this.sel]) this.select(-1);
    this.drawMarks();
  }

  select(i: number) { this.sel = i; this.drawMarks(); this.host.onSelect(i); }
  private drawMarks() {
    const m = this.marks.clear(), d = this.dpr; const src = this.drag?.moved ? this.drag.cell : this.sel;
    const box = (i: number, col: number, a: number, line = true) => { const p = this.pos(i), k = this.s / 2 - 2 * d; m.fillStyle(col, a).fillRoundedRect(p.x - k, p.y - k, k * 2, k * 2, 8 * d); if (line) m.lineStyle(2.5 * d, col, 1).strokeRoundedRect(p.x - k, p.y - k, k * 2, k * 2, 8 * d); };
    if (src >= 0) {
      const same = this.g.same(src), id = this.g.s.board[src]!;
      if (C.nextOf(id)) for (const i of same) box(i, 0xffe27a, same.length >= 2 ? 0.55 : 0.25, same.length >= 2);
      if (!this.drag?.moved) box(src, 0xffffff, 0.35);
    }
    if (this.hover >= 0 && this.drag?.moved) box(this.hover, this.g.locked(this.hover) ? 0xc4442f : 0xffffff, 0.45);
    if (this.kbd >= 0) box(this.kbd, 0x2f6fd0, 0.2);
  }

  private down(p: Phaser.Input.Pointer) {
    if (this.drag) return; this.stir(); this.kbd = -1;
    const i = this.at(p.x, p.y); if (i < 0) { this.select(-1); return; }
    if (this.g.locked(i)) { this.host.onLocked(); return; }
    const sp = this.spr.get(i); if (!sp || !this.g.s.board[i]) { this.select(-1); return; }
    this.tweens.killTweensOf(sp);
    this.drag = { cell: i, sp, x: p.x, y: p.y, moved: false, touch: p.wasTouch };
    sp.setDepth(500); this.tweens.add({ targets: sp, scale: this.size(sp.texture.key) * 1.14, duration: 90, ease: 'Quad.out' }); sfx('pick');
  }
  private moveP(p: Phaser.Input.Pointer) {
    const d = this.drag; if (!d) return;
    if (!p.isDown) { this.up(p); return; }
    if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 7 * this.dpr) return;
    d.moved = true;
    d.sp.setPosition(p.x, p.y - (d.touch ? this.s * 0.35 : 0)); // obrazek nad palcem, żeby było go widać
    const h = this.target(p); if (h !== this.hover) this.hover = h; this.drawMarks();
  }
  /** Magnes: pobliski identyczny obiekt wygrywa z polem tuż pod palcem. */
  private target(p: Phaser.Input.Pointer) {
    const d = this.drag!, x = p.x, y = p.y - (d.touch ? this.s * 0.18 : 0); let best = this.at(x, y);
    if (best >= 0 && best !== d.cell && this.g.s.board[best] === this.g.s.board[d.cell]) return best;
    let bd = this.s * 0.8;
    for (const i of this.g.same(d.cell)) { const c = this.pos(i), q = Math.hypot(c.x - x, c.y - y); if (q < bd) { bd = q; best = i; } }
    return best;
  }
  private up(p: Phaser.Input.Pointer) {
    const d = this.drag; if (!d) return;
    const to = d.moved ? this.target(p) : -1; this.drag = null; this.hover = -1;
    if (!d.moved) { this.home(d.cell); this.select(this.sel === d.cell ? -1 : d.cell); return; }
    if (to < 0 || to === d.cell) { this.home(d.cell); this.drawMarks(); return; }
    this.sel = -1; this.act(d.cell, to);
  }
  cancel() { const d = this.drag; if (!d) return; this.drag = null; this.hover = -1; this.home(d.cell); this.drawMarks(); }
  private home(i: number) { const sp = this.spr.get(i), id = this.g.s.board[i]; if (!sp || !id) return; const p = this.pos(i); this.tweens.killTweensOf(sp); this.tweens.add({ targets: sp, x: p.x, y: p.y, scale: this.size(id), angle: 0, duration: 170, ease: 'Back.out', onComplete: () => sp.setDepth(10 + i) }); }

  act(from: number, to: number): MoveResult {
    const a = this.spr.get(from)!, t = this.spr.get(to), id = this.g.s.board[from]!;
    const third = this.g.s.board[to] === id ? this.g.third(from, to) : -1, c = third >= 0 ? this.spr.get(third) : undefined;
    // Obrazki przepinamy przed zdarzeniem "change", żeby sync() trafił na właściwe.
    if (third >= 0 && C.nextOf(id)) { this.spr.delete(from); this.spr.delete(third); }
    else if (this.g.s.board[to] !== id && !this.g.locked(to)) { this.spr.set(to, a); if (t) this.spr.set(from, t); else this.spr.delete(from); this.slide(a, to, id); if (t) this.slide(t, from, this.g.s.board[to]!); }
    const r = this.g.move(from, to);
    if (r.k === 'merge') this.boom(r.made, to, t!, [a, c!]);
    else {
      if (r.k === 'move' || r.k === 'swap') sfx('drop');
      else { sfx('no'); this.home(from); if (t && r.k === 'need') this.tweens.add({ targets: t, angle: { from: -7, to: 7 }, duration: 60, yoyo: true, repeat: 2, onComplete: () => t.setAngle(0) }); this.host.onDeny(r.k); }
    }
    this.sync(); return r;
  }
  private slide(sp: Phaser.GameObjects.Image, i: number, id: string) { const p = this.pos(i); this.tweens.killTweensOf(sp); this.tweens.add({ targets: sp, x: p.x, y: p.y, scale: this.size(id), duration: 150, ease: 'Cubic.out', onComplete: () => sp.setDepth(10 + i) }); }

  private boom(made: string, cell: number, target: Phaser.GameObjects.Image, eat: Phaser.GameObjects.Image[]) {
    const p = this.pos(cell), old = made[0] + (C.lvlOf(made) - 1), lvl = C.lvlOf(made), full = this.size(made);
    this.tweens.killTweensOf(target); target.setTexture(old).setPosition(p.x, p.y).setScale(this.size(old)).setAngle(0).setDepth(490);
    for (const e of eat) { this.tweens.killTweensOf(e); e.setDepth(495); this.tweens.add({ targets: e, x: p.x, y: p.y, scale: e.scale * 0.55, duration: 125, ease: 'Cubic.in', onComplete: () => e.destroy() }); }
    this.tweens.add({ targets: target, scale: this.size(old) * 0.8, duration: 125, ease: 'Cubic.in', onComplete: () => {
      if (!target.active) return;
      sfx('merge', lvl); navigator.vibrate?.(lvl >= 5 ? 30 : 12);
      target.setTexture(made).setScale(full * 0.45);
      this.tweens.add({ targets: target, scale: full, duration: 320, ease: 'Back.out', easeParams: [2.6], onComplete: () => { target.setDepth(10 + cell); this.sync(); } });
      const flash = this.add.image(p.x, p.y, 'glow').setDepth(480).setScale((this.s * 1.2) / 128).setBlendMode('ADD').setTint(0xffe9a0);
      this.tweens.add({ targets: flash, scale: (this.s * (2.2 + lvl * 0.22)) / 128, alpha: 0, duration: 430, ease: 'Quad.out', onComplete: () => flash.destroy() });
      this.burst(p, 8 + lvl * 3);
      const ring = { r: this.s * 0.4, a: 0.9 };
      this.tweens.add({ targets: ring, r: this.s * (0.9 + lvl * 0.1), a: 0, duration: 380, ease: 'Cubic.out', onUpdate: () => this.ring.clear().lineStyle(3.5 * this.dpr, 0xfff3c4, ring.a).strokeCircle(p.x, p.y, ring.r), onComplete: () => this.ring.clear() });
      if (lvl >= 5) this.cameras.main.shake(140, 0.0035);
      for (const j of [cell - 1, cell + 1, cell - N, cell + N]) { const n = this.spr.get(j); if (n && Math.abs((j % N) - (cell % N)) <= 1 && !this.tweens.isTweening(n) && n !== this.drag?.sp) this.tweens.add({ targets: n, scaleY: n.scaleY * 0.9, duration: 80, yoyo: true }); }
    } });
  }
  private burst(p: Cell, n: number) {
    const e = this.children.getByName('p') as Phaser.GameObjects.Particles.ParticleEmitter, d = this.dpr;
    e.setConfig({ emitting: false, speed: { min: 60 * d, max: 210 * d }, lifespan: { min: 300, max: 620 }, scale: { start: 0.5 * d, end: 0 }, gravityY: 260 * d, rotate: { min: 0, max: 360 }, tint: [0xffd34d, 0xfff2b0, 0x9be36a, 0xffffff] });
    e.explode(n, p.x, p.y);
  }
  /** Nowy element wylatuje z przycisku generatora prosto na swoje pole. */
  spawn(cell: number, fromX: number, fromY: number) {
    this.stir(); const sp = this.spr.get(cell), id = this.g.s.board[cell]; if (!sp || !id) return; const p = this.pos(cell), sc = this.size(id);
    const sx = fromX * this.dpr, sy = fromY * this.dpr, o = { t: 0 }; sp.setDepth(600).setPosition(sx, sy).setScale(sc * 0.5); sfx('pop');
    this.tweens.killTweensOf(sp);
    this.tweens.add({ targets: sp, scale: sc, duration: 300, ease: 'Back.out', onComplete: () => sp.setDepth(10 + cell) });
    this.tweens.add({ targets: o, t: 1, duration: 260, ease: 'Quad.out', onUpdate: () => { if (sp.active && sp !== this.drag?.sp) sp.setPosition(sx + (p.x - sx) * o.t, sy + (p.y - sy) * o.t - Math.sin(o.t * Math.PI) * this.s * 0.7); } });
  }
  /** Błysk w miejscu, gdzie obiekt pojawił się dzięki magii lub szczęściu. */
  magic(cell: number) {
    const p = this.pos(cell), f = this.add.image(p.x, p.y, 'glow').setDepth(480).setScale(this.s / 128).setBlendMode('ADD').setTint(0x9df3ff);
    this.tweens.add({ targets: f, scale: (this.s * 2.6) / 128, alpha: 0, duration: 520, ease: 'Quad.out', onComplete: () => f.destroy() }); this.burst(p, 22); this.drop(cell); sfx('merge', 5);
  }
  drop(cell: number) { const sp = this.spr.get(cell); if (!sp) return; const s = sp.scale; sp.setScale(s * 0.4); this.tweens.add({ targets: sp, scale: s, duration: 260, ease: 'Back.out' }); }
  /** Zamówienie: obiekty odlatują do karty na górze. */
  fly(list: { cell: number; id: string }[], x: number, y: number) {
    for (const [k, { cell, id }] of list.entries()) { const p = this.pos(cell), sp = this.add.image(p.x, p.y, id).setDepth(700).setScale(this.size(id)); this.tweens.add({ targets: sp, x: x * this.dpr, y: y * this.dpr, scale: this.size(id) * 0.5, delay: k * 60, duration: 330, ease: 'Cubic.in', onComplete: () => { sp.destroy(); if (!k) this.burst({ x: x * this.dpr, y: y * this.dpr }, 12); } }); }
  }
  gain(res: C.Res, n: number, cell: number) {
    if (!this.sys.isActive()) return; const p = this.pos(cell), d = this.dpr, off = res === 'gold' ? 0 : res === 'crystal' ? -22 : -44;
    const t = this.add.text(p.x + 5 * d, p.y - this.s * 0.35, `+${n}`, { fontFamily: '"Baloo 2 Variable"', fontStyle: '800', fontSize: `${17 * d}px`, color: '#ffffff', stroke: '#46290f', strokeThickness: 4 * d }).setOrigin(0, 0.5).setDepth(850).setAlpha(0);
    const i = this.add.image(p.x - 7 * d, t.y, `i-${res}`).setDisplaySize(20 * d, 20 * d).setDepth(850).setAlpha(0);
    this.tweens.add({ targets: [t, i], y: `-=${(26 - off * 0.5) * d}`, alpha: { from: 1, to: 1 }, delay: 170, duration: 420, ease: 'Cubic.out', onComplete: () => this.tweens.add({ targets: [t, i], alpha: 0, duration: 220, onComplete: () => { t.destroy(); i.destroy(); } }) });
  }

  private stir() { this.idle = 0; if (this.hand.visible) { this.hand.setVisible(false); this.tweens.killTweensOf(this.hand); } }
  override update(_: number, dt: number) {
    this.idle += dt; const tut = this.g.s.tut === 0;
    if (this.drag || this.idle < (tut ? 900 : 7000)) return;
    this.idle = tut ? -1800 : 0;
    const id = this.g.triples()[0]; if (!id || (!tut && !this.g.s.settings.hints)) return;
    const c = this.g.s.board.flatMap((x, i) => (x === id ? [i] : []));
    if (tut) {
      const a = this.pos(c[0]), b = this.pos(c[1]); this.tweens.killTweensOf(this.hand);
      this.hand.setVisible(true).setPosition(a.x, a.y).setScale((this.s * 1.05) / 96).setAlpha(0);
      this.tweens.chain({ targets: this.hand, tweens: [{ alpha: 1, duration: 180 }, { x: b.x, y: b.y, duration: 700, ease: 'Sine.inOut', delay: 150 }, { alpha: 0, duration: 220, delay: 250 }] });
    }
    for (const i of c.slice(0, 3)) { const sp = this.spr.get(i); if (sp && !this.tweens.isTweening(sp)) this.tweens.add({ targets: sp, angle: { from: -5, to: 5 }, duration: 110, yoyo: true, repeat: 2, onComplete: () => sp.setAngle(0) }); }
  }

  private key(e: KeyboardEvent) {
    if (this.host.busy() || !this.sys.isActive()) return;
    const mv: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N };
    if (e.key in mv) {
      const k = this.kbd < 0 ? 24 : this.kbd, n = k + mv[e.key];
      if (this.kbd < 0) this.kbd = 24; else if (n >= 0 && n < N * N && !(Math.abs(mv[e.key]) === 1 && Math.floor(n / N) !== Math.floor(k / N))) this.kbd = n;
      e.preventDefault(); this.stir(); this.drawMarks();
    } else if ((e.key === 'Enter' || e.key === ' ') && this.kbd >= 0 && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault();
      if (this.cur >= 0 && this.g.s.board[this.cur] && this.cur !== this.kbd) { const f = this.cur; this.cur = -1; this.sel = -1; this.act(f, this.kbd); }
      else if (this.g.s.board[this.kbd]) { this.cur = this.cur === this.kbd ? -1 : this.kbd; this.select(this.cur); }
    } else if (e.key === 'Escape') { this.cur = -1; this.kbd = -1; this.select(-1); }
    else if (e.key >= '1' && e.key <= '4') this.host.tapGen(C.CAT_ORDER[+e.key - 1]);
    else if (e.key.toLowerCase() === 'z') this.host.undo();
  }
}
