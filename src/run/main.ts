// Ekran partii: plansza, ręka, żniwa, wybór kart. Zasady są w rules.ts.
import '../run/run.css';
import * as R from './rules';
import { ITEMS } from '../config/content';
import { face, KingdomMap, nextPlace, PLACES, type Gift } from './kingdom';
import { fresh, loadMeta, maxCrown, topCrown, wages, type Meta } from './meta';
import { pause, setVolume, sfx, unlock } from '../audio';

const Q = new URLSearchParams(location.search), SHOW = Q.has('wszystko');
/** Adres z ?wszystko ma osobny zapis z odblokowanymi władcami i kartami, do sprawdzania gry. */
const KEY = SHOW ? 'merge-kingdom.partia.pokaz' : 'merge-kingdom.partia', art = (i: string) => `./art/${i}.webp`, TEST = Q.has('test');


let meta: Meta = fresh(), s: R.Run | null = null;
try { const o = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (o) { meta = loadMeta(o.meta ?? {}); if (o.run?.v === 1) s = o.run; } } catch { /* uszkodzony zapis: zaczynamy od nowa */ }
if (SHOW && !meta.runs) { meta.rulers = [...R.RULER_IDS]; meta.pool = [...R.ALL_CARDS]; meta.tut = 3; for (const r of R.RULER_IDS) meta.crowns[r] ??= 7; }
let wiped = false, pending = '';
const save = () => { if (wiped) return; try { localStorage.setItem(KEY, JSON.stringify({ meta, run: s })); } catch { /* brak miejsca */ } };
setVolume(meta.vol);

const SEASON = ['Wiosna', 'Lato', 'Jesień', 'Zima'], fmt = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const svg = (p: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I: Record<string, string> = {
  s0: svg('<path d="M12 21v-9M12 13C12 8 8 5 3 5c0 5 4 8 9 8ZM12 11c0-4 3-7 9-7 0 5-4 7-9 7Z"/>'), s1: svg('<circle cx="12" cy="12" r="4.6"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
  s2: svg('<path d="M5 20c2-3 4-5 7-8M19 4c-9 0-14 4-13 13 9 1 13-4 13-13Z"/>'), s3: svg('<path d="M12 2v20M3.3 7l17.4 10M20.700 7 3.300 17M9 3.500l3 2.500 3-2.500M9 20.500l3-2.500 3 2.500"/>'),
  hammer: svg('<path d="m13 9-9.500 9.500a1.800 1.800 0 0 0 2.500 2.500L15.500 11.500M10 5.500 13.500 2l8 8-3.500 3.500Z"/>'), x: svg('<path d="M6 6l12 12M18 6 6 18"/>'), help: svg('<path d="M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 18v.1"/>'), fire: svg('<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2.500 1.200-4 2.500-5.500 0 2 1 3 2 3C11.500 8.500 10 5 12 2Z"/>'),
};
I.brick = '<svg class="brick" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5 9 6l12 3.500v6L15 19 3 15.500Z" fill="#d4623a" stroke="#7c2c12"/><path d="m3 9.500 12 3.500 6-3.500M15 13v6" stroke="#7c2c12"/></svg>';
const app = document.getElementById('app')!;
app.innerHTML = `<header><div class="when"></div><div class="goal"><div class="nums"><b class="plon"></b><span class="cel"></span></div><div class="meter"><i class="later"></i><i class="now"></i><span></span></div></div><button class="ib" data-a="help" aria-label="Zasady i ustawienia">${I.help}</button></header>
<ol class="track" aria-label="Pory roku"></ol><div class="trial" hidden></div>
<div class="wrap"><div class="board"></div></div><div class="cards" aria-label="Twoje karty"></div>
<div class="info" aria-live="polite"></div>
<footer><div class="hand"></div><div class="side"><div class="next" aria-label="Następna tura"></div><button class="demo" data-a="demo"></button></div></footer><div class="home" hidden><div class="scroll"></div><div class="purse"></div><button class="ib" data-a="help" aria-label="Zasady i ustawienia">${I.help}</button><div class="dock"></div></div><div class="fx"></div><div class="veil" hidden></div>`;
const $ = <T extends HTMLElement = HTMLElement>(q: string) => app.querySelector<T>(q)!;
const board = $('.board'), fx = $('.fx'), veil = $('.veil'), home = $('.home'), map = new KingdomMap($('.scroll')); let atHome = false;
board.innerHTML = Array.from({ length: R.CELLS }, (_, i) => `<button class="cell${(i + Math.floor(i / R.N)) % 2 ? ' odd' : ''}" data-c="${i}"></button>`).join('');
const cells = [...board.children] as HTMLButtonElement[];
/** Co jest wybrane: obiekt z ręki albo obiekt z planszy. */
let sel: { h: number } | { b: number } | null = null, busy = false, shownPlon = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = (ms: number) => new Promise((r) => setTimeout(r, calm ? Math.min(ms, 60) : ms));
const name = (id: R.Id) => (id === 'x0' ? 'Kamień przemian' : ITEMS[id].name), pic = (id: R.Id) => art(id === 'x0' ? 'i-crystal' : id);
const pl = (n: number, a: string, b: string, c: string) => `${n} ${n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c}`;

// ---------- rysowanie ----------
function drawCell(i: number) {
  const c = cells[i], id = s!.board[i], d = s!.dragon?.cell === i ? s!.dragon.left : 0;
  c.innerHTML = (id ? `<img src="${pic(id)}" alt="">` : '') + (d ? `<span class="fire">${I.fire}<b>${d}</b></span>` : '');
  c.classList.toggle('ice', s!.frozen.includes(i)); c.classList.toggle('has', !!id);
  c.setAttribute('aria-label', `Rząd ${Math.floor(i / R.N) + 1}, pole ${(i % R.N) + 1}: ${id ? `${name(id)}, poziom ${R.lvl(id)}` : 'puste'}${s!.frozen.includes(i) ? ', zamarznięte' : ''}`);
}
function draw(full = true) {
  const r = s; if (!r) return;
  if (full) for (let i = 0; i < R.CELLS; i++) drawCell(i);
  const q = r.season % 4, t = R.trial(r); app.dataset.season = String(q);
  $('.when').innerHTML = `${[I.s0, I.s1, I.s2, I.s3][q]}<div><b>${SEASON[q]}</b><small>Tura ${Math.min(r.turn + 1, R.turns(r))} z ${R.turns(r)}</small></div>`;
  goal(r.plon, R.harvest(r));
  const from = r.season < R.SEASONS ? 0 : r.season - R.SEASONS + 1;
  $('.track').innerHTML = Array.from({ length: R.SEASONS }, (_, k) => { const n = k + from; return `<li class="${n < r.season ? 'done' : n === r.season ? 'on' : ''}${R.winter(n) ? ' win' : ''}">${R.winter(n) ? I.s3 : ''}</li>`; }).join('');
  const nextW = r.season + ((3 - q) || 0), soon = R.trial(r, nextW), te = $('.trial'); te.hidden = false;
  te.className = `trial${t ? ' live' : ''}`; const w = t ?? soon!;
  te.innerHTML = `<b>${t ? R.TRIALS[w].name : `Zimą: ${R.TRIALS[w].name}`}</b><span>${t === 'danina' ? `Połowa żniw przepada: ${R.KIND_INFO[r.tax!].name.toLowerCase()}` : R.TRIALS[w].text}</span>`;
  $('.cards').innerHTML = (r.ruler ? `<button class="me" data-a="me" aria-label="${R.RULERS[r.ruler].name}: słabość i korony"><img src="${face(r.ruler)}" alt="">${r.crown ? `<b>${r.crown}</b>` : ''}</button>` : '') + (r.cards.length ? r.cards.map((c) => `<button data-a="card" data-v="${c}" class="k-${R.CARDS[c].k ?? 'x'}" aria-label="${R.CARDS[c].name}"><img src="${art(R.CARDS[c].img)}" alt=""></button>`).join('') : '<span>Po każdej udanej porze roku wybierzesz kartę zmieniającą zasady</span>');
  $('.hand').innerHTML = r.hand.map((id, h) => `<button data-h="${h}" class="${id ? `k-${id[0]}` : 'used'}" ${id ? '' : 'disabled'} aria-label="${id ? `${name(id)}, poziom ${R.lvl(id)}` : 'Postawione'}">${id ? `<img src="${pic(id)}" alt=""><b>${name(id)}</b>` : ''}</button>`).join('');
  $('.next').innerHTML = (r.crown ?? 0) >= 6 ? '<small>Potem: nie wiadomo</small>' : r.phase === 'play' && r.turn < R.turns(r) - 1 ? `<small>Potem</small>${r.next.map((id) => `<img src="${pic(id)}" alt="${name(id)}">`).join('')}` : '<small>Ostatnia tura</small>';
  const d = $<HTMLButtonElement>('.demo'); d.innerHTML = `${I.hammer}<b>${r.demo}</b>`; d.disabled = !(sel && 'b' in sel) || !r.demo; d.setAttribute('aria-label', `Wyburz wybrany obiekt, zostało: ${r.demo}`);
  marks();
}
function goal(now: number, later: number) {
  const t = R.goalOf(s!), ok = now + later >= t; shownPlon = now;
  $('.plon').textContent = fmt(now); $('.cel').innerHTML = later ? `+ <b>${fmt(later)}</b> ze żniw` : 'plonu'; $('.meter span').textContent = `cel ${fmt(t)}`;
  $('.now').style.transform = `scaleX(${Math.min(1, now / t)})`; $('.later').style.transform = `scaleX(${Math.min(1, (now + later) / t)})`; $('.goal').classList.toggle('ok', ok);
}
/** Podświetla wybór i pola, na których powstanie połączenie. */
function marks() {
  const r = s!; app.querySelectorAll('.hand button').forEach((b, h) => b.classList.toggle('sel', !!sel && 'h' in sel && sel.h === h));
  cells.forEach((c, i) => {
    c.classList.toggle('sel', !!sel && 'b' in sel && sel.b === i); c.classList.remove('grp', 'aim'); let hit = false;
    if (sel && r.phase === 'play' && R.canPlace(r, i)) { const p = 'h' in sel ? R.preview(r, sel.h, i) : r.moved ? null : R.preview(r, -1, i, sel.b); hit = !!p?.id; }
    c.classList.toggle('hit', hit);
  });
  info();
}
const signed = (n: number) => (n < 0 ? `−${fmt(-n)}` : `+${fmt(n)}`);
function info(cell = -1) {
  const r = s!, e = $('.info'); let h = '';
  if (cell >= 0 && sel) {
    const p = 'h' in sel ? R.preview(r, sel.h, cell) : R.preview(r, -1, cell, sel.b);
    cells.forEach((c, i) => { c.classList.toggle('aim', i === cell && !!p); c.classList.toggle('grp', !!p?.cells.includes(i) && i !== cell); });
    if (p) h = p.id ? `<img src="${art(p.id)}" alt=""><div><b>Powstanie: ${name(p.id)}${p.chain > 1 ? `, łańcuch ${p.chain}` : ''}</b><span>${signed(p.now)} od razu, żniwa ${signed(p.later)}</span></div>` : `<div><b>Żniwa ${signed(p.later)}</b><span>${sel && 'b' in sel ? 'Przesunięcie obiektu' : 'Bez połączenia'}</span></div>`;
  }
  if (!h && sel && 'b' in sel && r.board[sel.b]) { const id = r.board[sel.b]!; h = `<img src="${art(id)}" alt=""><div><b>${name(id)}: żniwa ${fmt(R.income(r, sel.b))}</b><span>${r.moved ? 'W tej turze już coś przesunięto' : 'Dotknij wolnego pola, żeby przesunąć'}</span></div>`; }
  if (!h && meta.tut < 3 && r.phase === 'play') h = `<div><b>${['Połóż trzy takie same obok siebie', 'Raz na turę przesuniesz obiekt z planszy', 'Na koniec pory wszystko daje żniwa'][meta.tut]}</b><span>${['Połączą się w coś lepszego', 'Dotknij go, a potem wolnego pola', 'Połączenia i żniwa razem muszą dać cel'][meta.tut]}</span></div>`;
  if (!h && sel && 'h' in sel && r.hand[sel.h]) { const id = r.hand[sel.h]!; h = id === 'x0' ? '<div><b>Kamień przemian</b><span>Zamieni się w najlepszego sąsiada</span></div>' : `<div><b>${R.KIND_INFO[R.kind(id)].name}</b><span>${R.KIND_INFO[R.kind(id)].rule}</span></div>`; }
  e.innerHTML = h;
}
const firstHand = () => { const h = s!.hand.findIndex(Boolean); sel = h >= 0 ? { h } : null; };

// ---------- efekty ----------
const mid = (el: Element) => { const a = el.getBoundingClientRect(), b = app.getBoundingClientRect(); return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, w: a.width }; };
function float(el: Element, text: string, cls = '') {
  const p = mid(el), d = document.createElement('div'); d.className = `float ${cls}`; d.textContent = text; d.style.left = `${p.x}px`; d.style.top = `${p.y}px`; fx.append(d);
  d.animate([{ transform: 'translate(-50%,-30%) scale(.5)', opacity: 0 }, { transform: 'translate(-50%,-80%) scale(1.12)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-105%) scale(1)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-150%)', opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => d.remove();
}
function burst(el: Element, n: number, cls = '') {
  if (calm) return; const p = mid(el);
  for (let i = 0; i < n; i++) { const d = document.createElement('i'), a = (i / n) * 6.28 + Math.random(), r = p.w * (0.5 + Math.random() * 0.8); d.className = `spark ${cls}`; d.style.left = `${p.x}px`; d.style.top = `${p.y}px`; fx.append(d); d.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), calc(-50% + ${Math.sin(a) * r}px)) scale(0)` }], { duration: 380 + Math.random() * 260, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => d.remove(); }
}
const pop = (i: number, from = 0.4) => cells[i].querySelector('img')?.animate([{ transform: `scale(${from})` }, { transform: 'scale(1.18)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
const put = (i: number, id: R.Id | null) => { cells[i].innerHTML = id ? `<img src="${pic(id)}" alt="">` : ''; cells[i].classList.toggle('has', !!id); };
function fly(a: number, b: number, id: R.Id) {
  const p = mid(cells[a]), q = mid(cells[b]), m = document.createElement('img'); m.src = pic(id); m.className = 'fly'; m.style.cssText = `left:${p.x}px;top:${p.y}px;width:${p.w * 1.1}px`; fx.append(m);
  return m.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${q.x - p.x}px), calc(-50% + ${q.y - p.y}px)) scale(.7)` }], { duration: calm ? 1 : 170, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }).finished.then(() => m.remove());
}
async function run(ev: R.Ev[], before: (R.Id | null)[]) {
  busy = true; cells.forEach((c) => c.classList.remove('hit', 'grp', 'aim', 'sel')); const b = [...before]; let sum = shownPlon;
  for (const e of ev) {
    if (e.t === 'place') { b[e.cell] = e.id; put(e.cell, e.id); pop(e.cell); sfx('drop'); }
    else if (e.t === 'move') { b[e.from] = null; put(e.from, null); await fly(e.from, e.to, e.id); b[e.to] = e.id; put(e.to, e.id); pop(e.to, 0.8); sfx('drop'); if (meta.tut === 1) meta.tut = 2; }
    else if (e.t === 'merge') {
      await wait(e.chain > 1 ? 170 : 90); const old = b[e.to]!; for (const x of e.from) if (x !== e.to) { b[x] = null; put(x, null); }
      await Promise.all(e.from.filter((x) => x !== e.to).map((x) => fly(x, e.to, old))); b[e.to] = e.id; put(e.to, e.id); pop(e.to); const L = R.lvl(e.id);
      burst(cells[e.to], 8 + L * 2 + e.chain * 4); float(cells[e.to], `+${fmt(e.gain)}`, e.chain > 1 ? 'big' : ''); sfx('merge', L + e.chain); if (L >= 5) sfx('discover');
      if (e.chain > 1) { const d = document.createElement('div'); d.className = 'chain'; d.textContent = `Łańcuch ${e.chain}`; $('.wrap').append(d); setTimeout(() => d.remove(), 900); board.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${e.chain}px,${-e.chain}px)` }, { transform: `translate(${-e.chain}px,${e.chain}px)` }, { transform: 'none' }], { duration: 180 }); }
      sum += e.gain; goal(sum, R.harvest(s!)); if (meta.tut === 0) meta.tut = 1;
    } else if (e.t === 'seed') { b[e.cell] = 'n1'; put(e.cell, 'n1'); pop(e.cell); }
    else if (e.t === 'burn') { await wait(150); burst(cells[e.cell], 16, 'hot'); put(e.cell, e.id); b[e.cell] = e.id; cells[e.cell].animate([{ filter: 'brightness(2.4) sepia(1)' }, { filter: 'none' }], 500); float(cells[e.cell], 'Smok!', 'bad'); sfx('build'); await wait(350); }
    else if (e.t === 'demo') { burst(cells[e.cell], 10, 'dust'); put(e.cell, null); b[e.cell] = null; sfx('build'); if (e.gain) float(cells[e.cell], `+${fmt(e.gain)}`); }
    else if (e.t === 'kilof') float($('.demo'), '+1');
    else if (e.t === 'deal') sfx('pick');
  }
  busy = false; firstHand(); draw(); save();
  if (s!.phase === 'harvest') await reap();
}
/** Żniwa: pola oddają plon po kolei, a licznik rośnie w oczach. */
async function reap() {
  busy = true; sel = null; await wait(350); const r = s!, start = r.plon, list = r.board.map((_, i) => [i, R.income(r, i)] as const).filter((x) => x[1] > 0).sort((a, b) => a[1] - b[1]), mul = R.harvestMul(r), t = R.goalOf(r); let sum = start, k = 0;
  $('.info').innerHTML = '<div><b>Żniwa</b><span>Każdy obiekt oddaje swój plon</span></div>'; const step = Math.max(28, Math.min(85, 1500 / Math.max(1, list.length)));
  for (const [i, v] of list) { sum += v; float(cells[i], `+${fmt(v) === '0' ? 1 : fmt(v)}`); pop(i, 0.86); goal(sum, 0); if (k++ % 2 === 0) sfx('coin'); await wait(step); }
  const h = R.settle(r); if (mul > 1.001) { await wait(250); float($('.board'), `Żniwa × ${mul.toFixed(2).replace('.', ',')}`, 'huge'); sfx('order'); } goal(start + h, 0); save(); await wait(650);
  if (r.phase === 'lost') { sfx('no'); } else { sfx('level'); float($('.board'), start + h >= t * 2 ? 'Wielkie żniwa!' : 'Cel osiągnięty!', 'huge'); burst($('.goal'), 24); if (meta.tut === 2) meta.tut = 3; }
  await wait(700); busy = false; after();
}
function after() { if (!s) return goHome(); if (s.phase === 'draft') draftV(); else if (s.phase === 'lost' || s.phase === 'won') endV(); else if (s.phase === 'harvest') void reap(); }

// ---------- okna ----------
const open = (h: string, cls = '') => { veil.className = `veil ${cls}`; veil.innerHTML = h; veil.hidden = false; veil.querySelector<HTMLElement>('.main')?.focus({ preventScroll: true }); };
const close = () => { veil.hidden = true; veil.innerHTML = ''; };
const cardH = (c: R.CardId, i: number) => { const d = R.CARDS[c]; return `<button class="card k-${d.k ?? 'x'}${d.rare ? ' rare' : ''}" style="--i:${i}" data-a="pick" data-v="${c}"><span class="pic"><img src="${art(d.img)}" alt=""></span><span class="tx"><small>${d.k ? R.KIND_INFO[d.k].name : 'Całe królestwo'}${d.rare ? ', rzadka' : ''}</small><b>${d.name}</b><span>${d.text}</span></span></button>`; };
function draftV() {
  const r = s!, n = r.season + 1, t = R.trial(r, n);
  open(`<div class="sheet draft"><h2>${r.offer.length ? 'Wybierz kartę' : 'Zima za Tobą'}</h2><p>${r.offer.length ? 'Zadziała do końca partii. ' : ''}${SEASON[n % 4]}: cel <b>${fmt(R.goalOf(r, n))}</b>${t ? `, próba: <b>${R.TRIALS[t].name}</b>` : ''}</p>${r.offer.length ? r.offer.map(cardH).join('') : '<p class="note">Twoja korona nie pozwala wybrać karty po zimie.</p>'}${R.canReroll(r) ? `<button class="btn plain" data-a="reroll">Wymień karty (zostało: ${r.rerolls})</button>` : ''}<button class="btn plain" data-a="skip">Bez karty: +2 wyburzenia</button><button class="link" data-a="peek">Pokaż planszę</button></div>`);
}
function endV() {
  const r = s! as R.Run & { paid?: number; rec?: boolean; up?: boolean }, won = r.phase === 'won', done = won ? r.season + 1 : r.season, u = r.ruler ?? 'bruno';
  if (r.paid === undefined) {
    r.rec = meta.runs > 0 && done > meta.best; r.paid = wages(meta, r); meta.bricks += r.paid; meta.runs++; meta.best = Math.max(meta.best, done); meta.total = Math.max(meta.total, r.stats.total);
    if (won) { meta.wins++; if ((r.crown ?? 0) > (meta.crowns[u] ?? -1)) { meta.crowns[u] = r.crown ?? 0; r.up = (r.crown ?? 0) < R.CROWNS.length; if (r.up) meta.crown = maxCrown(meta, u); } }
    save();
  }
  const lack = R.goalOf(r) - r.plon, p = nextPlace(meta), can = !!p && canBuild(); sfx(won ? 'reveal' : 'click');
  open(`<div class="sheet end"><img class="hero" src="${art(won ? 'a7' : r.stats.top)}" alt=""><h2>${won ? 'Dwanaście pór roku za Tobą' : `Koniec: ${SEASON[r.season % 4].toLowerCase()}, rok ${Math.floor(r.season / 4) + 1}`}</h2><p>${won ? (r.up ? `${R.RULERS[u].name} zdobywa koronę ${(r.crown ?? 0) + 1}: ${R.CROWNS[r.crown ?? 0].toLowerCase()}.` : `${R.RULERS[u].name} wygrywa partię.`) : `Zabrakło ${fmt(lack)} z ${fmt(R.goalOf(r))} plonu.`}${r.rec ? ' To Twój nowy rekord!' : ''}</p>
  <dl><div><dt>Pory roku</dt><dd>${done}</dd></div><div><dt>Cały plon</dt><dd>${fmt(r.stats.total)}</dd></div><div><dt>Łańcuch</dt><dd>${r.stats.chain}</dd></div></dl>
  ${r.paid ? `<div class="earn"><b>+${r.paid}</b>${I.brick}<div>${p ? placeBar(p.name, p.cost) : '<span>Królestwo odbudowane</span>'}</div></div>` : ''}
  <button class="btn main" data-a="${can ? 'home' : 'new'}">${can ? `Odbuduj: ${p!.name}` : 'Jeszcze raz'}</button><button class="btn plain" data-a="${can ? 'new' : 'home'}">${can ? 'Jeszcze raz' : 'Do królestwa'}</button>${won ? '<button class="link" data-a="on">Graj dalej tą partią</button>' : ''}</div>`, won ? 'won' : '');
}
const placeBar = (n: string, cost: number) => `<span>${n}: ${fmt(Math.min(meta.bricks, cost))} z ${fmt(cost)}</span><div class="meter"><i class="now" style="transform:scaleX(${Math.min(1, meta.bricks / cost)})"></i></div>`;
const canBuild = () => { const p = nextPlace(meta); return !!p && meta.bricks >= p.cost && topCrown(meta) >= (p.crown ?? -1); };

// ---------- królestwo ----------
const giftText = (g: Gift) => (g in R.RULERS ? `Nowy władca: ${R.RULERS[g as R.Ruler].name}` : ({ card: meta.pool.length < R.ALL_CARDS.length ? 'Nowa karta w talii' : '+10% cegieł z każdej partii', demo: '+1 wyburzenie na start partii', reroll: 'Raz w partii wymienisz karty na inne', bricks: '+10% cegieł z każdej partii', end: 'Ostatnie miejsce w królestwie' } as Record<string, string>)[g]);
const live = () => !!s && s.phase !== 'lost' && s.phase !== 'won';
function dock() {
  const p = nextPlace(meta), need = p?.crown !== undefined && topCrown(meta) < p.crown; $('.purse').innerHTML = `${I.brick}<b>${fmt(meta.bricks)}</b>`;
  $('.dock').innerHTML = `${p ? `<div class="job"><img src="${art(p.img)}" alt=""><div><b>${p.name}</b><em>${need ? `Najpierw wygraj partię z koroną ${p.crown}` : giftText(p.gift)}</em>${placeBar('Cegły', p.cost)}</div>${canBuild() ? '<button class="btn" data-a="build">Odbuduj</button>' : ''}</div>` : `<div class="job"><img src="${art('i-star')}" alt=""><div><b>Królestwo odbudowane</b><em>Wygrane stopnie trudności: ${R.RULER_IDS.reduce((n, r) => n + (meta.crowns[r] ?? -1) + 1, 0)} z ${R.RULER_IDS.length * (R.CROWNS.length + 1)}</em></div></div>`}
  ${live() ? `<button class="btn" data-a="resume">Wróć do partii: ${SEASON[s!.season % 4].toLowerCase()}, rok ${Math.floor(s!.season / 4) + 1}</button>` : `<button class="btn${canBuild() ? ' plain' : ''}" data-a="rulers">Nowa partia</button>`}`;
}
function goHome() { atHome = true; home.hidden = false; close(); dock(); map.draw(meta.built); map.focus(meta.built); }
function leaveHome() { atHome = false; home.hidden = true; map.stop(); }
function build() {
  const p = nextPlace(meta); if (!p || busy || !canBuild()) return; const i = meta.built; meta.bricks -= p.cost; meta.built++; let g = p.gift, card: R.CardId | null = null;
  if (g === 'card') { card = R.LATE_CARDS.find((c) => !meta.pool.includes(c)) ?? null; if (card) meta.pool.push(card); else g = 'bricks'; }
  if (g === 'demo') meta.demo++; if (g === 'reroll') meta.rerolls++; if (g === 'bricks') meta.bonus++; if (g in R.RULERS) { meta.rulers.push(g as R.Ruler); meta.last = g as R.Ruler; meta.crown = 0; } if (g === 'end') meta.done = true;
  save(); busy = true; map.focus(i); map.draw(meta.built, i); dock(); sfx('build'); const el = $('.pl.fresh'); setTimeout(() => { burst(el, 26); sfx('reveal'); }, 260);
  setTimeout(() => { busy = false; giftV(p.name, g, card); }, 1500);
}
function giftV(place: string, g: Gift, card: R.CardId | null) {
  const u = g in R.RULERS ? R.RULERS[g as R.Ruler] : null;
  if (g === 'end') return open(`<div class="intro"><img src="${art('a8')}" alt=""><h1>Królestwo wróciło</h1><p>Ostatnia chmura zniknęła, a w zamku znów palą się światła. To Twoje dzieło: ${pl(meta.runs, 'partia', 'partie', 'partii')}, ${pl(meta.wins, 'wygrana', 'wygrane', 'wygranych')}.</p><p>Zostały jeszcze korony do zdobycia.</p><button class="btn main" data-a="home">Zobacz królestwo</button></div>`, 'full');
  open(`<div class="sheet end gift">${u ? `<img class="hero" src="${face(g as R.Ruler)}" alt="">` : `<img class="hero" src="${art(card ? R.CARDS[card].img : g === 'demo' ? 'i-stone' : g === 'reroll' ? 'i-book' : 'i-chest')}" alt="">`}<h2>${u ? `${u.name}, ${u.role}` : card ? R.CARDS[card].name : giftText(g)}</h2><p>${u ? `Zaczyna z kartą „${R.CARDS[u.card].name}”: ${R.CARDS[u.card].text.toLowerCase()}. Słabość: ${u.weak.toLowerCase()}.` : card ? `${R.CARDS[card].text}. Ta karta trafia do Twojej talii.` : `${place} już stoi. Działa od następnej partii.`}</p><button class="btn main" data-a="home">Dalej</button></div>`, 'won');
}
/** Wybór władcy i korony przed partią. */
function rulersV(anim = true) {
  const u = R.RULERS[meta.last], max = maxCrown(meta, meta.last), c = (meta.crown = Math.min(meta.crown, max));
  open(`<div class="sheet rul${anim ? '' : ' still'}"><button class="ib close" data-a="home" aria-label="Zamknij">${I.x}</button><h2>Kto rządzi?</h2><div class="faces">${R.RULER_IDS.map((r) => { const ok = meta.rulers.includes(r); return `<button class="k-${R.RULERS[r].k}${r === meta.last ? ' sel' : ''}" ${ok ? `data-a="ruler" data-v="${r}"` : 'disabled'} aria-pressed="${r === meta.last}"><img src="${face(r)}" alt=""><b>${ok ? R.RULERS[r].name : '?'}</b><small>${ok ? (meta.crowns[r] === undefined ? 'bez wygranej' : meta.crowns[r] ? `korona ${meta.crowns[r]}` : 'wygrana') : PLACES.find((p) => p.gift === r)!.name}</small></button>`; }).join('')}</div>
  <div class="row"><img src="${art(R.CARDS[u.card].img)}" alt=""><div><b>${R.CARDS[u.card].name}</b><span>${R.CARDS[u.card].text}</span></div></div><div class="row weak">${I.x}<div><b>Słabość</b><span>${u.weak}</span></div></div>
  <div class="crown"><button class="ib" data-a="crown" data-v="-1" ${c ? '' : 'disabled'} aria-label="Niższa korona">−</button><div><b>${c ? `Korona ${c}` : 'Bez korony'}</b><span>${c ? `+${c * 15}% cegieł` : max ? 'Wyższa korona daje więcej cegieł' : 'Wygraj, żeby zdobyć pierwszą koronę'}</span></div><button class="ib" data-a="crown" data-v="1" ${c < max ? '' : 'disabled'} aria-label="Wyższa korona">+</button></div>
  ${c ? `<ul class="hard">${R.CROWNS.slice(0, c).map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}<button class="btn main" data-a="new">Zacznij partię</button></div>`);
}
// ---------- kopia zapisu ----------
async function exportSave() {
  const d = new Date(), f = new File([JSON.stringify({ game: 'merge-kingdom-1', meta, run: s })], `merge-kingdom-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function importSave() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    let m: Meta | null = null; try { const o = JSON.parse(await i.files![0].text()); if (o.game === 'merge-kingdom-1' && Array.isArray(o.meta?.pool) && Number.isInteger(o.meta.built)) { m = loadMeta(o.meta); pending = JSON.stringify({ meta: m, run: o.run?.v === 1 && o.run.board?.length === R.CELLS ? o.run : null }); } } catch { /* zły plik */ }
    const row = (x: Meta) => `odbudowane miejsca: ${x.built}, partie: ${x.runs}`;
    open(m ? `<div class="sheet"><h2>Wczytać tę kopię?</h2><p>Kopia: ${row(m)}. Zastąpi obecną grę: ${row(meta)}.</p><button class="btn main" data-a="import2">Wczytaj kopię</button><button class="btn plain" data-a="close">Zostaw obecną grę</button></div>` : '<div class="sheet"><h2>To nie jest kopia tej gry</h2><p>Wybierz plik zapisany przyciskiem „Zapisz kopię”.</p><button class="btn main" data-a="close">Dobrze</button></div>');
  };
  i.click();
}
function intro() {
  open(`<div class="intro"><img src="${art('a7')}" alt=""><h1>Merge Kingdom</h1><p>Królestwo zniknęło pod chmurami. Przetrwaj dwanaście pór roku, zbieraj cegły i odbuduj je miejsce po miejscu.</p><button class="btn main" data-a="new">Zacznij pierwszą partię</button></div>`, 'full');
}
function help() {
  open(`<div class="sheet"><button class="ib close" data-a="close" aria-label="Zamknij">${I.x}</button><h2>Zasady</h2><ul><li>W turze stawiasz trzy obiekty i możesz przesunąć jeden z planszy.</li><li>Trzy takie same obok siebie łączą się. Na ukos się nie liczy.</li><li>Jeśli nowy obiekt od razu trafi na kolejną trójkę, powstaje łańcuch: plon razy 3, potem razy 6.</li><li>Na koniec pory każdy obiekt daje żniwa. Połączenia i żniwa razem muszą dać cel.</li><li>Młotek wyburza wybrany obiekt.</li><li>Za każdą udaną porę roku dostajesz 2 cegły, za wygraną 20 więcej.</li></ul>
  ${R.KINDS.map((k) => `<div class="row"><img src="${art(`${k}${k === 'a' ? 5 : 4}`)}" alt=""><div><b>${R.KIND_INFO[k].name}</b><span>${R.KIND_INFO[k].rule}</span></div></div>`).join('')}
  <label>Muzyka<input type="range" min="0" max="1" step=".05" value="${meta.vol.music}" data-vol="music"></label><label>Efekty<input type="range" min="0" max="1" step=".05" value="${meta.vol.sfx}" data-vol="sfx"></label><p class="note">Postęp zapisuje się na tym urządzeniu. Kopia ochroni go i przeniesie na inny telefon.</p><button class="btn plain" data-a="export">Zapisz kopię</button><button class="btn plain" data-a="import">Wczytaj kopię</button>${live() && !atHome ? '<button class="btn plain" data-a="home">Do królestwa, partia poczeka</button>' : ''}${live() ? '<button class="link" data-a="new2">Porzuć partię bez cegieł</button>' : ''}</div>`);
}
function start() { s = R.newRun((Math.random() * 2 ** 31) | 0, meta.pool, { ruler: meta.last, crown: meta.crown, demo: meta.demo, rerolls: meta.rerolls }); close(); leaveHome(); firstHand(); draw(); save(); cells.forEach((_, i) => pop(i, 0)); sfx('build'); }
function begin(c: R.CardId | null) {
  R.choose(s!, c); close(); sfx(c ? 'order' : 'click'); firstHand(); draw(); save(); const t = R.trial(s!), q = s!.season % 4;
  float($('.board'), t ? R.TRIALS[t].name : SEASON[q], 'huge'); if (t) sfx('build'); if (s!.frozen.length) s!.frozen.forEach((i) => burst(cells[i], 6, 'cold')); if (c) $('.cards button:last-child')?.animate([{ transform: 'scale(2)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1)' }); if (s!.phase === 'harvest') void reap();
}

// ---------- sterowanie ----------
function act(c: number) {
  if (!s || busy || s.phase !== 'play') return; const before = [...s.board];
  if (s.board[c]) { if (s.frozen.includes(c)) { sfx('no'); cells[c].animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], 140); return; } sel && 'b' in sel && sel.b === c ? firstHand() : (sel = { b: c }); sfx('pick'); draw(false); return; }
  if (!sel) return; const ev = 'h' in sel ? R.place(s, sel.h, c) : R.move(s, sel.b, c); if (!ev) { sfx('no'); return; } void run(ev, before);
}
let drag: { id: number; x: number; y: number; img: HTMLImageElement | null; src: string; cell: number; touch: boolean; from: number } | null = null, skip = false;
const over = (x: number, y: number) => { const b = board.getBoundingClientRect(), i = Math.floor(((x - b.left) / b.width) * R.N), j = Math.floor(((y - b.top) / b.height) * R.N); return i >= 0 && j >= 0 && i < R.N && j < R.N ? j * R.N + i : -1; };
app.addEventListener('pointerdown', (e) => {
  unlock(); if (!s || busy || s.phase !== 'play' || !veil.hidden || drag || atHome) return; const h = (e.target as Element).closest<HTMLElement>('.hand [data-h]'), c = (e.target as Element).closest<HTMLElement>('.cell.has:not(.ice)');
  if (h && !(h as HTMLButtonElement).disabled) { sel = { h: +h.dataset.h! }; sfx('pick'); draw(false); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, img: null, src: pic(s.hand[+h.dataset.h!]!), cell: -1, touch: e.pointerType !== 'mouse', from: -1 }; }
  else if (c && !s.moved) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, img: null, src: pic(s.board[+c.dataset.c!]!), cell: -1, touch: e.pointerType !== 'mouse', from: +c.dataset.c! };
});
addEventListener('pointermove', (e) => {
  if (!drag) { if (e.pointerType === 'mouse' && s && !busy && sel && s.phase === 'play' && veil.hidden && !atHome) { const c = (e.target as Element).closest?.<HTMLElement>('.cell'), i = c ? +c.dataset.c! : -1; if (i !== hover) { hover = i; if (i >= 0 && R.canPlace(s, i) && !('b' in sel && s.moved)) info(i); else { cells.forEach((q) => q.classList.remove('grp', 'aim')); info(); } } } return; }
  if (e.pointerId !== drag.id) return;
  if (!drag.img) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return; if (drag.from >= 0) { sel = { b: drag.from }; draw(false); cells[drag.from].classList.add('lift'); } drag.img = document.createElement('img'); drag.img.className = 'ghost'; drag.img.src = drag.src; drag.img.style.width = `${board.clientWidth / R.N * 1.25}px`; app.append(drag.img); }
  const a = app.getBoundingClientRect(), y = e.clientY - (drag.touch ? 54 : 0); drag.img.style.transform = `translate(${e.clientX - a.left}px, ${y - a.top}px) translate(-50%,-55%)`; const c = over(e.clientX, y); if (c !== drag.cell) { drag.cell = c; if (c >= 0 && R.canPlace(s!, c)) info(c); else { cells.forEach((q) => q.classList.remove('grp', 'aim')); info(); } }
});
let hover = -1;
const drop = (e: PointerEvent) => { const d = drag; if (!d || e.pointerId !== d.id) return; drag = null; cells.forEach((c) => c.classList.remove('lift')); if (!d.img) return; d.img.remove(); skip = true; setTimeout(() => (skip = false)); if (e.type === 'pointerup' && d.cell >= 0 && R.canPlace(s!, d.cell)) act(d.cell); else { if (d.from >= 0) firstHand(); draw(false); } };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
app.addEventListener('click', (e) => {
  if (skip) return; const t = (e.target as Element).closest<HTMLElement>('[data-a],[data-c],[data-h]'); if (!t) return;
  if (t.dataset.c) return act(+t.dataset.c); if (t.dataset.h) { if (!busy && s?.phase === 'play') { sel = { h: +t.dataset.h }; draw(false); } return; }
  const v = t.dataset.v as R.CardId;
  switch (t.dataset.a) {
    case 'export': void exportSave(); break; case 'import': importSave(); break; case 'import2': if (pending) { localStorage.setItem(KEY, pending); wiped = true; location.reload(); } break;
    case 'help': if (!busy && (atHome || !s || s.phase === 'play')) { sfx('click'); help(); } break;
    case 'close': sfx('click'); close(); break;
    case 'resume': close(); leaveHome(); firstHand(); draw(); after2(); break;
    case 'new': start(); break; case 'new2': s = null; save(); close(); goHome(); break;
    case 'home': sfx('click'); close(); goHome(); break; case 'rulers': sfx('click'); rulersV(); break;
    case 'ruler': meta.last = t.dataset.v as R.Ruler; meta.crown = Math.min(meta.crown, maxCrown(meta, meta.last)); sfx('pick'); rulersV(false); break;
    case 'crown': meta.crown = Math.max(0, Math.min(maxCrown(meta, meta.last), meta.crown + +t.dataset.v!)); sfx('click'); rulersV(false); break;
    case 'build': build(); break; case 'plot': map.focus(meta.built, true); break;
    case 'reroll': if (R.reroll(s!)) { sfx('pick'); save(); draftV(); } break;
    case 'me': { const u = s && s.ruler; if (u) { sfx('click'); const c = s!.crown ?? 0; $('.info').innerHTML = `<img src="${face(u)}" alt=""><div><b>${R.RULERS[u].name}${c ? `, korona ${c}` : ''}</b><span>${R.RULERS[u].weak}</span></div>`; } break; }
    case 'on': R.goOn(s!); (s as { paid?: number }).paid = 0; draftV(); save(); break;
    case 'pick': begin(v); break; case 'skip': begin(null); break;
    case 'peek': veil.hidden = true; $('.info').innerHTML = '<button class="btn" data-a="back">Wróć do wyboru karty</button>'; break; case 'back': veil.hidden = false; break;
    case 'card': { const d = R.CARDS[v]; sfx('click'); $('.info').innerHTML = `<img src="${art(d.img)}" alt=""><div><b>${d.name}</b><span>${d.text}</span></div>`; break; }
    case 'demo': if (s && !busy && sel && 'b' in sel) { const before = [...s.board], ev = R.demolish(s, sel.b); if (ev) void run(ev, before); } break;
  }
});
const after2 = () => { if (s?.phase !== 'play') after(); };
app.addEventListener('input', (e) => { const i = e.target as HTMLInputElement, k = i.dataset.vol as 'music' | 'sfx'; if (k) { meta.vol = { ...meta.vol, [k]: +i.value }; setVolume(meta.vol); save(); } });
addEventListener('keydown', (e) => { if (!s || busy || atHome || !veil.hidden) { if (e.key === 'Escape' && veil.querySelector('.close')) close(); return; } const n = +e.key - 1; if (n >= 0 && s.hand[n]) { sel = { h: n }; draw(false); } else if (e.key === 'Escape') { firstHand(); draw(false); } else if (e.key.startsWith('Arrow')) { const i = cells.indexOf(document.activeElement as HTMLButtonElement), d = ({ ArrowUp: -R.N, ArrowDown: R.N, ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key]; cells[Math.max(0, Math.min(R.CELLS - 1, i < 0 ? 14 : i + d))].focus(); e.preventDefault(); } });
document.addEventListener('visibilitychange', () => { pause(document.hidden); if (document.hidden) save(); });
if (TEST) Object.assign(window, { __run: { get s() { return s; }, set s(v) { s = v; firstHand(); draw(); }, get busy() { return busy; }, R, act, draw, after, meta, goHome, rulersV, map } });
if (s) { firstHand(); draw(); } else { s = R.newRun(7); draw(); s = null; }
if (s && !live() && (s as { paid?: number }).paid === undefined) after(); else if (meta.runs || s) goHome(); else intro(); for (const k of R.KINDS) for (let l = 1; l <= 6; l++) new Image().src = art(`${k}${l}`);

void navigator.storage?.persist?.().catch(() => false); // prosimy, żeby przeglądarka nie usuwała zapisu
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js');
