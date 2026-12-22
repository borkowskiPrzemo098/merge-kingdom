declare const process: { argv: string[] };
import { play, type Style } from './bot.ts'; import * as R from '../src/run/rules.ts';
const n = +(process.argv[2] ?? 60); const seas: number[][] = Array.from({ length: 12 }, () => []);
for (const st of (process.argv[3] ?? 'los,byle,n,o,g,a,mix').split(',') as Style[]) {
  const r = Array.from({ length: n }, (_, i) => play(i + 1, st, R.ALL_CARDS, { ruler: (process.argv[4] || undefined) as R.Ruler | undefined, crown: +(process.argv[5] ?? 0) })); if (st === 'mix') r.forEach((x) => x.log.forEach((v, i) => seas[i].push(v)));
  const d = Array(12).fill(0); r.filter((x) => !x.won).forEach((x) => d[x.season]++);
  const cc: Record<string, [number, number]> = {}; r.forEach((x) => x.cards.forEach((c) => { const q = (cc[c] ??= [0, 0]); q[0]++; if (x.won) q[1]++; })); if (process.argv[6]) console.log(Object.entries(cc).filter((x) => x[1][0] > 3).map(([c, q]) => `${c} ${Math.round((q[1] / q[0]) * 100)}%/${q[0]}`).sort((a, b) => parseInt(b.split(' ')[1]) - parseInt(a.split(' ')[1])).join(', '));
  console.log((st + ' ' + (process.argv[4] ?? '') + ' k' + (process.argv[5] ?? 0)).padEnd(12), 'wygrane', Math.round((r.filter((x) => x.won).length / n) * 100) + '%', 'śr. pora', (r.reduce((a, x) => a + x.season + 1, 0) / n).toFixed(1), 'przegrane w porze', d.join(' '), 'łańcuch', Math.max(...r.map((x) => x.stats.chain)), 'top', r.map((x) => R.lvl(x.stats.top)).sort((a, b) => a - b)[n >> 1], 'ciasno', (r.reduce((a, x) => a + x.full, 0) / n).toFixed(1));
}
if (seas[0].length) console.log('mediana plon/cel (mix):', seas.map((a) => a.sort((x, y) => x - y)[a.length >> 1]?.toFixed(2)).join(' '));
