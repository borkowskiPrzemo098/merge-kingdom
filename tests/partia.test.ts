import { describe, expect, it } from 'vitest';
import * as R from '../src/run/rules.ts'; import { play } from './bot.ts';
const blank = (b: Record<number, string>, cards: R.CardId[] = [], season = 0) => { const s = R.newRun(1); s.board.fill(null); for (const k in b) s.board[k] = b[k]; s.cards = cards; s.season = season; s.hand = ['n1', 'o1', 'g1']; return s; };
describe('partia', () => {
  it('łączy tylko stykające się, nie na ukos', () => {
    const s = blank({ 0: 'n1', 7: 'n1' }); R.place(s, 0, 14); expect(s.board[14]).toBe('n1'); const t = blank({ 0: 'n1', 1: 'n1' }); R.place(t, 0, 2); expect(t.board[2]).toBe('n2'); expect(t.board[0]).toBeNull(); expect(t.plon).toBe(8);
  });
  it('łańcuch: drugie połączenie liczy się potrójnie', () => {
    const s = blank({ 0: 'o1', 1: 'o1', 8: 'o2', 9: 'o2' }); s.hand[1] = 'o1'; const ev = R.place(s, 1, 2)!; expect(ev.filter((e) => e.t === 'merge')).toHaveLength(2); expect(s.board[2]).toBe('o3'); expect(s.plon).toBe(4 + 13 * 3);
  });
  it('sąsiedztwo podnosi żniwa', () => { expect(R.income(blank({ 0: 'o3', 1: 'n1' }), 0)).toBe(19.5); expect(R.income(blank({ 0: 'g3', 1: 'g2' }), 0)).toBe(19.5); expect(R.income(blank({ 0: 'o3', 1: 'a5' }), 0)).toBe(26); });
  it('jeden ruch na turę', () => { const s = blank({ 0: 'n1', 5: 'o1' }); expect(R.move(s, 0, 10)).toBeTruthy(); expect(R.move(s, 5, 11)).toBeNull(); });
  it('zamarznięte pole nie działa', () => { const s = blank({ 0: 'n1', 1: 'n1' }); s.frozen = [1]; R.place(s, 0, 2); expect(s.board[2]).toBe('n1'); expect(R.income(s, 1)).toBe(0); expect(R.canPlace(s, 1)).toBe(false); });
  it('pełna plansza bez wyburzeń kończy porę zamiast blokować grę', () => { const s = blank({}); for (let i = 0; i < 36; i++) if (i !== 20) s.board[i] = `${'noga'[(i + Math.floor(i / 6)) % 4]}${1 + (i % 3)}`; s.demo = 0; s.hand = ['a4', 'n4', 'o4']; R.place(s, 0, 20); expect(s.phase).toBe('harvest'); });
  it('podgląd zgadza się z wynikiem i niczego nie zmienia', () => { const s = blank({ 0: 'n1', 1: 'n1' }), j = JSON.stringify(s), p = R.preview(s, 0, 2)!; expect(JSON.stringify(s)).toBe(j); const h = R.harvest(s); R.place(s, 0, 2); expect(s.plon).toBe(p.now); expect(R.harvest(s) - h).toBe(p.later); });
  it('władcy: karta na start i słabość', () => {
    for (const r of R.RULER_IDS) expect(R.newRun(3, R.START_CARDS, { ruler: r }).cards).toEqual([R.RULERS[r].card]);
    const s = blank({ 0: 'n3', 1: 'o3', 20: 'a5', 21: 'g3' }), v = (r: R.Ruler, c: number) => { s.ruler = r; return R.income(s, c); }; expect(v('leon', 0)).toBe(0); expect(v('hania', 1)).toBe(9.75); expect(v('mira', 21)).toBe(19.5); expect(v('leon', 21)).toBe(26);
    const b = blank({ 0: 'n1', 1: 'n1' }); b.ruler = 'bruno'; R.place(b, 0, 2); expect(b.plon).toBe(4);
  });
  it('korony utrudniają', () => {
    const s = R.newRun(3, R.ALL_CARDS, { crown: 8 }); expect(s.demo).toBe(0); expect(R.goalOf(s)).toBe(24); s.phase = 'harvest'; s.plon = 999; R.settle(s); expect(s.offer).toHaveLength(2);
    s.season = 3; s.phase = 'harvest'; s.plon = 9999; R.settle(s); expect(s.offer).toHaveLength(0); expect(s.phase).toBe('draft'); R.choose(s, null); expect(s.season).toBe(4); s.season = 6; s.phase = 'draft'; s.trials = ['mroz', 'danina', 'final']; R.choose(s, null); expect(s.frozen).toHaveLength(3); expect(s.tax).toBeTruthy();
  });
  it('wymiana kart nie zwraca tych samych i nie zostawia pustego wyboru', () => {
    const s = R.newRun(3, R.ALL_CARDS, { rerolls: 2 }); s.phase = 'harvest'; s.plon = 999; R.settle(s); const a = [...s.offer], n = s.pool.length; expect(R.reroll(s)).toBe(true); expect(s.offer.some((c) => a.includes(c))).toBe(false); expect(s.pool).toHaveLength(n); s.pool = [...s.offer]; expect(R.reroll(s)).toBe(false);
  });
  it('losowa gra przegrywa, przemyślana daleko zachodzi, każda partia się kończy', () => {
    const los = Array.from({ length: 40 }, (_, i) => play(i + 1, 'los')); expect(los.every((r) => !r.won)).toBe(true);
    const mix = Array.from({ length: 5 }, (_, i) => play(i + 50, 'g')); expect(mix.reduce((a, r) => a + r.season, 0) / 5).toBeGreaterThan(5);
  }, 40000);
});
