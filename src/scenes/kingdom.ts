import Phaser from 'phaser';
import * as C from '../config/content';
import { mapSize, type Game } from '../sim/game';
import { sfx } from '../audio';
import type { Host } from '../host';
import { Life } from './life';

const W = 1344, H = 1792;
export interface Edit { id: string; uid: number; tray: number; x: number; y: number }

export class KingdomScene extends Phaser.Scene {
  private g!: Game; private host!: Host;
  private spr = new Map<number, Phaser.GameObjects.Image>(); private fog = new Map<string, Phaser.GameObjects.Container>();
  edit: Edit | null = null; private ghost: Phaser.GameObjects.Image | null = null; private spot!: Phaser.GameObjects.Graphics; private area!: Phaser.GameObjects.Graphics;
  private zMin = 0.5; private dpr = 1; private pinch = 0; private p0: { x: number; y: number; sx: number; sy: number; moved: boolean; grab: boolean } | null = null; private vx = 0; private vy = 0; private first = true; private life!: Life;
  constructor() { super('kingdom'); }

  create() {
    this.host = this.registry.get('host'); this.g = this.host.game;
    this.add.image(0, 0, 'mapa').setOrigin(0).setInteractive();
    this.area = this.add.graphics().setDepth(1); this.spot = this.add.graphics().setDepth(2);
    this.input.addPointer(2);
    this.input.on('pointerdown', this.down, this); this.input.on('pointermove', this.moveP, this); this.input.on('pointerup', this.up, this); this.input.on('pointerupoutside', this.up, this);
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _x: number, dy: number) => this.zoomAt(p.x, p.y, this.cameras.main.zoom * (dy > 0 ? 0.9 : 1.11)));
    const re = () => this.layout(); this.scale.on('resize', re); this.events.once('shutdown', () => this.scale.off('resize', re));
    this.events.on('wake', () => { this.layout(); this.sync(); }); this.events.on('sleep', () => this.stopEdit());
    this.ambient(); this.life = new Life(this, this.g, this.spr); this.layout(); this.sync();
  }
  layout() {
    const r = this.host.slot('map'); if (!r || r.width < 10) return; this.dpr = this.host.dpr; const c = this.cameras.main, d = this.dpr;
    c.setViewport(0, 0, this.scale.width, Math.round((r.top + r.height) * d)); c.setBounds(0, 0, W, H).setBackgroundColor(0x3c5f2b);
    this.zMin = Math.max(c.width / W, c.height / H);
    if (this.first) { this.first = false; c.setZoom(Math.max(this.zMin, c.width / 880)); c.centerOn(690, 1560); }
    else c.setZoom(Phaser.Math.Clamp(c.zoom, this.zMin, this.zMin * 3.2));
    for (const f of this.fog.values()) this.fitLabel(f);
  }
  private zoomAt(x: number, y: number, z: number) {
    const c = this.cameras.main, a = c.getWorldPoint(x, y); c.setZoom(Phaser.Math.Clamp(z, this.zMin, this.zMin * 3.2)); c.preRender();
    const b = c.getWorldPoint(x, y); c.scrollX += a.x - b.x; c.scrollY += a.y - b.y; for (const f of this.fog.values()) this.fitLabel(f);
  }
  private fitLabel(f: Phaser.GameObjects.Container) { (f.getByName('tag') as Phaser.GameObjects.Container)?.setScale(this.dpr / this.cameras.main.zoom); }

  /** Tabliczki terenów widocznych częściowo zostają w kadrze, żeby dało się je przeczytać. */
  private keepTags() {
    const v = this.cameras.main.worldView, k = this.dpr / this.cameras.main.zoom;
    for (const r of C.REGIONS) {
      const f = this.fog.get(r.id), t = f?.getByName('tag') as Phaser.GameObjects.Container | null; if (!t) continue;
      const w = ((t.getData('w') as number) / 2 + 10) * k, x = Phaser.Math.Clamp(0, v.x + w - r.c[0], v.right - w - r.c[0]);
      t.y = Phaser.Math.Clamp(v.y + 208 * k - r.c[1], 0, r.r[1]); t.setVisible(r.c[1] + t.y > v.y + 200 * k);
      t.x = Phaser.Math.Clamp(x, -r.r[0] * 0.7, r.r[0] * 0.7);
    }
  }
  sync() {
    const live = new Set<number>();
    for (const p of this.g.s.placed) {
      live.add(p.uid); let sp = this.spr.get(p.uid);
      if (!sp) { sp = this.add.image(p.x, p.y, p.id === 'g6' ? 'g6b' : p.id).setOrigin(0.5, 0.86); this.spr.set(p.uid, sp); }
      if (this.edit?.uid === p.uid) continue;
      sp.setPosition(p.x, p.y).setDepth(10 + p.y).setFlipX(!!p.flip).setVisible(true); if (!this.tweens.isTweening(sp)) sp.setScale(mapSize(p.id) / 288);
    }
    this.life.sync();
    for (const [u, sp] of this.spr) if (!live.has(u)) { sp.destroy(); this.spr.delete(u); }
    for (const r of C.REGIONS) {
      const own = this.g.s.regions.includes(r.id), f = this.fog.get(r.id);
      if (!own && !f) this.makeFog(r); else if (!own && f) this.tag(r, f); else if (f) this.reveal(r.id);
    }
  }
  private makeFog(r: C.RegionDef) {
    const k = this.add.container(r.c[0], r.c[1]).setDepth(3000 + r.c[1]), rnd = new Phaser.Math.RandomDataGenerator([r.id]);
    const n = 19; for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2, q = i % 3 === 0 ? 0.3 : 0.8, x = Math.cos(t) * r.r[0] * q, y = Math.sin(t) * r.r[1] * q;
      const c = this.add.image(x, y, 'i-cloud').setScale((r.r[0] / 288) * rnd.realInRange(0.62, 0.92)).setAlpha(0.95).setTint(i % 2 ? 0xffffff : 0xe9f1fb).setFlipX(i % 2 === 0); k.add(c);
      this.tweens.add({ targets: c, x: x + rnd.between(-16, 16), y: y + rnd.between(-6, 6), duration: rnd.between(3200, 5200), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    this.fog.set(r.id, k); this.tag(r, k);
  }
  private tag(r: C.RegionDef, k: Phaser.GameObjects.Container) {
    const can = this.g.canUnlock(r), low = this.g.s.lvl < r.lvl, key = `${can}${low}`; if (k.getData('key') === key) return; k.setData('key', key); k.getByName('tag')?.destroy();
    const st = (px: number, w: string, col: string) => ({ fontFamily: '"Baloo 2 Variable"', fontStyle: w, fontSize: `${px * 2}px`, color: col });
    const a = this.add.text(0, -9, r.name, st(17, '800', '#46290f')).setOrigin(0.5).setScale(0.5), b = this.add.text(0, 11, low ? `od poziomu ${r.lvl}` : can ? 'Odkryj teren' : 'Zbierz surowce', st(13, '700', can ? '#46290f' : '#7a5631')).setOrigin(0.5).setScale(0.5);
    const w = Math.max(a.displayWidth, b.displayWidth) + 28, bg = this.add.graphics(); bg.fillStyle(0x2a1807, 0.25).fillRoundedRect(-w / 2, -21, w, 48, 16).fillStyle(can ? 0xffc233 : 0xfff3d8).fillRoundedRect(-w / 2, -24, w, 48, 16);
    k.add(this.add.container(0, 0, [bg, a, b]).setName('tag').setData('w', w)); this.fitLabel(k);
  }
  /** Odsłonięcie terenu: kamera podlatuje, chmury się rozchodzą. */
  private reveal(id: string) {
    const r = C.REGIONS.find((x) => x.id === id)!, k = this.fog.get(id); if (!k) return; this.fog.delete(id); sfx('reveal');
    this.cameras.main.pan(r.c[0], r.c[1], 500, 'Cubic.easeOut'); k.getByName('tag')?.destroy();
    for (const o of k.list as Phaser.GameObjects.Image[]) { this.tweens.killTweensOf(o); this.tweens.add({ targets: o, x: o.x * 2.6, y: o.y * 2.2, alpha: 0, scale: o.scale * 1.3, delay: 250, duration: 1100, ease: 'Cubic.in' }); }
    this.time.delayedCall(1450, () => k.destroy()); this.time.delayedCall(800, () => this.sparks(r.c[0], r.c[1], 40, r.r[0]));
  }
  private sparks(x: number, y: number, n: number, w: number) {
    const e = this.add.particles(x, y, 'spark', { emitting: false, speed: { min: 40, max: 200 }, lifespan: 800, scale: { start: 0.9, end: 0 }, gravityY: 120, tint: [0xffd34d, 0xfff2b0, 0xffffff], emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, w, w * 0.4) as unknown as Phaser.Types.GameObjects.Particles.RandomZoneSource } }).setDepth(9000);
    e.explode(n); this.time.delayedCall(1000, () => e.destroy());
  }
  private ambient() {
    for (let i = 0; i < 3; i++) { const c = this.add.image(-300 + i * 560, 300 + i * 520, 'i-cloud').setScale(2.2).setTint(0x14240a).setAlpha(0.1).setDepth(2500); this.tweens.add({ targets: c, x: W + 400, duration: (W + 700 - i * 560) * 34, onComplete: () => { c.x = -400; this.tweens.add({ targets: c, x: W + 400, duration: 72000, repeat: -1 }); } }); }
    const water = [[380, 1620], [1230, 1040], [800, 1140], [850, 1300], [1250, 1420], [1000, 1390], [380, 360], [560, 510], [1265, 530], [300, 1420], [430, 940]];
    this.time.addEvent({ delay: 420, loop: true, callback: () => { if (!this.sys.isActive()) return; const [x, y] = water[Math.floor(Math.random() * water.length)], s = this.add.image(x + Math.random() * 50 - 25, y + Math.random() * 26 - 13, 'spark').setScale(0).setBlendMode('ADD').setDepth(2); this.tweens.add({ targets: s, scale: 0.8, angle: 90, duration: 480, yoyo: true, onComplete: () => s.destroy() }); } });
    for (let i = 0; i < 4; i++) { const b = this.add.image(560 + i * 80, 1560, 'fly').setDepth(5000).setTint([0xffffff, 0xffe066, 0x9fd8ff, 0xffb36b][i]).setScale(1.4); this.tweens.add({ targets: b, scaleX: 0.15, duration: 110 + i * 14, yoyo: true, repeat: -1 }); const hop = () => { const id = Phaser.Utils.Array.GetRandom(this.g.s.regions), r = C.REGIONS.find((x) => x.id === id) ?? C.REGIONS[0]; const far = Math.hypot(r.c[0] - b.x, r.c[1] - b.y) > 300, q = far ? { x: b.x, y: b.y } : { x: r.c[0], y: r.c[1] }; this.tweens.add({ targets: b, x: q.x + (Math.random() - 0.5) * 260, y: q.y + (Math.random() - 0.5) * 130, duration: 2600 + Math.random() * 2200, ease: 'Sine.inOut', onComplete: hop }); }; hop(); }
  }

  // ---------- ustawianie ----------
  startTray(i: number) {
    const id = this.g.s.tray[i]; if (!id) return; this.stopEdit(); const c = this.cameras.main.midPoint, p = this.findSpot(id, c.x, c.y);
    this.edit = { id, uid: -1, tray: i, x: p.x, y: p.y }; this.ghost = this.add.image(p.x, p.y, id).setOrigin(0.5, 0.86).setScale(mapSize(id) / 288); this.showEdit(true);
  }
  private startPlaced(uid: number) { const p = this.g.s.placed.find((k) => k.uid === uid)!; this.stopEdit(); this.edit = { id: p.id, uid, tray: -1, x: p.x, y: p.y }; this.ghost = this.spr.get(uid)!; this.showEdit(false); sfx('pick'); const s = mapSize(p.id) / 288; this.ghost.setScale(s * 1.08, s * 0.92); this.tweens.add({ targets: this.ghost, scaleX: s, scaleY: s, duration: 380, ease: 'Elastic.out' }); }
  private findSpot(id: string, x: number, y: number) {
    let best = { x: 700, y: 1590 }, bd = 1e9;
    for (const r of C.REGIONS) if (this.g.s.regions.includes(r.id)) for (let i = -9; i <= 9; i++) for (let j = -6; j <= 6; j++) { const a = r.c[0] + (i / 9) * r.r[0], b = r.c[1] + (j / 6) * r.r[1], d = Math.hypot(a - x, b - y); if (d < bd && this.g.spotOk(id, a, b)) { bd = d; best = { x: a, y: b }; } }
    return best;
  }
  private showEdit(pan: boolean) {
    const e = this.edit!; const a = this.area.clear(); a.fillStyle(0xffffff, 0.13).lineStyle(4, 0xfff3c4, 0.75);
    for (const r of C.REGIONS) if (this.g.s.regions.includes(r.id)) { const p = r.poly.map(([x, y]) => new Phaser.Math.Vector2(x, y)); a.fillPoints(p, true).strokePoints(p, true, true); }
    if (pan) this.cameras.main.pan(e.x, e.y, 300, 'Cubic.easeOut'); this.drawSpot(); this.host.onEdit(e, this.ok());
  }
  ok() { const e = this.edit; return !!e && this.g.spotOk(e.id, e.x, e.y, e.uid); }
  private drawSpot() { const e = this.edit!, o = this.ok(), w = mapSize(e.id); this.spot.clear().fillStyle(o ? 0xffffff : 0xd23b26, 0.45).fillEllipse(e.x, e.y - w * 0.06, w * 1.12, w * 0.6); this.ghost?.setTint(o ? 0xffffff : 0xffa294).setPosition(e.x, e.y).setDepth(4000); }
  confirm() {
    const e = this.edit; if (!e || !this.ok()) { sfx('no'); return; }
    if (e.uid >= 0) { this.g.movePlaced(e.uid, e.x, e.y); this.finish(); sfx('drop'); this.sync(); return; }
    this.finish(); const p = this.g.place(e.tray, e.x, e.y); this.sync(); if (!p) return;
    const sp = this.spr.get(p.uid)!, s = mapSize(p.id) / 288; sp.setScale(s * 1.2, s * 0.2); this.tweens.add({ targets: sp, scaleX: s, scaleY: s, duration: 520, ease: 'Back.out', easeParams: [2.4] }); this.sparks(p.x, p.y - 20, 22, 80); sfx('build');
  }
  private finish() { if (this.edit?.uid === -1) this.ghost?.destroy(); this.ghost?.active && this.ghost.clearTint(); this.ghost = null; this.edit = null; this.spot.clear(); this.area.clear(); this.host.onEdit(null, false); }
  stopEdit() { if (!this.edit) return; this.finish(); this.sync(); }

  private down(p: Phaser.Input.Pointer) {
    this.vx = this.vy = 0; const c = this.cameras.main, a = c.getWorldPoint(p.x, p.y); c.panEffect.reset();
    if (this.input.pointer1.isDown && this.input.pointer2.isDown) { this.pinch = this.dist(); this.p0 = null; return; }
    const g = this.edit, w = g ? mapSize(g.id) : 0;
    this.p0 = { x: p.x, y: p.y, sx: c.scrollX, sy: c.scrollY, moved: false, grab: !!g && Math.abs(a.x - g.x) < w * 0.65 && a.y - g.y < w * 0.35 && g.y - a.y < w * 1 };
    if (this.p0.grab) { this.p0.sx = g!.x - a.x; this.p0.sy = g!.y - a.y; }
  }
  private dist() { return Phaser.Math.Distance.Between(this.input.pointer1.x, this.input.pointer1.y, this.input.pointer2.x, this.input.pointer2.y); }
  private moveP(p: Phaser.Input.Pointer) {
    const c = this.cameras.main;
    if (this.input.pointer1.isDown && this.input.pointer2.isDown && this.pinch) { const d = this.dist(), m = { x: (this.input.pointer1.x + this.input.pointer2.x) / 2, y: (this.input.pointer1.y + this.input.pointer2.y) / 2 }; this.zoomAt(m.x, m.y, (c.zoom * d) / this.pinch); this.pinch = d; return; }
    const o = this.p0; if (!o || !p.isDown) return; if (!o.moved && Math.hypot(p.x - o.x, p.y - o.y) < 8 * this.dpr) return; o.moved = true;
    if (o.grab && this.edit) { const a = c.getWorldPoint(p.x, p.y); this.edit.x = Phaser.Math.Clamp(a.x + o.sx, 0, W); this.edit.y = Phaser.Math.Clamp(a.y + o.sy, 0, H); this.drawSpot(); this.host.onEdit(this.edit, this.ok()); return; }
    c.scrollX = o.sx - (p.x - o.x) / c.zoom; c.scrollY = o.sy - (p.y - o.y) / c.zoom; this.vx = p.velocity.x / c.zoom; this.vy = p.velocity.y / c.zoom;
  }
  private up(p: Phaser.Input.Pointer) {
    this.pinch = 0; const o = this.p0; this.p0 = null; if (!o || o.moved || o.grab) return;
    const a = this.cameras.main.getWorldPoint(p.x, p.y);
    if (this.edit) { if (this.edit.uid === -1) { this.edit.x = a.x; this.edit.y = a.y; this.drawSpot(); this.host.onEdit(this.edit, this.ok()); } else this.confirmOrBack(); return; }
    const fog = C.REGIONS.find((r) => this.fog.has(r.id) && Math.hypot((a.x - r.c[0]) / r.r[0], (a.y - r.c[1]) / r.r[1]) < 1); if (fog) { sfx('click'); this.host.onRegion(fog.id); return; }
    if (this.life.tap(a.x, a.y)) return;
    const hit = [...this.g.s.placed].sort((q, w) => w.y - q.y).find((q) => { const s = mapSize(q.id); return Math.abs(a.x - q.x) < s * 0.42 && a.y < q.y + s * 0.12 && a.y > q.y - s * 0.78; }); if (hit) this.startPlaced(hit.uid);
  }
  private confirmOrBack() { if (this.ok()) this.confirm(); else this.stopEdit(); }
  override update(_: number, dt: number) { this.keepTags(); this.life.update(dt); if (this.p0 || (Math.abs(this.vx) < 0.05 && Math.abs(this.vy) < 0.05)) return; const c = this.cameras.main, k = Math.pow(0.004, dt / 1000); c.scrollX -= this.vx * dt * 0.05; c.scrollY -= this.vy * dt * 0.05; this.vx *= k; this.vy *= k; }
}
