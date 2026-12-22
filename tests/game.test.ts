import { describe, expect, it } from 'vitest';
import * as C from '../src/config/content';
import { Game, loadSave, newSave } from '../src/sim/game';

const mk = (t = { now: 1_800_000_000_000 }, seed = 1) => {
  let a = seed;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  return { g: new Game(newSave(t.now), () => t.now, rnd), t };
};

describe('łączenie', () => {
  it('trzy identyczne dają jeden wyższy, dwa pola się zwalniają', () => {
    const { g } = mk(); const before = g.used();
    expect(g.move(16, 17)).toMatchObject({ k: 'merge', to: 17, third: 24, made: 'n2' });
    expect(g.used()).toBe(before - 2);
    expect(g.s.board[17]).toBe('n2');
  });
  it('dwa identyczne nie łączą się i nic nie ginie', () => {
    const { g } = mk(); g.s.board[24] = null; const b = [...g.s.board];
    expect(g.move(16, 17).k).toBe('need'); expect(g.s.board).toEqual(b);
  });
  it('różne obiekty zamieniają się miejscami, zarośnięte pole odmawia', () => {
    const { g } = mk();
    expect(g.move(16, 30).k).toBe('swap'); expect(g.s.board[30]).toBe('n1'); expect(g.s.board[16]).toBe('o1');
    expect(g.move(16, 0).k).toBe('no');
  });
  it('najwyższy poziom nie znika', () => {
    const { g } = mk(); g.s.board[16] = g.s.board[17] = g.s.board[24] = 'n8';
    expect(g.move(16, 17).k).toBe('max'); expect(g.same(16)).toHaveLength(2);
  });
  it('cofnięcie przywraca planszę i nagrody, ale wygasa', () => {
    const { g, t } = mk(); const j = JSON.stringify(g.s);
    g.move(16, 17); expect(g.undo()).toBe(true); expect(JSON.stringify(g.s)).toBe(j);
    g.move(16, 17); t.now += C.UNDO_MS + 1; expect(g.undo()).toBe(false);
  });
  it('cofnięcie nie zwraca wydanego złota', () => {
    const { g } = mk(); g.s.res.gold = 500; g.move(16, 18); g.openCorner(); expect(g.canUndo()).toBe(false);
  });
});

describe('generatory i pełna plansza', () => {
  it('pełna plansza odmawia bez zużycia ładunku', () => {
    const { g } = mk(); for (const c of g.free()) g.s.board[c] = 'n1';
    const n = g.s.gens.n.n; expect(g.tapGen('n')).toEqual({ ok: false, why: 'full' }); expect(g.s.gens.n.n).toBe(n);
  });
  it('odnawia się w czasie, a cofnięty zegar nie psuje', () => {
    const { g, t } = mk(); g.s.gens.n.n = 0; g.s.gens.n.t = t.now; t.now += 35_000; g.tick(); expect(g.s.gens.n.n).toBe(3);
    t.now -= 9e8; g.tick(); t.now += 10_000; g.tick(); expect(g.s.gens.n.n).toBe(4);
  });
});

describe('królestwo', () => {
  it('stawia tylko na odkrytym terenie i bez nakładania', () => {
    const { g } = mk(); g.s.tray = ['o3', 'o3'];
    expect(g.place(0, 325, 1160)).toBeNull(); expect(g.place(0, 620, 1600)).not.toBeNull(); expect(g.place(0, 622, 1602)).toBeNull();
  });
  it('środek każdego terenu leży w jego granicach', () => { const { g } = mk(); for (const r of C.REGIONS) expect(g.regionAt(...r.c)?.id).toBe(r.id); });
  it('dochód nie liczy się wstecz i ma limit', () => {
    const { g, t } = mk(); t.now += 3600_000; const a = g.income(); g.s.tray = ['o8']; g.place(0, 600, 1600);
    expect(g.income()).toBe(a); t.now += 100 * 3600_000; expect(g.income()).toBe(g.incomeH() * C.INCOME_CAP_H);
    g.collect(); expect(g.income()).toBe(0);
  });
});

describe('wersja 0.2', () => {
  it('teren daje premię, a ulepszenie nie działa wstecz', () => {
    const { g, t } = mk(); g.s.regions.push('las'); g.move(16, 17); expect(g.s.res.wood).toBe(3);
    t.now += 3600_000; const a = g.income(); g.s.res.gold = 1e6; g.buyUp('roads'); expect(g.income()).toBe(a); expect(g.incomeH()).toBe(7);
  });
  it('różdżka podnosi jeden obiekt i pobiera kryształy', () => {
    const { g } = mk(); expect(g.wand(16)).toBeNull(); g.s.res.crystal = 1; expect(g.wand(16)).toBe('n2'); expect(g.s.res.crystal).toBe(0); expect(g.canUndo()).toBe(false);
  });
  it('festyn dokłada drugi obiekt tylko na wolne pole', () => {
    const { g } = mk(); g.s.ups.fair = 5; g.rnd = () => 0; g.move(16, 17); expect(g.s.board.filter((x) => x === 'n2')).toHaveLength(2);
  });
  it('obiekt wraca z królestwa na planszę, dekoracja nie', () => {
    const { g } = mk(); g.s.tray = ['o3', 'd1']; const c = g.trayToBoard(0); expect(g.s.board[c]).toBe('o3'); expect(g.trayToBoard(0)).toBe(-1); expect(g.s.tray).toEqual(['d1']);
  });
  it('zapis z wersji 0.1 wczytuje się bez strat', () => {
    const { g, t } = mk(); g.move(16, 17); const old = JSON.parse(JSON.stringify(g.s)); delete old.ups; const s = loadSave(old, t.now)!; expect(s.ups).toEqual({}); expect(s.board).toEqual(g.s.board); new Game(s, () => t.now).incomeH();
  });
});

describe('zapis', () => {
  it('przechodzi w obie strony i odrzuca śmieci', () => {
    const { g, t } = mk(); g.move(16, 17); const s = loadSave(JSON.parse(JSON.stringify(g.s)), t.now)!; expect(s).toEqual(g.s);
    expect(loadSave(null, 1)).toBeNull(); expect(loadSave({ v: 99, board: [] }, 1)).toBeNull();
    const bad = JSON.parse(JSON.stringify(g.s)); bad.board[20] = 'zzz'; expect(loadSave(bad, t.now)!.board[20]).toBeNull();
  });
});

/** Bot gra jak przeciętny człowiek: jeden ruch na 1,6 s. */
function play(seed: number, minutes: number) {
  const { g, t } = mk(undefined, seed); const log: string[] = []; const T0 = t.now;
  const min = () => ((t.now - T0) / 60000).toFixed(1); let full = 0, stuck = 0, moves = 0, lastDisc = 0, gap = 0;
  g.on((e) => { if (e.t === 'level') log.push(`${min()} poziom ${e.n}`); if (e.t === 'discover') { gap = Math.max(gap, (t.now - T0) / 60000 - lastDisc); lastDisc = (t.now - T0) / 60000; } });
  while (t.now - T0 < minutes * 60000) {
    t.now += 1600; moves++; g.tick();
    if (g.free().length === 0) full++;
    for (const q of g.activeQuests()) g.claimQuest(q.id);
    for (const d of C.DAILY) g.claimDaily(d.id);
    const o = g.s.orders.find((x) => !g.orderCells(x).includes(-1)); if (o) { g.deliver(o.uid); continue; }
    const r = C.REGIONS.find((x) => g.canUnlock(x)); if (r) { g.unlock(r.id); log.push(`${min()} teren ${r.name}`); continue; }
    const tr = g.triples()[0];
    if (tr) { const c = g.s.board.flatMap((x, i) => (x === tr ? [i] : [])); g.move(c[0], c[1]); continue; }
    const saving = C.REGIONS.find((x) => !g.s.regions.includes(x.id) && x.lvl <= g.s.lvl);
    const up = C.CAT_ORDER.find((k) => { const c = g.genCost(k); return c && (!saving || c.gold! < saving.cost.gold!) && g.upGen(k); }); if (up) continue;
    const dk = C.DECOR.find((x) => !g.s.disc[x.id]); if (dk && g.s.res.gold > dk.price + (saving?.cost.gold ?? 0) && g.buyDecor(dk.id)) continue;
    if (!saving) { const c = C.CAT_ORDER.find((k) => g.genCost(k) && g.upGen(k)); if (c) continue; if ((g.cornerCost() ?? 1e9) < g.s.res.gold && g.openCorner()) continue;
      const d = C.DECOR.find((x) => !g.s.disc[x.id]); if (d && g.buyDecor(d.id)) continue; }
    const u = C.UPS.filter((x) => g.up(x.id) < x.max).sort((a, b) => C.upCost(a, g.up(a.id)).gold! - C.upCost(b, g.up(b.id)).gold!).find((x) => C.upCost(x, g.up(x.id)).gold! + (saving?.cost.gold ?? 0) * 0.5 < g.s.res.gold && (C.upCost(x, g.up(x.id)).crystal ?? 0) <= g.s.res.crystal); if (u && g.buyUp(u.id)) continue;
    if (g.free().length <= 3) { // porządki: najwyższy budynek do królestwa, najtańszy na sprzedaż
      const s = g.s.board.flatMap((x, i) => (x ? [{ i, l: C.lvlOf(x), n: g.same(i).length }] : []));
      const hi = s.filter((x) => x.l >= 3 && x.n === 0).sort((a, b) => a.l - b.l)[0];
      if (hi) { g.toTray(hi.i); for (const R of C.REGIONS) for (let k = 0; k < 20 && g.s.tray.length; k++) g.place(g.s.tray.length - 1, R.c[0] + (g.rnd() - 0.5) * R.r[0] * 2, R.c[1] + (g.rnd() - 0.5) * R.r[1] * 2); g.s.tray.length = 0; continue; }
      g.sell(s.filter((x) => x.n < 2).sort((a, b) => a.l - b.l)[0].i); continue;
    }
    const cs = C.CAT_ORDER.filter((c) => g.s.lvl >= C.CATS[c].unlock && g.s.gens[c].n > 0);
    if (!cs.length) { stuck++; g.collect(); continue; }
    g.tapGen(cs[Math.floor(g.rnd() * cs.length)]);
  }
  return { g, log, full, stuck, moves, gap };
}
describe('balans (bot)', () => {
  it('przerwy między odkryciami są krótkie w pierwszej godzinie', () => {
    const r = [11, 22, 33, 44, 55].map((s) => play(s, 60)); console.log('najdłuższe przerwy (min):', r.map((x) => x.gap.toFixed(1)).join(' '), '| odkryte:', r.map((x) => Object.keys(x.g.s.disc).length).join(' '), '| plansza pełna:', r.map((x) => (x.full / x.moves).toFixed(3)).join(' '));
    for (const x of r) { expect(x.gap).toBeLessThan(16); expect(x.full / x.moves).toBeLessThan(0.05); }
  });
  it('daje szybki start i nie zapycha planszy', () => {
    const r = play(7, 120);
    console.log(r.log.join('\n'), '\n', { full: r.full / r.moves, czeka: r.stuck / r.moves, odkryte: Object.keys(r.g.s.disc).length, ulepszenia: r.g.s.ups, zadania: r.g.s.questsDone.length, res: r.g.s.res, przerwa: r.gap, top: Object.keys(r.g.s.disc).filter((x) => x[0] !== 'd').sort().join(' ') });
    const a = play(3, 6);
    expect(a.g.s.lvl).toBeGreaterThanOrEqual(3); expect(r.gap).toBeLessThan(35); expect(a.g.s.regions).toContain('las');
    expect(r.full / r.moves).toBeLessThan(0.05); expect(r.stuck / r.moves).toBeLessThan(0.35);
  });
});
