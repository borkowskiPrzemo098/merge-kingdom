// Zasady jednej partii: 12 pór roku, stawianie, łączenie sąsiadów, karty i zimowe próby. Bez grafiki i bez DOM.
export type Kind = 'n' | 'o' | 'g' | 'a';
export type Id = string; // np. 'n3'; 'x0' to kamień przemian
export const N = 6, CELLS = N * N, SEASONS = 12, MAXL = 8;
export const KINDS: Kind[] = ['n', 'o', 'g', 'a'];
export const kind = (i: Id) => i[0] as Kind, lvl = (i: Id) => +i.slice(1);
/** Wartość obiektu danego poziomu. */
export const V = [0, 1, 4, 13, 40, 120, 360, 1000, 3000];
export const TARGETS = [18, 45, 90, 140, 220, 340, 500, 720, 1080, 1500, 2050, 2700];
export const target = (s: number) => (s < SEASONS ? TARGETS[s] : Math.round((TARGETS[SEASONS - 1] * Math.pow(1.45, s - SEASONS + 1)) / 50) * 50);

export const KIND_INFO: Record<Kind, { name: string; rule: string }> = {
  n: { name: 'Drzewa', rule: 'Połączenia drzew dają podwójny plon' },
  o: { name: 'Domy', rule: '+50% plonu za każde drzewo obok' },
  g: { name: 'Gospodarstwa', rule: '+50% plonu za każde gospodarstwo obok' },
  a: { name: 'Zamki', rule: 'Wzmacniają sąsiadów o 20% za każdy swój poziom' },
};

export type CardId = keyof typeof CARDS;
interface Card { name: string; text: string; img: string; k?: Kind; rare?: boolean; late?: boolean }
const C = <T extends Record<string, Card>>(x: T) => x as { [K in keyof T]: Card };
export const CARDS = C({
  las2: { name: 'Gęsty las', text: 'Drzewa łączą się już po dwa', img: 'n5', k: 'n', rare: true },
  zywica: { name: 'Złota żywica', text: 'Połączenia drzew dają jeszcze 3 razy więcej', img: 'n7', k: 'n' },
  nasiona: { name: 'Nasiona na wietrze', text: 'Po połączeniu drzew obok wyrasta sadzonka', img: 'n1', k: 'n', late: true },
  leśnik: { name: 'Leśniczówka', text: 'Częściej dostajesz drzewa', img: 'gen-n', k: 'n' },
  zielen: { name: 'Domy w zieleni', text: 'Drzewo obok daje domowi +100% zamiast +50%', img: 'd4', k: 'o' },
  sasiedzi: { name: 'Dobrzy sąsiedzi', text: 'Domy dają sobie nawzajem +60%', img: 'd9', k: 'o' },
  rynek: { name: 'Rynek', text: 'Każdy dom od poziomu 3 podnosi całe żniwa o 12%', img: 'd10', k: 'o', rare: true },
  skraj: { name: 'Domy na skraju', text: 'Domy przy brzegu planszy dają podwójny plon', img: 'o2', k: 'o', late: true },
  ciesla: { name: 'Wóz cieśli', text: 'Częściej dostajesz domy', img: 'gen-o', k: 'o' },
  zyzna: { name: 'Żyzna ziemia', text: 'Gospodarstwo obok daje +100% zamiast +50%', img: 'g3', k: 'g' },
  rzedy: { name: 'Długie pola', text: 'Gospodarstwa liczą wszystkie inne w swoim rzędzie, nie tylko obok', img: 'g2', k: 'g', rare: true, late: true },
  plodo: { name: 'Płodozmian', text: 'Gospodarstwa dają +15% za każdą minioną porę roku', img: 'd7', k: 'g' },
  dozynki: { name: 'Dożynki', text: 'Połączenia gospodarstw dają 3 razy więcej', img: 'g8', k: 'g' },
  rolnik: { name: 'Wóz rolnika', text: 'Częściej dostajesz gospodarstwa', img: 'gen-g', k: 'g' },
  mury: { name: 'Szerokie mury', text: 'Zamki wzmacniają też pola na ukos', img: 'a5', k: 'a' },
  korona: { name: 'Korona', text: 'Zamki dają 5 razy większy plon', img: 'a8', k: 'a', rare: true },
  blask: { name: 'Blask wież', text: 'Zamki wzmacniają o 40% za poziom zamiast 20%', img: 'a4', k: 'a', late: true },
  kamieniarz: { name: 'Kamieniarz', text: 'Częściej dostajesz zamki', img: 'gen-a', k: 'a' },
  echo: { name: 'Echo', text: 'Każde kolejne połączenie w łańcuchu jeszcze podwaja plon', img: 'd6', rare: true },
  rodzina: { name: 'Wielka rodzina', text: 'Połączenie 4 obiektów daje obiekt o 2 poziomy wyższy', img: 'o6' },
  kilof: { name: 'Szczęśliwy kilof', text: 'Reakcja łańcuchowa daje jedno wyburzenie', img: 'i-stone', late: true },
  strony: { name: 'Cztery strony świata', text: 'Obiekt z trzema różnymi rodzajami obok daje podwójny plon', img: 'd5', rare: true, late: true },
  luz: { name: 'Dużo przestrzeni', text: 'Każde wolne pole podnosi żniwa o 3%', img: 'd2' },
  tlok: { name: 'Gwarne miasto', text: 'Przy najwyżej 8 wolnych polach żniwa rosną o 60%', img: 'o5', late: true },
  kamien: { name: 'Kamień przemian', text: 'Co porę roku dostajesz kamień, który kopiuje najlepszego sąsiada', img: 'i-crystal', rare: true },
  dzien: { name: 'Dłuższy dzień', text: 'Każda pora roku ma o jedną turę więcej', img: 'i-star', rare: true },
  wybor: { name: 'Pełny plecak', text: 'Dostajesz 4 obiekty, stawiasz 3 wybrane', img: 'i-bag' },
  lepsze: { name: 'Lepsze materiały', text: 'Częściej dostajesz obiekty poziomu 2', img: 'i-wood' },
  recykling: { name: 'Nic się nie marnuje', text: 'Wyburzony obiekt daje 3 razy swój plon', img: 'i-chest', late: true },
  ostatni: { name: 'Ostatni wóz', text: 'Połączenia w ostatniej turze pory roku dają 3 razy więcej', img: 'gen-o', late: true },
  mroz: { name: 'Lodowe ogrody', text: 'Każda zima podnosi żniwa o 50%', img: 'd12' },
});
export const ALL_CARDS = Object.keys(CARDS) as CardId[];
export const START_CARDS = ALL_CARDS.filter((c) => !CARDS[c].late), LATE_CARDS = ALL_CARDS.filter((c) => CARDS[c].late);
const FOCUS: Record<Kind, CardId> = { n: 'leśnik', o: 'ciesla', g: 'rolnik', a: 'kamieniarz' };

// ---------- władcy i korony ----------
export type Ruler = 'bruno' | 'mira' | 'hania' | 'leon';
export const RULERS: Record<Ruler, { name: string; role: string; card: CardId; weak: string; tip: string; k: Kind }> = {
  bruno: { name: 'Bruno', role: 'cieśla', card: 'sasiedzi', weak: 'Połączenia drzew nie dają podwójnego plonu', tip: 'Buduj zwarte osiedla', k: 'o' },
  mira: { name: 'Mira', role: 'leśniczka', card: 'las2', weak: 'Zamki wzmacniają sąsiadów o połowę słabiej', tip: 'Poluj na długie łańcuchy', k: 'n' },
  hania: { name: 'Hania', role: 'młynarka', card: 'rzedy', weak: 'Domy dają połowę żniw', tip: 'Zapełniaj całe rzędy polami', k: 'g' },
  leon: { name: 'Leon', role: 'książę', card: 'korona', weak: 'Drzewa nie dają żniw, tylko plon z połączeń', tip: 'Stawiaj zamki i dbaj o miejsce', k: 'a' },
};
export const RULER_IDS = Object.keys(RULERS) as Ruler[];
/** Każda korona dokłada jedno utrudnienie do wszystkich poprzednich. */
export const CROWNS = ['Cele wyższe o 10%', 'Zaczynasz bez wyburzeń', 'Wybierasz z 2 kart zamiast z 3', 'Każda zima zamraża dodatkowe 3 pola', 'Cele wyższe o kolejne 10%', 'Nie widzisz obiektów na następną turę', 'Po zimie nie wybierasz karty', 'Cele wyższe o kolejne 15%'];
export const goalMul = (crown = 0) => 1 + (crown >= 1 ? 0.1 : 0) + (crown >= 5 ? 0.1 : 0) + (crown >= 8 ? 0.15 : 0);
export const goalOf = (s: Run, season = s.season) => Math.round(target(season) * goalMul(s.crown));
export interface Setup { ruler?: Ruler; crown?: number; demo?: number; rerolls?: number }

export type Trial = 'mroz' | 'smok' | 'danina' | 'final';
export const TRIALS: Record<Trial, { name: string; text: string }> = {
  mroz: { name: 'Mróz', text: 'Sześć pól zamarza. Do wiosny nic na nich nie postawisz, nie połączysz i nie zbierzesz.' },
  smok: { name: 'Smok', text: 'Smok wypatruje najcenniejszy budynek. Po dwóch turach pali to pole i obiekt traci poziom.' },
  danina: { name: 'Danina', text: 'Król zabiera połowę żniw z tego rodzaju, którego masz najwięcej.' },
  final: { name: 'Zima stulecia', text: 'Pięć pól zamarza, a nad królestwem krąży smok.' },
};

export interface Run {
  v: 1; seed: number; rng: number; season: number; turn: number; board: (Id | null)[]; hand: (Id | null)[]; next: Id[]; placed: number; moved: boolean;
  cards: CardId[]; pool: CardId[]; plon: number; demo: number; offer: CardId[]; phase: 'play' | 'harvest' | 'draft' | 'lost' | 'won';
  ruler?: Ruler; crown?: number; rerolls?: number; trials: Trial[]; frozen: number[]; dragon: { cell: number; left: number } | null; tax: Kind | null; stats: { total: number; chain: number; merges: number; top: Id };
}
export type Ev = { t: 'move'; from: number; to: number; id: Id } | { t: 'place'; cell: number; id: Id } | { t: 'merge'; from: number[]; to: number; id: Id; gain: number; chain: number } | { t: 'seed'; cell: number } | { t: 'burn'; cell: number; id: Id | null } | { t: 'demo'; cell: number; gain: number } | { t: 'kilof' } | { t: 'deal' } | { t: 'end' };

export const NEAR: number[][] = [], DIAG: number[][] = [];
for (let c = 0; c < CELLS; c++) {
  const x = c % N, y = Math.floor(c / N), at = (d: number[][]) => d.map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => b * N + a);
  NEAR.push(at([[0, -1], [1, 0], [0, 1], [-1, 0]])); DIAG.push(at([[1, -1], [1, 1], [-1, 1], [-1, -1]]));
}

const rnd = (s: Run) => { let t = (s.rng = (s.rng + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = <T>(s: Run, a: T[]) => a[Math.floor(rnd(s) * a.length)];
export const has = (s: Run, c: CardId) => s.cards.includes(c);
export const turns = (s: Run) => 5 + (has(s, 'dzien') ? 1 : 0);
export const winter = (season: number) => season % 4 === 3;
export const trial = (s: Run, season = s.season): Trial | null => (winter(season) ? s.trials[Math.floor(season / 4) % s.trials.length] : null);
export const empties = (s: Run) => s.board.flatMap((b, i) => (b || s.frozen.includes(i) ? [] : [i]));

export function newRun(seed: number, pool: CardId[] = START_CARDS, o: Setup = {}): Run {
  const s: Run = { v: 1, seed, rng: seed | 0, season: 0, turn: 0, board: Array(CELLS).fill(null), hand: [], next: [], placed: 0, moved: false, cards: o.ruler ? [RULERS[o.ruler].card] : [], pool: [...pool], plon: 0, demo: ((o.crown ?? 0) >= 2 ? 0 : 2) + (o.demo ?? 0), ruler: o.ruler, crown: o.crown ?? 0, rerolls: o.rerolls ?? 0, offer: [], phase: 'play', trials: [], frozen: [], dragon: null, tax: null, stats: { total: 0, chain: 0, merges: 0, top: 'n1' } };
  const t: Trial[] = ['mroz', 'smok', 'danina']; const a = pick(s, t), b = pick(s, t.filter((x) => x !== a)); s.trials = [a, b, 'final'];
  for (let i = 0; i < 5; i++) s.board[pick(s, empties(s))] = `${KINDS[i % 4]}1`;
  s.next = roll(s); deal(s); return s;
}
function one(s: Run): Id {
  const w = KINDS.map((k) => (has(s, FOCUS[k]) ? 2.4 : 1)); let r = rnd(s) * w.reduce((a, b) => a + b, 0), k: Kind = 'n';
  for (let i = 0; i < 4; i++) { r -= w[i]; if (r < 0) { k = KINDS[i]; break; } }
  const p2 = Math.min(0.55, s.season * 0.04 + (has(s, 'lepsze') ? 0.25 : 0)), p3 = s.season >= 5 ? Math.min(0.2, (s.season - 4) * 0.025) : 0, q = rnd(s);
  return k + (q < p3 ? 3 : q < p3 + p2 ? 2 : 1);
}
const roll = (s: Run) => Array.from({ length: has(s, 'wybor') ? 4 : 3 }, () => one(s));
function deal(s: Run) { s.hand = s.next; s.next = roll(s); s.placed = 0; s.moved = false; if (has(s, 'kamien') && s.turn === 0) s.hand[0] = 'x0'; }

function group(s: Run, c: number) {
  const id = s.board[c], out = [c]; if (!id || s.frozen.includes(c)) return out;
  for (let i = 0; i < out.length; i++) for (const n of NEAR[out[i]]) if (s.board[n] === id && !out.includes(n) && !s.frozen.includes(n)) out.push(n);
  return out;
}
const need = (s: Run, id: Id) => (kind(id) === 'n' && has(s, 'las2') ? 2 : 3);

function resolve(s: Run, start: number, ev: Ev[]) {
  const q = [start]; let chain = 0;
  while (q.length) {
    const c = q.shift()!, id = s.board[c]; if (!id || lvl(id) >= MAXL) continue;
    const g = group(s, c); if (g.length < need(s, id)) continue;
    chain++; const k = kind(id), made = k + Math.min(MAXL, lvl(id) + (g.length >= 4 && has(s, 'rodzina') ? 2 : 1));
    for (const x of g) s.board[x] = null; s.board[c] = made;
    const last = s.turn === turns(s) - 1;
    const gain = Math.round(V[lvl(made)] * Math.max(1, g.length / 3) * ((chain * (chain + 1)) / 2) * (has(s, 'echo') ? 2 ** (chain - 1) : 1) * (k === 'n' && s.ruler !== 'bruno' ? 2 : 1) * (k === 'n' && has(s, 'zywica') ? 3 : 1) * (k === 'g' && has(s, 'dozynki') ? 3 : 1) * (last && has(s, 'ostatni') ? 3 : 1));
    s.plon += gain; s.stats.merges++; s.stats.chain = Math.max(s.stats.chain, chain); if (lvl(made) > lvl(s.stats.top)) s.stats.top = made;
    ev.push({ t: 'merge', from: g, to: c, id: made, gain, chain });
    if (chain === 2 && has(s, 'kilof')) { s.demo++; ev.push({ t: 'kilof' }); }
    q.push(c);
    if (k === 'n' && has(s, 'nasiona')) { const f = NEAR[c].filter((x) => !s.board[x] && !s.frozen.includes(x)); if (f.length) { const x = pick(s, f); s.board[x] = 'n1'; ev.push({ t: 'seed', cell: x }); q.push(x); } }
  }
}
export const canPlace = (s: Run, c: number) => s.phase === 'play' && !s.board[c] && !s.frozen.includes(c);

export function place(s: Run, h: number, c: number): Ev[] | null {
  let id = s.hand[h]; if (!id || !canPlace(s, c)) return null;
  if (id === 'x0') { const b = NEAR[c].filter((n) => s.board[n] && !s.frozen.includes(n)).map((n) => s.board[n]!).sort((p, q) => lvl(q) - lvl(p)); id = b[0] ?? `${pick(s, KINDS)}1`; }
  const ev: Ev[] = [{ t: 'place', cell: c, id }]; s.board[c] = id; s.hand[h] = null; s.placed++; resolve(s, c, ev);
  if (s.placed >= 3) endTurn(s, ev); else stuck(s, ev);
  return ev;
}
function endTurn(s: Run, ev: Ev[]) {
  if (s.dragon && --s.dragon.left <= 0) {
    const c = s.dragon.cell, id = s.board[c]; if (id) { const l = lvl(id) - 1; s.board[c] = l ? kind(id) + l : null; ev.push({ t: 'burn', cell: c, id: s.board[c] }); }
    s.dragon = null;
  }
  s.turn++;
  if (s.turn >= turns(s)) { s.phase = 'harvest'; s.hand = []; s.dragon = null; ev.push({ t: 'end' }); return; }
  if (!s.dragon) aim(s);
  deal(s); ev.push({ t: 'deal' }); stuck(s, ev);
}
/** Pełna plansza i brak wyburzeń kończy porę roku wcześniej. */
function stuck(s: Run, ev: Ev[]) { if (!empties(s).length && !s.demo) { s.phase = 'harvest'; s.hand = []; s.dragon = null; ev.push({ t: 'end' }); } }
function aim(s: Run) {
  const t = trial(s); if ((t !== 'smok' && t !== 'final') || s.turn > turns(s) - 2) return;
  const c = s.board.map((b, i) => [b ? V[lvl(b)] : 0, i]).filter((x) => x[0]).sort((a, b) => b[0] - a[0])[0]; if (c) s.dragon = { cell: c[1], left: 2 };
}
/** Raz na turę można przesunąć jeden obiekt na wolne pole. */
export function move(s: Run, a: number, b: number): Ev[] | null {
  const id = s.board[a]; if (!id || s.moved || s.frozen.includes(a) || !canPlace(s, b)) return null;
  s.board[a] = null; s.board[b] = id; s.moved = true; const ev: Ev[] = [{ t: 'move', from: a, to: b, id }]; resolve(s, b, ev); return ev;
}
export function demolish(s: Run, c: number): Ev[] | null {
  const id = s.board[c]; if (s.phase !== 'play' || !id || !s.demo || s.frozen.includes(c)) return null;
  const gain = has(s, 'recykling') ? Math.round(income(s, c) * 3) : 0; s.demo--; s.board[c] = null; s.plon += gain; return [{ t: 'demo', cell: c, gain }];
}

/** Plon jednego pola na koniec pory roku, bez premii dla całych żniw. */
export function income(s: Run, c: number): number {
  const id = s.board[c]; if (!id || s.frozen.includes(c)) return 0;
  const k = kind(id), near = NEAR[c].flatMap((n) => (s.board[n] ? [kind(s.board[n]!)] : [])); let add = 1, mul = 1;
  if (k === 'o') { add += near.filter((x) => x === 'n').length * (has(s, 'zielen') ? 1 : 0.5); if (has(s, 'sasiedzi')) add += near.filter((x) => x === 'o').length * 0.6; if (has(s, 'skraj') && NEAR[c].length < 4) mul *= 2; }
  if (k === 'g') {
    let m = near.filter((x) => x === 'g').length;
    if (has(s, 'rzedy')) { const y = Math.floor(c / N); m = 0; for (let i = 0; i < N; i++) if (y * N + i !== c && s.board[y * N + i]?.[0] === 'g') m++; for (const n of [c - N, c + N]) if (s.board[n]?.[0] === 'g') m++; }
    add += m * (has(s, 'zyzna') ? 1 : 0.5); if (has(s, 'plodo')) add += s.season * 0.15;
  }
  if (k === 'a') mul *= has(s, 'korona') ? 5 : 1;
  for (const n of has(s, 'mury') ? [...NEAR[c], ...DIAG[c]] : NEAR[c]) { const b = s.board[n]; if (b && kind(b) === 'a' && !s.frozen.includes(n)) add += lvl(b) * (has(s, 'blask') ? 0.4 : 0.2) * (s.ruler === 'mira' ? 0.5 : 1); }
  if (has(s, 'strony') && new Set(near).size >= 3) mul *= 2;
  if (s.tax === k) mul *= 0.5; if (k === 'o' && s.ruler === 'hania') mul *= 0.5; if (k === 'n' && s.ruler === 'leon') mul = 0;
  return V[lvl(id)] * (k === 'n' || k === 'a' ? 0.5 : 1) * add * mul;
}
export function harvestMul(s: Run) {
  let m = 1; const free = s.board.filter((b) => !b).length;
  if (has(s, 'rynek')) m += s.board.filter((b) => b && kind(b) === 'o' && lvl(b) >= 3).length * 0.12;
  if (has(s, 'luz')) m += free * 0.03; if (has(s, 'tlok') && free <= 8) m += 0.6; if (has(s, 'mroz') && winter(s.season)) m += 0.5;
  return m;
}
export const harvest = (s: Run) => { let n = 0; for (let c = 0; c < CELLS; c++) n += income(s, c); return Math.round(n * harvestMul(s)); };

/** Rozlicza żniwa: dalej do wyboru karty, koniec partii albo zwycięstwo. */
export function settle(s: Run) {
  if (s.phase !== 'harvest') return 0;
  const h = harvest(s); s.plon += h; s.stats.total += s.plon;
  if (s.plon < goalOf(s)) s.phase = 'lost'; else if (s.season === SEASONS - 1) s.phase = 'won'; else draft(s);
  return h;
}
function draft(s: Run) {
  s.phase = 'draft'; s.offer = []; if ((s.crown ?? 0) >= 7 && winter(s.season)) return;
  const left = s.pool.filter((c) => !s.cards.includes(c)), n = (s.crown ?? 0) >= 3 ? 2 : 3;
  while (s.offer.length < n && left.length) {
    // Karty pasujące do już zebranych trafiają się trochę częściej, żeby dało się zbudować strategię.
    const w = left.map((c) => (CARDS[c].rare ? 0.55 : 1) * (CARDS[c].k && s.cards.some((x) => CARDS[x].k === CARDS[c].k) ? 1.5 : 1)); let r = rnd(s) * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < left.length - 1 && (r -= w[i]) >= 0) i++; s.offer.push(...left.splice(i, 1));
  }
}
/** Wymiana wszystkich kart do wyboru na inne. */
export const canReroll = (s: Run) => s.phase === 'draft' && !!s.rerolls && !!s.offer.length && s.pool.filter((c) => !s.cards.includes(c)).length >= s.offer.length * 2;
export function reroll(s: Run) { if (!canReroll(s)) return false; const old = s.offer; s.rerolls = (s.rerolls ?? 1) - 1; s.pool = s.pool.filter((c) => !old.includes(c)); draft(s); s.pool.push(...old); return true; }
/** Wybór karty (albo null: dwa dodatkowe wyburzenia) i początek kolejnej pory roku. */
export function choose(s: Run, c: CardId | null) {
  if (s.phase === 'won') s.phase = 'draft'; else if (s.phase !== 'draft' || (c && !s.offer.includes(c))) return;
  if (c) s.cards.push(c); else s.demo += 2;
  s.offer = []; s.season++; s.turn = 0; s.plon = 0; s.demo++; s.phase = 'play'; s.frozen = []; s.tax = null; s.dragon = null;
  const t = trial(s);
  if (t === 'mroz' || t === 'final' || (t && (s.crown ?? 0) >= 4)) { const a = Array.from({ length: CELLS }, (_, i) => i); for (let i = 0; i < (t === 'mroz' ? 6 : t === 'final' ? 5 : 0) + ((s.crown ?? 0) >= 4 ? 3 : 0); i++) s.frozen.push(...a.splice(Math.floor(rnd(s) * a.length), 1)); }
  if (t === 'danina') s.tax = KINDS.map((k) => [k, s.board.reduce((n, b, i) => n + (b && kind(b) === k ? income(s, i) : 0), 0)] as const).sort((a, b) => b[1] - a[1])[0][0];
  aim(s); s.next = roll(s); deal(s); const ev: Ev[] = []; stuck(s, ev);
}
/** Dalsza gra po zwycięstwie: cele rosną bez końca. */
export function goOn(s: Run) { if (s.phase === 'won') draft(s); }
export const clone = (s: Run): Run => ({ ...s, board: [...s.board], hand: [...s.hand], next: [...s.next], cards: [...s.cards], frozen: [...s.frozen], offer: [...s.offer], dragon: s.dragon && { ...s.dragon }, stats: { ...s.stats } });
/** Co da postawienie obiektu na polu: plon od razu i zmiana żniw. */
export function preview(s: Run, h: number, c: number, from = -1) {
  const t = clone(s), a = harvest(s); t.turn = Math.min(t.turn, turns(t) - 1); if (from < 0) t.placed = -9; const ev = from < 0 ? place(t, h, c) : move(t, from, c); if (!ev) return null;
  const m = ev.filter((e) => e.t === 'merge'); return { now: t.plon - s.plon, later: harvest(t) - a, cells: [...new Set(m.flatMap((e) => (e.t === 'merge' ? e.from : [])))], id: m.length ? (m[m.length - 1] as { id: Id }).id : null, chain: m.length };
}
