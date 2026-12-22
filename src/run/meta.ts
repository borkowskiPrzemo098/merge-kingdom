// Postęp między partiami: cegły, odbudowa, władcy, korony i odblokowane karty.
import * as R from './rules';
export interface Meta { v: 2; runs: number; wins: number; best: number; total: number; pool: R.CardId[]; tut: number; vol: { music: number; sfx: number }; bricks: number; built: number; rulers: R.Ruler[]; crowns: Partial<Record<R.Ruler, number>>; last: R.Ruler; crown: number; demo: number; rerolls: number; bonus: number; done: boolean }
export const fresh = (): Meta => ({ v: 2, runs: 0, wins: 0, best: 0, total: 0, pool: [...R.START_CARDS], tut: 0, vol: { music: 0.4, sfx: 0.8 }, bricks: 0, built: 0, rulers: ['bruno'], crowns: {}, last: 'bruno', crown: 0, demo: 0, rerolls: 0, bonus: 0, done: false });
/** Zapis z pierwszej próbnej partii: karty zostają, a za rozegrane partie są cegły. */
export function loadMeta(o: Partial<Omit<Meta, 'v'>> & { v?: number }): Meta { const m = { ...fresh(), ...o, v: 2 as const }; if (!o.v) m.bricks = (o.runs ?? 0) * 12 + (o.wins ?? 0) * 20; m.pool = m.pool.filter((c) => c in R.CARDS); return m; }
/** Najwyższa dostępna korona władcy: o jedną wyższa niż wygrana. */
export const maxCrown = (m: Meta, r: R.Ruler) => Math.min(R.CROWNS.length, (m.crowns[r] ?? -1) + 1);
export const topCrown = (m: Meta) => Math.max(-1, ...Object.values(m.crowns));
/** Cegły: 2 za każdą udaną porę roku, 20 za wygraną, a korony i odbudowa dokładają procent. */
export function wages(m: Meta, s: R.Run) { const won = s.phase === 'won', n = won ? s.season + 1 : s.season; return Math.round((Math.max(1, n * 2) + (won ? 20 : 0)) * (1 + 0.15 * (s.crown ?? 0) + 0.1 * m.bonus)); }
