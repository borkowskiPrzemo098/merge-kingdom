import * as R from '../src/run/rules.ts';
export type Style = 'los' | 'byle' | 'n' | 'o' | 'g' | 'a' | 'mix';
const PRI: Record<string, string[]> = {
  n: ['las2', 'zywica', 'echo', 'nasiona', 'leśnik', 'dzien'], o: ['rynek', 'zielen', 'sasiedzi', 'skraj', 'ciesla', 'leśnik'], g: ['rzedy', 'zyzna', 'plodo', 'dozynki', 'rolnik'], a: ['korona', 'mury', 'blask', 'kamieniarz', 'strony'],
};
const GEN = ['dzien', 'kamien', 'echo', 'rodzina', 'luz', 'lepsze', 'wybor', 'strony', 'mroz'];
/** Ocena planszy: przyszłe połączenia i wolne miejsce. */
function pot(s: R.Run, w: number) {
  let p = 0, free = 0;
  for (let c = 0; c < R.CELLS; c++) { const b = s.board[c]; if (!b) { free++; const m = new Map<string, number>(); for (const n of R.NEAR[c]) if (s.board[n]) m.set(s.board[n]!, (m.get(s.board[n]!) ?? 0) + 1); for (const [i, k] of m) if (k >= 2) p += R.V[R.lvl(i) + 1] * 0.35; continue; } for (const n of R.NEAR[c]) if (n > c && s.board[n] === b) p += R.V[R.lvl(b)] * 0.9; }
  return p + (free < 12 ? -0.35 * w * (12 - free) ** 2 : 0);
}
export function play(seed: number, style: Style, pool = R.ALL_CARDS, o: R.Setup = {}) {
  const s = R.newRun(seed, pool, o), log: number[] = []; let r = seed * 7 + 1; const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); let demos = 0, full = 0;
  while (s.phase !== 'lost' && s.phase !== 'won') {
    if (s.phase === 'harvest') { R.settle(s); log.push(s.plon / R.goalOf(s)); continue; }
    if (s.phase === 'draft') {
      const o = s.offer; let c = o[Math.floor(rnd() * o.length)];
      if (style !== 'los' && style !== 'byle') { const sc = (x: string) => { const own = style === 'mix' ? R.KINDS.map((k) => s.cards.filter((y) => R.CARDS[y].k === k).length) : null, k = style === 'mix' ? R.KINDS[own!.indexOf(Math.max(...own!))] : style; const i = PRI[k].indexOf(x), j = GEN.indexOf(x); return i >= 0 ? 20 - i : j >= 0 ? 12 - j : 0; }; c = [...o].sort((a, b) => sc(b) - sc(a))[0]; }
      R.choose(s, c ?? null); continue;
    }
    const e = R.empties(s); if (e.length < 4) full++;
    if (style === 'los') { if (!e.length) { R.demolish(s, s.board.findIndex((b, i) => b && !s.frozen.includes(i))); continue; } const h = s.hand.flatMap((x, i) => (x ? [i] : [])); R.place(s, h[Math.floor(rnd() * h.length)], e[Math.floor(rnd() * e.length)]); continue; }
    if (e.length < 3 && s.demo) { const c = s.board.map((b, i) => [b && !s.frozen.includes(i) ? R.income(s, i) + R.NEAR[i].filter((n) => s.board[n] === b).length * R.V[R.lvl(b)] : 1e9, i]).sort((a, b) => a[0] - b[0])[0][1]; if (R.demolish(s, c)) { demos++; continue; } }
    if (!s.moved && e.length) {
      const w = Math.max(1, R.goalOf(s) / 60), val = (t: R.Run) => t.plon + R.harvest(t) * 1.1 + pot(t, w); const v0 = val(s) + R.goalOf(s) * 0.01; let mv = v0, ma = -1, mb = 0;
      s.board.forEach((b, a) => { if (b) for (const c of e) { const t = R.clone(s); if (!R.move(t, a, c)) continue; const v = val(t); if (v > mv) { mv = v; ma = a; mb = c; } } });
      if (ma >= 0) { R.move(s, ma, mb); continue; }
    }
    let best = -1e9, bh = 0, bc = 0; const w = Math.max(1, R.goalOf(s) / 60);
    s.hand.forEach((id, h) => { if (id) for (const c of e) { const t = R.clone(s); R.place(t, h, c); const v = t.plon - s.plon + R.harvest(t) * 1.1 + pot(t, w) + rnd() * 0.01; if (v > best) { best = v; bh = h; bc = c; } } });
    R.place(s, bh, bc);
  }
  return { won: s.phase === 'won', season: s.season, log, stats: s.stats, cards: s.cards, demos, full };
}
