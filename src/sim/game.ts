// Zasady gry bez Phasera i bez DOM: łatwe do testowania i symulowania.
import * as C from '../config/content';
import type { Cat, Cost, ItemId, Res } from '../config/content';

export interface Placed { uid: number; id: ItemId; x: number; y: number; flip?: boolean }
export interface Order { uid: number; want: ItemId[]; gold: number; xp: number; who: number }
export interface GenState { lvl: number; n: number; t: number }
export interface Save {
  v: number;
  board: (ItemId | null)[];
  corners: number;
  bag: ItemId[];
  bagSize: number;
  res: Record<Res, number>;
  lvl: number;
  xp: number;
  gens: Record<Cat, GenState>;
  made: Record<ItemId, number>;
  disc: Record<ItemId, number>;
  seen: Record<ItemId, number>;
  placed: Placed[];
  tray: ItemId[];
  regions: string[];
  questsDone: string[];
  orders: Order[];
  stats: { merges: number; orders: number; genUps: number; decor: number; placed: number; earned: number; taps: number };
  daily: { day: string; merge: number; order: number; tap: number; got: string[]; chest: boolean };
  incomeT: number;
  bank: number;
  uid: number;
  tut: number;
  ups: Partial<Record<C.UpId, number>>;
  settings: { music: number; sfx: number; hints: boolean };
  savedAt: number;
}
export const SAVE_V = 1;

export type Ev =
  | { t: 'change' } | { t: 'discover'; id: ItemId } | { t: 'level'; n: number; unlock?: Cat } | { t: 'gain'; res: Res; n: number; cell?: number }
  | { t: 'lucky'; cell: number; id: ItemId };

const cells = C.BOARD * C.BOARD;
const dayKey = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export function newSave(now: number): Save {
  const board: (ItemId | null)[] = Array(cells).fill(null);
  // Pierwsza trójka leży tuż obok siebie: pierwsze połączenie to jeden ruch palcem.
  board[16] = 'n1'; board[17] = 'n1'; board[24] = 'n1';
  board[30] = 'o1'; board[32] = 'o1'; board[39] = 'o1';
  const g = (): GenState => ({ lvl: 1, n: C.GEN[0].cap, t: now });
  return {
    v: SAVE_V, board, corners: 0, bag: [], bagSize: C.BAG.start,
    res: { gold: 20, wood: 0, stone: 0, crystal: 0 }, lvl: 1, xp: 0,
    gens: { n: g(), o: g(), g: g(), a: g() },
    made: {}, disc: { n1: 1, o1: 1 }, seen: { n1: 1, o1: 1 },
    placed: [{ uid: 1, id: 'o2', x: 760, y: 1560 }], tray: [], regions: ['polana'], questsDone: [], orders: [],
    stats: { merges: 0, orders: 0, genUps: 0, decor: 0, placed: 0, earned: 0, taps: 0 },
    daily: { day: dayKey(now), merge: 0, order: 0, tap: 0, got: [], chest: false },
    incomeT: now, bank: 0, uid: 2, tut: 0, ups: {}, settings: { music: 0.5, sfx: 0.8, hints: true }, savedAt: now,
  };
}

/** Miejsce na przyszłe migracje: każda wersja podnosi zapis o jeden stopień. */
const MIGRATE: Record<number, (s: Save) => void> = {};
export function loadSave(raw: unknown, now: number): Save | null {
  const s = raw as Save;
  if (!s || typeof s !== 'object' || !Array.isArray(s.board) || s.board.length !== cells || !(s.v >= 1) || s.v > SAVE_V) return null;
  while (s.v < SAVE_V) { MIGRATE[s.v]?.(s); s.v++; }
  const base = newSave(now);
  const out = { ...base, ...s, res: { ...base.res, ...s.res }, stats: { ...base.stats, ...s.stats }, settings: { ...base.settings, ...s.settings }, ups: { ...s.ups }, gens: { ...base.gens, ...s.gens } };
  // Nieznane obiekty (np. z nowszej wersji) nie mogą wywrócić gry.
  const ok = (id: ItemId | null) => id !== null && !!C.ITEMS[id];
  out.board = out.board.map((i) => (ok(i) ? i : null));
  out.bag = out.bag.filter(ok); out.tray = out.tray.filter(ok); out.placed = out.placed.filter((p) => ok(p.id));
  out.orders = out.orders.filter((o) => o.want.every(ok));
  return out;
}

export type MoveResult =
  | { k: 'merge'; from: number; to: number; third: number; made: ItemId }
  | { k: 'move' | 'swap'; from: number; to: number }
  | { k: 'need'; have: number } | { k: 'max' } | { k: 'no' };

export class Game {
  s: Save;
  private subs = new Set<(e: Ev) => void>();
  private undoState: { json: string; until: number } | null = null;
  constructor(save: Save, public now: () => number = Date.now, public rnd: () => number = Math.random) {
    this.s = save;
    this.tick();
    this.fillOrders();
  }
  on(f: (e: Ev) => void) { this.subs.add(f); return () => this.subs.delete(f); }
  private emit(e: Ev) { for (const f of this.subs) f(e); }
  private changed() { this.emit({ t: 'change' }); }

  // ---------- premie ----------
  up(id: C.UpId) { return this.s.ups[id] ?? 0; }
  private per(id: C.UpId) { return this.up(id) * C.UPS.find((u) => u.id === id)!.per; }
  bonus(k: C.BonusKey) { return C.REGIONS.reduce((n, r) => n + (r.bonus?.k === k && this.s.regions.includes(r.id) ? r.bonus.v : 0), 0); }
  cap(c: Cat) { return C.GEN[this.s.gens[c].lvl - 1].cap + this.per('store'); }
  capH() { return C.INCOME_CAP_H + this.per('vault'); }
  orderGold(o: Order) { return Math.round(o.gold * (1 + this.bonus('order') + this.per('market'))); }
  people() { return 2 + this.s.placed.reduce((n, p) => n + (p.id[0] === 'o' ? C.PEOPLE[C.lvlOf(p.id)] : p.id[0] === 'g' ? 1 : 0), 0); }
  buyUp(id: C.UpId) {
    const u = C.UPS.find((x) => x.id === id)!, n = this.up(id), c = C.upCost(u, n);
    if (n >= u.max || !this.can(c)) return false;
    this.bankIncome(); // stary dochód liczy się po starej stawce
    this.pay(c); this.s.ups[id] = n + 1;
    if (id === 'store') for (const k of C.CAT_ORDER) this.s.gens[k].n = Math.min(this.cap(k), this.s.gens[k].n + u.per);
    this.addXp(12 * (n + 1)); this.changed();
    return true;
  }
  wandCost(cell: number) { const id = this.s.board[cell]; return id && C.nextOf(id) ? C.WAND[C.lvlOf(id)] : null; }
  wand(cell: number) {
    const c = this.wandCost(cell);
    if (c === null || !this.pay({ crystal: c })) return null;
    const id = C.nextOf(this.s.board[cell]!)!;
    this.s.board[cell] = id; this.create(id); this.changed();
    return id;
  }

  // ---------- czas ----------
  tick() {
    const now = this.now();
    for (const c of C.CAT_ORDER) {
      const g = this.s.gens[c], d = C.GEN[g.lvl - 1];
      if (g.t > now || g.n >= this.cap(c)) { g.t = now; continue; } // cofnięty zegar nie blokuje generatora
      const k = Math.floor((now - g.t) / (d.regen * 1000));
      if (k > 0) { g.n = Math.min(this.cap(c), g.n + k); g.t += k * d.regen * 1000; }
    }
    if (this.s.incomeT > now) this.s.incomeT = now;
    const day = dayKey(now);
    if (this.s.daily.day !== day) this.s.daily = { day, merge: 0, order: 0, tap: 0, got: [], chest: false };
    if (this.undoState && this.undoState.until < now) this.undoState = null;
  }

  // ---------- plansza ----------
  locked(cell: number) { return C.CORNERS.slice(this.s.corners).some((c) => c.cells.includes(cell)); }
  usable() { return cells - C.CORNERS.slice(this.s.corners).length * 3; }
  used() { return this.s.board.reduce((n, i) => n + (i ? 1 : 0), 0); }
  free() { const out: number[] = []; for (let i = 0; i < cells; i++) if (!this.s.board[i] && !this.locked(i)) out.push(i); return out; }
  same(cell: number) { const id = this.s.board[cell]; return id ? this.s.board.flatMap((x, i) => (x === id && i !== cell ? [i] : [])) : []; }
  /** Id obiektów, z których da się teraz złożyć trójkę. */
  triples() {
    const n: Record<string, number> = {};
    for (const i of this.s.board) if (i && C.nextOf(i)) n[i] = (n[i] ?? 0) + 1;
    return Object.keys(n).filter((k) => n[k] >= 3);
  }
  /** Trzeci element dołącza z planszy: zawsze najbliższy miejscu upuszczenia. */
  third(from: number, to: number) {
    const id = this.s.board[to];
    const d = (i: number) => Math.hypot((i % 7) - (to % 7), Math.floor(i / 7) - Math.floor(to / 7));
    return this.s.board.flatMap((x, i) => (x === id && i !== from && i !== to ? [i] : [])).sort((a, b) => d(a) - d(b))[0] ?? -1;
  }

  move(from: number, to: number): MoveResult {
    const b = this.s.board, a = b[from], t = b[to];
    if (!a || from === to || to < 0 || to >= cells || this.locked(to)) return { k: 'no' };
    if (a === t) {
      const made = C.nextOf(a);
      if (!made) return { k: 'max' };
      const third = this.third(from, to);
      if (third < 0) return { k: 'need', have: 2 };
      this.snap();
      b[from] = null; b[third] = null; b[to] = made;
      this.s.stats.merges++; this.s.daily.merge++;
      const l = C.lvlOf(made), cat = C.catOf(made) as Cat, res = C.CATS[cat].res;
      const craft = 1 + this.per('craft'), gold = craft + this.bonus('mergeGold');
      if (res === 'gold') this.gain(res, Math.round(C.MERGE_GOLD[l] * gold), to);
      else { this.gain(res, Math.round(C.MERGE_MAT[l] * (craft + this.bonus(res as 'wood'))), to); this.gain('gold', Math.ceil((C.MERGE_GOLD[l] / 3) * gold), to); }
      if (l >= 6) this.gain('crystal', l - 5, to);
      const g = this.s.gens[cat];
      g.n = Math.min(this.cap(cat), g.n + 1); // łączenie dokłada ładunek, więc zabawa się nie urywa
      this.create(made);
      if (this.up('fair') && this.rnd() < this.per('fair')) {
        const f = this.free(); if (f.length) { const cell = f[Math.floor(this.rnd() * f.length)]; b[cell] = made; this.s.made[made]++; this.emit({ t: 'lucky', cell, id: made }); }
      }
      if (this.s.tut === 0) this.s.tut = 1;
      this.changed();
      return { k: 'merge', from, to, third, made };
    }
    this.snap();
    b[from] = t; b[to] = a;
    this.changed();
    return { k: t ? 'swap' : 'move', from, to };
  }

  private create(id: ItemId) {
    this.s.made[id] = (this.s.made[id] ?? 0) + 1;
    this.discover(id);
  }
  private discover(id: ItemId) {
    if (this.s.disc[id]) return;
    this.s.disc[id] = 1;
    this.emit({ t: 'discover', id });
    this.addXp(C.catOf(id) === 'd' ? 12 : C.XP_DISCOVER[C.lvlOf(id)]);
  }

  tapGen(c: Cat): { ok: true; id: ItemId; cell: number } | { ok: false; why: 'locked' | 'full' | 'empty' } {
    this.tick();
    const g = this.s.gens[c];
    if (this.s.lvl < C.CATS[c].unlock) return { ok: false, why: 'locked' };
    const free = this.free();
    if (!free.length) return { ok: false, why: 'full' };
    if (g.n <= 0) return { ok: false, why: 'empty' };
    this.undoState = null;
    if (g.n >= this.cap(c)) g.t = this.now();
    g.n--;
    let r = this.rnd() * 100, l = 1;
    for (const p of C.GEN[g.lvl - 1].drop) { if (r < p) break; r -= p; l++; }
    const id = `${c}${Math.min(l, C.GEN[g.lvl - 1].drop.length)}`;
    const cell = free[Math.floor(this.rnd() * free.length)];
    this.s.board[cell] = id;
    this.s.stats.taps++; this.s.daily.tap++;
    if (this.s.tut === 1) this.s.tut = 2;
    this.create(id);
    this.changed();
    return { ok: true, id, cell };
  }

  sell(cell: number) {
    const id = this.s.board[cell];
    if (!id) return 0;
    this.snap();
    this.s.board[cell] = null;
    const n = C.SELL[C.lvlOf(id)];
    this.gain('gold', n, cell); this.changed();
    return n;
  }
  toBag(cell: number) {
    const id = this.s.board[cell];
    if (!id || this.s.bag.length >= this.s.bagSize) return false;
    this.snap(); this.s.board[cell] = null; this.s.bag.push(id); this.changed();
    return true;
  }
  fromBag(i: number) {
    const f = this.free(), id = this.s.bag[i];
    if (!id || !f.length) return -1;
    this.undoState = null;
    const cell = f[Math.floor(f.length / 2)];
    this.s.bag.splice(i, 1); this.s.board[cell] = id; this.changed();
    return cell;
  }
  bagCost() { return this.s.bagSize >= C.BAG.max ? null : { gold: C.BAG.cost(this.s.bagSize) }; }
  growBag() { const c = this.bagCost(); if (!c || !this.pay(c)) return false; this.s.bagSize += C.BAG.step; this.changed(); return true; }

  cornerCost() { return C.CORNERS[this.s.corners]?.cost ?? null; }
  openCorner() { const c = this.cornerCost(); if (c === null || !this.pay({ gold: c })) return false; this.s.corners++; this.changed(); return true; }

  // ---------- cofanie ----------
  private snap() { this.undoState = { json: JSON.stringify(this.s), until: this.now() + C.UNDO_MS }; }
  canUndo() { return !!this.undoState && this.undoState.until >= this.now(); }
  undo() {
    if (!this.canUndo()) return false;
    const { settings } = this.s;
    this.s = JSON.parse(this.undoState!.json); this.s.settings = settings; this.undoState = null;
    this.changed();
    return true;
  }

  // ---------- zasoby ----------
  can(c: Cost) { return (Object.keys(c) as Res[]).every((r) => this.s.res[r] >= c[r]!); }
  private pay(c: Cost) {
    if (!this.can(c)) return false;
    this.undoState = null; // wydane zasoby nie mogą wrócić przez cofnięcie ruchu
    for (const r of Object.keys(c) as Res[]) this.s.res[r] -= c[r]!;
    return true;
  }
  private gain(res: Res, n: number, cell?: number) {
    if (n <= 0) return;
    this.s.res[res] += n;
    if (res === 'gold') this.s.stats.earned += n;
    this.emit({ t: 'gain', res, n, cell });
  }
  addXp(n: number) {
    this.s.xp += n;
    while (this.s.xp >= C.xpFor(this.s.lvl)) {
      this.s.xp -= C.xpFor(this.s.lvl); this.s.lvl++;
      this.gain('gold', 20 * this.s.lvl);
      for (const c of C.CAT_ORDER) this.s.gens[c].n = this.cap(c);
      this.emit({ t: 'level', n: this.s.lvl, unlock: C.CAT_ORDER.find((c) => C.CATS[c].unlock === this.s.lvl) });
    }
  }

  genCost(c: Cat) { return C.GEN[this.s.gens[c].lvl]?.cost ?? null; }
  upGen(c: Cat) {
    const cost = this.genCost(c);
    if (!cost || this.s.lvl < C.CATS[c].unlock || !this.pay(cost)) return false;
    const g = this.s.gens[c];
    g.lvl++; g.n = this.cap(c); this.s.stats.genUps++;
    this.addXp(15 * g.lvl); this.changed();
    return true;
  }

  // ---------- zamówienia ----------
  private makeOrder(): Order {
    // Trzy karty mają prosić o różne rzeczy.
    let o = this.rollOrder();
    for (let i = 0; i < 12 && this.s.orders.some((x) => x.want.join() === o.want.join()); i++) o = this.rollOrder();
    return o;
  }
  private rollOrder(): Order {
    const cats = C.CAT_ORDER.filter((c) => this.s.lvl >= C.CATS[c].unlock);
    const top = Math.min(5, 2 + Math.floor(this.s.lvl / 2));
    const n = this.rnd() < 0.45 ? 1 : this.s.lvl < 3 || this.rnd() < 0.75 ? 2 : 3;
    const want: ItemId[] = [];
    for (let i = 0; i < n; i++) {
      const c = cats[Math.floor(this.rnd() * cats.length)];
      let l = 1 + Math.floor(Math.pow(this.rnd(), 1.3) * top) + (n === 1 ? 1 : 0);
      l = Math.max(2, Math.min(top, l));
      while (l > 2 && !this.s.disc[`${c}${l + 1}`]) l--; // nigdy nie prosimy o najwyższy zdobyty obiekt: zamówienia nie zjadają postępu
      want.push(`${c}${l}`);
    }
    want.sort();
    const val = want.reduce((v, id) => v + C.SELL[C.lvlOf(id)], 0);
    return { uid: this.s.uid++, want, gold: Math.round(val * 2.6 + 6 * n), xp: 3 + Math.round(Math.sqrt(val) * 2.2), who: Math.floor(this.rnd() * 6) };
  }
  private fillOrders() { while (this.s.orders.length < 3) this.s.orders.push(this.makeOrder()); }
  /** Które pola planszy pokryją zamówienie; -1 oznacza brak. */
  orderCells(o: Order) {
    const used = new Set<number>();
    return o.want.map((id) => { const i = this.s.board.findIndex((x, k) => x === id && !used.has(k)); if (i >= 0) used.add(i); return i; });
  }
  deliver(uid: number) {
    const i = this.s.orders.findIndex((o) => o.uid === uid), o = this.s.orders[i];
    if (!o) return null;
    const c = this.orderCells(o);
    if (c.includes(-1)) return null;
    this.undoState = null;
    for (const k of c) this.s.board[k] = null;
    this.s.stats.orders++; this.s.daily.order++;
    this.gain('gold', this.orderGold(o));
    this.s.orders[i] = this.makeOrder();
    this.addXp(o.xp); this.changed();
    return c;
  }
  swapOrder(uid: number) {
    const i = this.s.orders.findIndex((o) => o.uid === uid);
    if (i < 0) return;
    this.undoState = null;
    this.s.orders[i] = this.makeOrder(); this.changed();
  }

  // ---------- zadania ----------
  questProg(q: C.QuestDef) {
    const s = this.s;
    const v = { merge: s.stats.merges, make: s.made[q.arg!] ?? 0, place: s.stats.placed, region: +s.regions.includes(q.arg!), level: s.lvl, order: s.stats.orders, gen: s.stats.genUps, decor: s.stats.decor, discover: Object.keys(s.disc).length, earn: s.stats.earned }[q.kind];
    return Math.min(q.goal, v);
  }
  activeQuests() { return C.QUESTS.filter((q) => !this.s.questsDone.includes(q.id)).slice(0, 3); }
  readyCount() {
    const d = this.s.daily;
    return this.activeQuests().filter((q) => this.questProg(q) >= q.goal).length
      + C.DAILY.filter((x) => d[x.id] >= x.goal && !d.got.includes(x.id)).length + (d.got.length === C.DAILY.length && !d.chest ? 1 : 0);
  }
  claimQuest(id: string) {
    const q = this.activeQuests().find((x) => x.id === id);
    if (!q || this.questProg(q) < q.goal) return null;
    this.undoState = null;
    this.s.questsDone.push(id);
    this.gain('gold', q.gold);
    if (q.gift) { this.s.tray.push(q.gift); this.s.stats.decor++; this.discover(q.gift); }
    this.addXp(q.xp); this.changed();
    return q;
  }
  dailyGold() { return 25 + this.s.lvl * 15; }
  claimDaily(id: (typeof C.DAILY)[number]['id']) {
    const d = this.s.daily, t = C.DAILY.find((x) => x.id === id)!;
    if (d[id] < t.goal || d.got.includes(id)) return false;
    this.undoState = null;
    d.got.push(id); this.gain('gold', this.dailyGold()); this.addXp(10 + this.s.lvl * 2); this.changed();
    return true;
  }
  claimChest() {
    const d = this.s.daily;
    if (d.chest || d.got.length < C.DAILY.length) return false;
    this.undoState = null;
    d.chest = true; this.gain('gold', this.dailyGold() * 3); this.gain('crystal', 1); this.gain('wood', 10 + this.s.lvl * 4); this.gain('stone', this.s.lvl >= 3 ? 5 + this.s.lvl * 3 : 0);
    this.changed();
    return true;
  }

  // ---------- królestwo ----------
  canPlaceItem(id: ItemId) { return C.catOf(id) === 'd' || C.lvlOf(id) >= C.MIN_PLACE_LVL; }
  toTray(cell: number) {
    const id = this.s.board[cell];
    if (!id || !this.canPlaceItem(id)) return false;
    this.snap(); this.s.board[cell] = null; this.s.tray.push(id); this.changed();
    return true;
  }
  regionAt(x: number, y: number) { return C.REGIONS.find((r) => inside(x, y, r.poly)) ?? null; }
  spotOk(id: ItemId, x: number, y: number, uid = -1) {
    const r = this.regionAt(x, y);
    if (!r || !this.s.regions.includes(r.id)) return false;
    const R = footprint(id);
    return this.s.placed.every((p) => p.uid === uid || Math.hypot(p.x - x, (p.y - y) * 1.7) >= (R + footprint(p.id)) * 0.8);
  }
  place(i: number, x: number, y: number): Placed | null {
    const id = this.s.tray[i];
    if (!id || !this.spotOk(id, x, y)) return null;
    this.undoState = null;
    this.bankIncome();
    this.s.tray.splice(i, 1);
    const p: Placed = { uid: this.s.uid++, id, x: Math.round(x), y: Math.round(y) };
    this.s.placed.push(p); this.s.stats.placed++;
    this.changed();
    return p;
  }
  movePlaced(uid: number, x: number, y: number) {
    const p = this.s.placed.find((k) => k.uid === uid);
    if (!p || !this.spotOk(p.id, x, y, uid)) return false;
    p.x = Math.round(x); p.y = Math.round(y); this.undoState = null; this.changed();
    return true;
  }
  flip(uid: number) { const p = this.s.placed.find((k) => k.uid === uid); if (p) { p.flip = !p.flip; this.undoState = null; this.changed(); } }
  unplace(uid: number) {
    const i = this.s.placed.findIndex((k) => k.uid === uid);
    if (i < 0) return;
    this.undoState = null; this.bankIncome();
    this.s.tray.push(this.s.placed[i].id); this.s.placed.splice(i, 1);
    this.changed();
  }
  trayToBoard(i: number) {
    const id = this.s.tray[i], f = this.free();
    if (!id || C.catOf(id) === 'd' || !f.length) return -1;
    this.undoState = null;
    const cell = f[Math.floor(f.length / 2)];
    this.s.tray.splice(i, 1); this.s.board[cell] = id; this.changed();
    return cell;
  }
  canUnlock(r: C.RegionDef) { return !this.s.regions.includes(r.id) && this.s.lvl >= r.lvl && this.can(r.cost); }
  unlock(id: string) {
    const r = C.REGIONS.find((x) => x.id === id);
    if (!r || !this.canUnlock(r)) return false;
    this.bankIncome(); this.pay(r.cost);
    this.s.regions.push(id); this.addXp(r.xp); this.changed();
    return true;
  }
  buyDecor(id: ItemId) {
    const d = C.DECOR.find((x) => x.id === id);
    if (!d || this.s.lvl < d.unlock || !this.pay({ gold: d.price })) return false;
    this.s.tray.push(id); this.s.stats.decor++; this.discover(id); this.changed();
    return true;
  }
  incomeH() {
    const d = C.DECOR_INCOME_H * (1 + this.bonus('decor'));
    return Math.round(this.s.placed.reduce((n, p) => n + (C.catOf(p.id) === 'd' ? d : C.INCOME_H[C.lvlOf(p.id)]), 0) * (1 + this.bonus('income') + this.per('roads')));
  }
  /** Przed zmianą układu odkładamy dotychczasowy dochód, żeby nowy budynek nie liczył się wstecz. */
  private bankIncome() { this.s.bank = this.incomeExact(); this.s.incomeT = this.now(); }
  private incomeExact() {
    const bank = this.s.bank;
    const h = Math.min(this.capH(), (this.now() - this.s.incomeT) / 3600_000);
    return Math.min(bank + this.incomeH() * h, Math.max(bank, this.incomeH() * this.capH()));
  }
  income() { return Math.floor(this.incomeExact()); }
  collect() {
    const n = this.income();
    if (n < 1) return 0;
    this.undoState = null;
    this.s.bank = this.incomeExact() - n; this.s.incomeT = this.now();
    this.gain('gold', n); this.changed();
    return n;
  }
  markSeen(id: ItemId) { if (this.s.disc[id] && !this.s.seen[id]) { this.s.seen[id] = 1; this.changed(); } }
  setTut(n: number) { this.s.tut = n; this.changed(); }
  touch() { this.changed(); }
}

export const footprint = (id: ItemId) => (C.catOf(id) === 'd' ? 33 : 30 + C.lvlOf(id) * 6);
/** Szerokość obiektu na mapie w pikselach mapy. */
export const mapSize = (id: ItemId) => (C.catOf(id) === 'd' ? 88 : 76 + C.lvlOf(id) * 17);
export function inside(x: number, y: number, p: [number, number][]) {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r;
  }
  return r;
}
