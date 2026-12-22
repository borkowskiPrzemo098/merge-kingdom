// Życie królestwa: mieszkańcy, dym z kominów i obracające się skrzydła wiatraków.
import Phaser from 'phaser';
import * as C from '../config/content';
import { footprint, inside, type Game } from '../sim/game';
import { sfx } from '../audio';

const LOOK = [
  { skin: '#f6cfa4', hair: '#7a4320', coat: '#3f7fc4', coat2: '#2d5f97', hat: '#e2b04a' },
  { skin: '#eab98a', hair: '#3b2414', coat: '#c8452f', coat2: '#96301f', hat: '' },
  { skin: '#f9d9b8', hair: '#d9862f', coat: '#5a9b3c', coat2: '#40752a', hat: '#8a5729' },
  { skin: '#b97a4b', hair: '#241509', coat: '#e6a02c', coat2: '#b87716', hat: '' },
  { skin: '#f3c79c', hair: '#c9c2b4', coat: '#7d8a99', coat2: '#5a6673', hat: '#5a6673' },
  { skin: '#8f5a35', hair: '#1c1008', coat: '#2f9c93', coat2: '#1f736c', hat: '#f1e3c0' },
];
/** Mała postać rysowana w kodzie: duża głowa, płaszcz, kapelusz. Cień jest częścią obrazka. */
export function person(t: Phaser.Textures.CanvasTexture, i: number) {
  const c = t.getContext(), L = LOOK[i], el = (x: number, y: number, rx: number, ry: number, f: string) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  el(36, 93, 21, 6, 'rgba(30,45,10,.35)');
  el(28, 88, 7, 5, '#4a2c14'); el(44, 88, 7, 5, '#4a2c14');
  const g = c.createLinearGradient(16, 0, 56, 0); g.addColorStop(0, L.coat); g.addColorStop(1, L.coat2); c.fillStyle = g;
  c.beginPath(); c.moveTo(27, 48); c.quadraticCurveTo(12, 66, 15, 85); c.quadraticCurveTo(36, 93, 57, 85); c.quadraticCurveTo(60, 66, 45, 48); c.closePath(); c.fill();
  el(15, 68, 5.5, 7, L.coat); el(57, 68, 5.5, 7, L.coat2); el(14, 75, 4.5, 4.5, L.skin); el(58, 75, 4.5, 4.5, L.skin);
  c.fillStyle = 'rgba(255,243,216,.9)'; c.fillRect(17, 70, 38, 4);
  el(36, 33, 20, 20, L.hair); el(36, 37, 16.5, 16, L.skin);
  el(30, 38, 2.4, 3.2, '#3a2413'); el(43, 38, 2.4, 3.2, '#3a2413'); el(25, 44, 3.6, 2.4, 'rgba(226,110,80,.4)'); el(47, 44, 3.6, 2.4, 'rgba(226,110,80,.4)');
  c.strokeStyle = '#8a4a2a'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(36.5, 43, 4, 0.3, 2.8); c.stroke();
  if (L.hat) { el(36, 23, 25, 6.5, L.hat); c.fillStyle = L.hat; c.beginPath(); c.ellipse(36, 20, 15, 14, 0, Math.PI, 0); c.fill(); c.fillStyle = 'rgba(70,41,15,.45)'; c.fillRect(21, 17, 30, 3.5); }
  else { c.fillStyle = L.hair; c.beginPath(); c.ellipse(36, 27, 17.5, 11, 0, Math.PI, 0); c.fill(); }
  t.refresh();
}

/** Droga na mapie, od polany do królewskiego wzgórza. */
const ROAD: [number, number][] = [[715, 1470], [652, 1370], [650, 1320], [722, 1245], [735, 1180], [690, 1108], [612, 1040], [640, 1000], [692, 950], [778, 880], [760, 830], [672, 762], [650, 712], [758, 640], [770, 592], [702, 545], [612, 500], [612, 465], [700, 430], [788, 388], [806, 330]];
const REACH: Record<string, number> = { las: 6, jezioro: 6, wzgorza: 11, kwiaty: 14, gory: 17, zamek: 20 };
/** Wyloty kominów jako ułamek obrazka. */
const SMOKE: Record<string, [number, number]> = { o2: [0.61, 0.26], o3: [0.62, 0.2], o4: [0.705, 0.135], o6: [0.593, 0.03], a3: [0.61, 0.24] };
const SAY = ['Dzień dobry, Wasza Wysokość!', 'Chleb już w piecu.', 'Kto widział moją kurę?', 'Podobno za chmurami jest jezioro.', 'Ładnie tu, prawda?', 'Jutro będzie pogoda.', 'Sadzę jabłonkę dla wnuków.', 'Najlepsze miejsce na dom!', 'Idę na targ, coś przynieść?', 'Ten zamek będzie widać z daleka.', 'Słyszysz ptaki?', 'Mamy coraz więcej sąsiadów.'];
const MAX = 20;

interface Man { sp: Phaser.GameObjects.Image; region: string; x: number; y: number; tx: number; ty: number; wait: number; t: number; v: number; road: number; dir: number }

export class Life {
  private men: Man[] = []; private sails = new Map<number, Phaser.GameObjects.Image>(); private smoke = 0; private bubble: { box: Phaser.GameObjects.Container; m: Man; left: number } | null = null; private said = -1;
  constructor(private s: Phaser.Scene, private g: Game, private spr: Map<number, Phaser.GameObjects.Image>) {}

  sync() {
    const S = this.g.s, want = Math.min(MAX, 2 + Math.ceil((this.g.people() - 2) / 2));
    while (this.men.length > want) { const m = this.men.pop()!; if (this.bubble?.m === m) this.hush(); m.sp.destroy(); }
    while (this.men.length < want) {
      const i = this.men.length, road = i % 4 === 3 && S.regions.length > 1, homes = S.placed.filter((p) => 'og'.includes(p.id[0])), h = homes.length ? homes[i % homes.length] : null;
      const region = (h && this.g.regionAt(h.x, h.y)?.id) || 'polana', at = road ? Math.floor(Math.random() * (Math.max(1, ...S.regions.map((r) => REACH[r] ?? 0)) + 1)) : -1, p = road ? { x: ROAD[at][0], y: ROAD[at][1] } : this.free(region);
      this.men.push({ sp: this.s.add.image(p.x, p.y, `p${i % LOOK.length}`).setOrigin(0.5, 0.93).setScale(0.36), region, ...p, tx: p.x, ty: p.y, wait: Math.random() * 2500, t: Math.random() * 9, v: 20 + Math.random() * 10, road: at, dir: Math.random() < 0.5 ? 1 : -1 });
    }
    for (const p of S.placed) if (p.id === 'g6' && !this.sails.has(p.uid)) this.sails.set(p.uid, this.s.add.image(p.x, p.y, 'g6s').setAngle(Math.random() * 90));
    for (const [u, o] of this.sails) if (!S.placed.some((p) => p.uid === u)) { o.destroy(); this.sails.delete(u); }
  }
  private hit(x: number, y: number) { return this.g.s.placed.some((p) => Math.hypot(p.x - x, (p.y - y) * 1.7) < footprint(p.id) + 8); }
  private free(region: string) {
    const r = C.REGIONS.find((q) => q.id === region)!; let p = { x: r.c[0], y: r.c[1] };
    for (let i = 0; i < 14; i++) { const x = r.c[0] + (Math.random() - 0.5) * r.r[0] * 1.8, y = r.c[1] + (Math.random() - 0.5) * r.r[1] * 1.8; if (inside(x, y, r.poly)) { p = { x, y }; if (!this.hit(x, y)) break; } }
    return p;
  }
  private next(m: Man) {
    if (m.road >= 0) {
      const end = Math.max(1, ...this.g.s.regions.map((r) => REACH[r] ?? 0)); m.road += m.dir;
      if (m.road > end || m.road < 0) { m.dir *= -1; m.road = Phaser.Math.Clamp(m.road, 0, end); m.wait = 2500; }
      [m.tx, m.ty] = ROAD[m.road]; m.tx += Math.random() * 12 - 6; return;
    }
    // Kilka prób znalezienia celu, do którego prowadzi prosta droga bez budynków.
    for (let i = 0; i < 8; i++) { const p = this.free(m.region); let ok = true; for (let k = 1; k <= 6 && ok; k++) ok = !this.hit(m.x + ((p.x - m.x) * k) / 6, m.y + ((p.y - m.y) * k) / 6); if (ok || i === 7) { m.tx = p.x; m.ty = p.y; if (ok) break; } }
    m.wait = Math.random() < 0.6 ? 700 + Math.random() * 3200 : 0;
  }
  update(dt: number) {
    dt = Math.min(dt, 60);
    for (const m of this.men) {
      const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy); let hop = 0;
      if (this.bubble?.m === m) { /* rozmawia */ } else if (m.wait > 0) m.wait -= dt;
      else if (d < 2) this.next(m);
      else { const k = Math.min(1, (m.v * dt) / 1000 / d); m.x += dx * k; m.y += dy * k; m.t += dt / 1000; hop = Math.abs(Math.sin(m.t * 9)); m.sp.setAngle(Math.sin(m.t * 9) * 4); if (Math.abs(dx) > 3) m.sp.setFlipX(dx < 0); }
      if (!hop) m.sp.setAngle(0);
      m.sp.setPosition(m.x, m.y - hop * 3).setDepth(10 + m.y);
    }
    for (const [u, o] of this.sails) { const b = this.spr.get(u); if (!b) continue; const f = b.flipX ? -1 : 1; o.setPosition(b.x + (157 - 144) * b.scaleX * f, b.y + (102 - 288 * 0.86) * b.scaleY).setScale(b.scaleX, b.scaleY).setDepth(b.depth + 0.1).setFlipX(b.flipX).setTint(b.tintTopLeft); o.angle += dt * 0.022 * f; }
    this.smoke += dt;
    if (this.smoke > 330) { this.smoke = 0; this.puff(); }
    const b = this.bubble; if (b) { b.box.setPosition(b.m.x, b.m.y - 40).setScale((this.s.registry.get('host').dpr as number) / this.s.cameras.main.zoom); if ((b.left -= dt) < 0) this.hush(); }
  }
  private puff() {
    const v = this.s.cameras.main.worldView, l = this.g.s.placed.filter((p) => SMOKE[p.id] && v.contains(p.x, p.y)); if (!l.length) return;
    const p = l[Math.floor(Math.random() * l.length)], b = this.spr.get(p.uid); if (!b || b.isTinted) return; const [fx, fy] = SMOKE[p.id], w = 288 * b.scaleX;
    const x = b.x + (fx - 0.5) * w * (b.flipX ? -1 : 1), y = b.y + (fy - 0.86) * w, o = this.s.add.image(x, y, 'glow').setDepth(b.depth + 0.2).setScale(0.09).setAlpha(0.75).setTint(0xf4f1ea);
    this.s.tweens.add({ targets: o, x: x + 16 + Math.random() * 14, y: y - 46 - Math.random() * 16, scale: 0.34, alpha: 0, duration: 2300 + Math.random() * 700, ease: 'Sine.out', onComplete: () => o.destroy() });
  }
  tap(x: number, y: number) {
    const m = this.men.map((q) => ({ q, d: Math.hypot(q.x - x, q.y - 16 - y) })).sort((a, b) => a.d - b.d)[0]; if (!m || m.d > 24) return false;
    this.hush(); let i = Math.floor(Math.random() * SAY.length); if (i === this.said) i = (i + 1) % SAY.length; this.said = i;
    const t = this.s.add.text(0, -22, SAY[i], { fontFamily: '"Baloo 2 Variable"', fontStyle: '700', fontSize: '30px', color: '#46290f' }).setOrigin(0.5).setScale(0.5), w = t.displayWidth + 24, g = this.s.add.graphics();
    g.fillStyle(0x2a1807, 0.25).fillRoundedRect(-w / 2, -36, w, 32, 14).fillStyle(0xfff3d8).fillRoundedRect(-w / 2, -39, w, 32, 14).fillTriangle(-7, -8, 7, -8, 0, 3);
    this.bubble = { box: this.s.add.container(m.q.x, m.q.y, [g, t]).setDepth(8000), m: m.q, left: 2800 }; sfx('pop'); return true;
  }
  private hush() { this.bubble?.box.destroy(); this.bubble = null; }
}
