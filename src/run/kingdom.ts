// Mapa królestwa: miejsca do odbudowy za cegły, chmury nad nieodkrytymi terenami, mieszkańcy na drogach.
import { REGIONS } from '../config/content';
import { LOOK, person, REACH, ROAD, type Look } from '../person';
import type { Ruler } from './rules';
import type { Meta } from './meta';

export type Gift = 'card' | 'demo' | 'reroll' | 'bricks' | 'end' | Ruler;
export interface Place { region: string; name: string; img: string; x: number; y: number; w: number; cost: number; gift: Gift; crown?: number }
const P = (region: string, name: string, img: string, x: number, y: number, w: number, cost: number, gift: Gift, crown?: number): Place => ({ region, name, img, x, y, w, cost, gift, crown });
export const PLACES: Place[] = [
  P('polana', 'Sad jabłoniowy', 'n4', 565, 1590, 190, 6, 'card'), P('polana', 'Fontanna', 'd10', 700, 1640, 160, 10, 'demo'), P('polana', 'Domek leśniczki', 'o3', 850, 1590, 190, 14, 'mira'),
  P('las', 'Stary dąb', 'n6', 235, 1140, 200, 18, 'card'), P('las', 'Pasieka', 'd8', 330, 1215, 170, 20, 'card'), P('las', 'Chata młynarki', 'o2', 435, 1140, 180, 24, 'hania'),
  P('jezioro', 'Młyn wodny', 'g7', 1040, 1135, 200, 26, 'card'), P('jezioro', 'Altana', 'd9', 1050, 1260, 160, 28, 'reroll'), P('jezioro', 'Dwór księcia', 'o6', 1165, 1200, 210, 32, 'leon'),
  P('wzgorza', 'Wiatrak', 'g6', 225, 600, 210, 34, 'card'), P('wzgorza', 'Stodoła', 'g5', 340, 665, 180, 36, 'card'), P('wzgorza', 'Złote pola', 'g3', 440, 600, 170, 38, 'bricks'),
  P('kwiaty', 'Kamienica', 'o5', 965, 680, 200, 40, 'card'), P('kwiaty', 'Staw z liliami', 'd2', 1080, 735, 170, 42, 'card'), P('kwiaty', 'Zielony królik', 'd3', 1185, 680, 140, 44, 'bricks'),
  P('gory', 'Strażnica', 'a4', 195, 205, 180, 48, 'card'), P('gory', 'Kamienny lew', 'd11', 305, 245, 150, 52, 'demo'), P('gory', 'Drzewo życia', 'n7', 415, 205, 190, 56, 'card'),
  P('zamek', 'Złota brama', 'd12', 760, 205, 160, 60, 'reroll'), P('zamek', 'Zamkowe mury', 'a5', 1140, 190, 200, 66, 'bricks'), P('zamek', 'Zamek królewski', 'a8', 950, 185, 330, 90, 'end', 2),
];
export const nextPlace = (m: Meta) => PLACES[m.built] ?? null;
export const FACE: Record<Ruler, Look> = {
  bruno: { skin: '#f0c08e', hair: '#6b3a1c', coat: '#cf5a2c', coat2: '#97391a', hat: '', crown: true }, mira: { skin: '#b97a4b', hair: '#241509', coat: '#4f9a3a', coat2: '#33702a', hat: '', crown: true },
  hania: { skin: '#fadcbc', hair: '#e8b94a', coat: '#e0a01c', coat2: '#ad7408', hat: '', crown: true }, leon: { skin: '#f3c79c', hair: '#3b2414', coat: '#3a76bd', coat2: '#265588', hat: '', crown: true },
};
const pics = new Map<string, string>();
/** Obrazek postaci w wysokiej rozdzielczości, rysowany raz. */
export function face(k: Ruler | number) {
  const key = String(k); if (!pics.has(key)) { const c = document.createElement('canvas'), z = typeof k === 'number' ? 1.5 : 4; c.width = 72 * z; c.height = 100 * z; const x = c.getContext('2d')!; x.scale(z, z); person({ getContext: () => x, refresh() {} }, 0, typeof k === 'number' ? LOOK[k % LOOK.length] : FACE[k]); pics.set(key, c.toDataURL()); }
  return pics.get(key)!;
}

const W = 1344, H = 1792, art = (i: string) => `./art/${i}.webp`, pos = (x: number, y: number, w: number) => `left:${(x / W) * 100}%;top:${(y / H) * 100}%;width:${(w / W) * 100}%`;
const SMOKE: Record<string, [number, number]> = { o2: [61, 26], o3: [62, 20], o6: [59, 3] };
interface Man { el: HTMLImageElement; x: number; y: number; tx: number; ty: number; r: number; home: Place | null; v: number; wait: number; dir: number }
export class KingdomMap {
  private men: Man[] = []; private raf = 0; private last = 0; private map: HTMLElement;
  constructor(private box: HTMLElement) { box.innerHTML = '<div class="map"></div>'; this.map = box.firstElementChild as HTMLElement; }
  /** Rysuje stan po odbudowaniu `built` miejsc. `fresh` to właśnie postawione miejsce. */
  draw(built: number, fresh = -1) {
    const cur = PLACES[built], open = new Set(PLACES.slice(0, built + 1).map((p) => p.region)), opened = fresh >= 0 && cur && cur.region !== PLACES[fresh].region ? cur.region : '';
    const put = (p: Place, i: number) => `<div class="pl${i === fresh ? ' fresh' : ''}" style="${pos(p.x, p.y, p.w)};z-index:${Math.round(p.y)}">${p.img === 'g6' ? `<img src="${art('g6b')}" alt=""><img class="sail" src="${art('g6s')}" alt="">` : `<img src="${art(p.img)}" alt="">`}${SMOKE[p.img] ? `<i class="smoke" style="left:${SMOKE[p.img][0]}%;top:${SMOKE[p.img][1]}%"></i>` : ''}</div>`;
    this.map.innerHTML = `<div class="pl" style="${pos(720, 1535, 170)};z-index:1535"><img src="${art('o2')}" alt=""><i class="smoke" style="left:61%;top:26%"></i></div>` + PLACES.slice(0, built).map(put).join('')
      + (cur ? `<button class="plot" data-a="plot" style="${pos(cur.x, cur.y, cur.w)};z-index:${Math.round(cur.y)}" aria-label="Do odbudowy: ${cur.name}"><img src="${art(cur.img)}" alt=""></button>` : '')
      + REGIONS.filter((r) => !open.has(r.id) || r.id === opened).map((r) => `<div class="fog${r.id === opened ? ' off' : ''}">${Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, d = Math.sqrt(i / 13); return `<img src="${art('i-cloud')}" alt="" style="${pos(r.c[0] + Math.cos(a) * d * r.r[0] * 0.95, r.c[1] + Math.sin(a) * d * r.r[1] * 0.95, 250)}">`; }).join('')}</div>`).join('');
    this.men = []; const end = Math.max(1, ...[...open].map((r) => REACH[r] ?? 1)), n = Math.min(18, 3 + built);
    for (let i = 0; i < n; i++) { const el = document.createElement('img'); el.src = face(i); el.className = 'man'; el.alt = ''; this.map.append(el); const road = i % 3 !== 2 || !built, r = Math.floor(Math.random() * (end + 1)), home = road ? null : PLACES[(i * 5) % built], x = home ? home.x : ROAD[r][0], y = home ? home.y + 30 : ROAD[r][1]; this.men.push({ el, x, y, tx: x, ty: y, r, home, v: 22 + Math.random() * 14, wait: Math.random() * 1500, dir: i % 2 ? 1 : -1 }); }
    this.end = end; this.play();
  }
  private end = 1;
  focus(i: number, smooth = false) { const p = PLACES[Math.min(i, PLACES.length - 1)], b = this.box; b.scrollTo({ left: (p.x / W) * this.map.clientWidth - b.clientWidth / 2, top: (p.y / H) * this.map.clientHeight - b.clientHeight * 0.45, behavior: smooth ? 'smooth' : 'auto' }); }
  play() { cancelAnimationFrame(this.raf); this.last = 0; const f = (t: number) => { const dt = this.last ? Math.min(60, t - this.last) : 16; this.last = t; this.step(dt, t); this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); }
  stop() { cancelAnimationFrame(this.raf); }
  private step(dt: number, t: number) {
    const k = this.map.clientWidth / W;
    for (const m of this.men) {
      const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy); let hop = 0;
      if (m.wait > 0) m.wait -= dt;
      else if (d < 3) { if (m.home) { const a = Math.random() * 6.28; m.tx = m.home.x + Math.cos(a) * m.home.w * 0.5; m.ty = m.home.y + 34 + Math.abs(Math.sin(a)) * 26; m.wait = 600 + Math.random() * 2600; } else { m.r += m.dir; if (m.r > this.end || m.r < 0) { m.dir *= -1; m.r = Math.max(0, Math.min(this.end, m.r)); m.wait = 1800; } m.tx = ROAD[m.r][0] + Math.random() * 14 - 7; m.ty = ROAD[m.r][1]; } }
      else { const q = Math.min(1, (m.v * dt) / 1000 / d); m.x += dx * q; m.y += dy * q; hop = Math.abs(Math.sin(t / 105 + m.v)) * 4; }
      m.el.style.transform = `translate(${m.x * k}px, ${(m.y - hop) * k}px) translate(-50%, -93%) scaleX(${dx < -3 ? -1 : 1})`; m.el.style.zIndex = String(Math.round(m.y));
    }
  }
}
