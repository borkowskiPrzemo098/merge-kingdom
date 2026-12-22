import * as C from '../config/content';
import type { Cat, Cost, ItemId, Res } from '../config/content';
import { loadSave, type Ev, type Game } from '../sim/game';
import type { BoardScene } from '../scenes/board';
import type { Edit, KingdomScene } from '../scenes/kingdom';
import { setVolume, sfx } from '../audio';

const art = (id: string) => `./art/${id}.webp`;
/** Krótki zapis do górnego paska: 12k, 1,2M. */
const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')}M` : n >= 1e4 ? `${Math.floor(n / 1e3)}k` : String(Math.floor(n)));
const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} mln` : n >= 1e4 ? `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace('.', ',')} tys.` : String(Math.floor(n)));
const RES: Record<Res, string> = { gold: 'złota', wood: 'drewna', stone: 'kamienia', crystal: 'kryształów' };
const svg = (d: string) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { undo: svg('M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3'), x: svg('M5 5l14 14M19 5L5 19'), up: svg('M12 19V5M5 12l7-7 7 7'), ok: svg('M5 13l5 5L20 7'), flip: svg('M12 3v18M8 7L3 17h5zM16 7l5 10h-5z'), box: svg('M4 8h16v12H4zM3 4h18v4H3zM10 12h4'), swap: svg('M4 8h14l-3-3M20 16H6l3 3') };
const el = <T extends HTMLElement>(h: string) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild as T; };

type Tab = 'board' | 'kingdom' | 'quests' | 'book';

export class UI {
  root = document.getElementById('ui')!; tab: Tab = 'board'; private page: 'board' | 'kingdom' = 'board'; private sheet: HTMLElement | null = null; private veil: HTMLElement | null = null; private veilRender: (() => void) | null = null;
  private queue: (() => void)[] = []; private sel = -1; private edit: { e: Edit; ok: boolean } | null = null; private last: Partial<Record<Res, number>> = {}; private html = new Map<HTMLElement, string>();
  board!: BoardScene; kingdom!: KingdomScene; onTab: (t: 'board' | 'kingdom') => void = () => {}; onWipe: () => void = () => {};
  private $ = (s: string) => this.root.querySelector<HTMLElement>(s)!;

  constructor(private g: Game) {
    this.root.innerHTML = `
      <div class="hud"><div class="lvl" title="Poziom królestwa"><img src="${art('i-star')}" alt=""><b class="num"></b><div class="xp"><i></i></div></div><div class="res"></div><button class="icon-btn" data-a="settings" aria-label="Ustawienia"><img src="${art('i-gear')}" alt=""></button></div>
      <main class="page" data-p="board"><div class="orders"></div><div class="slot" data-slot="board"></div><div class="info"></div><div class="gens"></div></main>
      <main class="page" data-p="kingdom" hidden><div class="slot" data-slot="map"></div><div class="k-top"></div><div class="k-bot"></div></main>
      <nav class="nav">${([['board', 'gen-n', 'Plansza'], ['kingdom', 'i-kingdom', 'Królestwo'], ['quests', 'i-quest', 'Zadania'], ['book', 'i-book', 'Kolekcja']] as const).map(([t, i, n]) => `<button data-a="tab" data-v="${t}"><img src="${art(i)}" alt="">${n}</button>`).join('')}</nav>
      <div class="toasts" aria-live="polite"></div>`;
    this.root.addEventListener('click', (e) => this.click(e));
    // Generator reaguje na dotknięcie, nie na puszczenie: seria szybkich stuknięć nie gubi żadnego.
    this.root.addEventListener('pointerdown', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.gen'); if (b && e.button === 0) this.tapGen(b.dataset.v as Cat); });
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (this.veil) this.close(); else if (this.sheet) this.go(this.page); else this.kingdom?.stopEdit(); } });
    g.on((e) => this.ev(e));
    this.render(); setInterval(() => this.tick(), 500);
  }
  /** Podmienia HTML tylko, gdy się zmienił: nie zrywa kliknięć i nie mruga obrazkami. */
  private put(sel: string, h: string) { const n = this.$(sel); if (this.html.get(n) !== h) { n.innerHTML = h; this.html.set(n, h); } }
  slot(n: string) { const s = this.root.querySelector(`[data-slot="${n}"]`)!, r = s.getBoundingClientRect(), o = document.getElementById('app')!.getBoundingClientRect(); return r.width ? new DOMRect(r.left - o.left, r.top - o.top, r.width, r.height) : null; }
  busy() { return !!this.veil || !!this.sheet; }

  private ev(e: Ev) {
    if (e.t === 'change') this.render();
    if (e.t === 'gain' && e.cell !== undefined) this.board?.gain(e.res, e.n, e.cell);
    if (e.t === 'lucky') { this.toast(`Festyn: drugi obiekt gratis, ${C.ITEMS[e.id].name}`, e.id); setTimeout(() => this.board.magic(e.cell), 200); }
    if (e.t === 'discover') { const d = C.ITEMS[e.id], l = C.lvlOf(e.id), big = C.catOf(e.id) !== 'd' && l >= 5; if (big) this.big(e.id, d.name, d.desc, 'Wspaniale', 'discover'); else if (l > 1 || C.catOf(e.id) === 'd') { this.toast(`Nowe odkrycie: ${d.name}`, e.id); if (l >= 3) sfx('discover'); } }
    if (e.t === 'level') { if (e.unlock) this.big(`gen-${e.unlock}`, C.CATS[e.unlock].gen, `Poziom ${e.n}. Nowy łańcuch: ${C.CATS[e.unlock].name.toLowerCase()}. ${C.CATS[e.unlock].genDesc}.`, 'Do dzieła', 'level'); else { this.toast(`Królestwo osiągnęło poziom ${e.n}`, 'i-star'); sfx('level'); } }
  }
  toast(t: string, img?: string) {
    const b = this.$('.toasts'), sl = this.page === 'board' && !this.sheet ? this.slot('board') : null; b.style.top = sl ? `${sl.top - 4}px` : ''; const n = el(`<div class="toast">${img ? `<img src="${art(img)}" alt="">` : ''}<span></span></div>`); n.querySelector('span')!.textContent = t;
    while (b.children.length > 1) b.firstElementChild!.remove(); b.append(n); setTimeout(() => { n.classList.add('out'); setTimeout(() => n.remove(), 260); }, 2300);
  }
  private big(img: string, h: string, p: string, btn: string, s: 'discover' | 'level') {
    const show = () => { sfx(s); this.pop(() => `<div class="big"><img src="${art(img)}" alt=""><h2>${h}</h2><p>${p}</p><button class="btn" data-a="close">${btn}</button></div>`, true); };
    if (this.veil) this.queue.push(show); else setTimeout(() => (this.veil ? this.queue.push(show) : show()), 420);
  }
  private pop(html: () => string, mid = false) {
    this.veil?.remove(); const v = el(`<div class="veil${mid ? ' mid' : ''}" role="dialog" aria-modal="true"></div>`); const r = () => { v.innerHTML = mid ? html() : `<div class="pop">${html()}</div>`; };
    r(); this.veilRender = mid ? null : () => { const top = v.firstElementChild!.scrollTop, h = html(), p = v.firstElementChild!; if (p.innerHTML !== h) p.innerHTML = h; p.scrollTop = top; };
    v.addEventListener('click', (e) => { if (e.target === v) this.close(); }); this.veil = v; this.root.append(v); v.querySelector<HTMLElement>('.btn:not(:disabled), .x')?.focus({ preventScroll: true });
  }
  close() { this.veil?.remove(); this.veil = null; this.veilRender = null; this.queue.shift()?.(); }

  // ---------- rysowanie ----------
  private tick() { this.g.tick(); this.renderLive(); }
  render() {
    const s = this.g.s;
    this.$('.lvl b').textContent = String(s.lvl); this.$('.lvl .xp i').style.transform = `scaleX(${s.xp / C.xpFor(s.lvl)})`;
    const show = (['gold', 'wood', 'stone', 'crystal'] as Res[]).filter((r) => r === 'gold' || r === 'wood' || s.res[r] > 0 || (r === 'stone' && s.lvl >= 3));
    this.root.querySelector('.res')!.classList.toggle('four', show.length > 3);
    this.put('.res', show.map((r) => `<div class="pill num" data-r="${r}" title="${RES[r]}"><img src="${art(`i-${r}`)}" alt="${RES[r]}"><span></span></div>`).join(''));
    for (const r of show) { const n = this.$(`.pill[data-r=${r}]`), v = (show.length > 3 ? short : fmt)(s.res[r]); if (n.lastElementChild!.textContent !== v) n.lastElementChild!.textContent = v; if ((this.last[r] ?? s.res[r]) < s.res[r]) { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); } this.last[r] = s.res[r]; }
    this.put('.orders', s.orders.map((o) => { const c = this.g.orderCells(o), ok = !c.includes(-1); return `<button class="order${ok ? ' ready' : ''}" data-a="order" data-v="${o.uid}" aria-label="Zamówienie: ${o.want.map((w) => C.ITEMS[w].name).join(', ')}"><div class="want">${o.want.map((w, i) => `<span class="${c[i] >= 0 ? 'ok' : ''}"><img src="${art(w)}" alt=""></span>`).join('')}</div><div class="pay num">${ok ? 'Oddaj' : ''}<img src="${art('i-gold')}" alt="">${this.g.orderGold(o)}</div></button>`; }).join(''));
    this.renderInfo(); this.renderGens(); this.renderKingdom(); this.renderLive();
    this.root.querySelectorAll<HTMLElement>('.nav button').forEach((b) => { b.classList.toggle('on', b.dataset.v === this.tab); const n = b.dataset.v === 'quests' ? this.g.readyCount() : b.dataset.v === 'book' ? Object.keys(s.disc).filter((k) => !s.seen[k]).length : b.dataset.v === 'kingdom' ? s.tray.length + C.REGIONS.filter((r) => this.g.canUnlock(r)).length : 0; let d = b.querySelector('.dot'); if (n && !d) b.append((d = el('<span class="dot"></span>'))); if (d) { if (n) d.textContent = String(n); else d.remove(); } });
    if (this.sheet) { const b = this.sheet.querySelector<HTMLElement>('.scroll')!, h = this.tab === 'quests' ? this.quests() : this.book(); if (this.html.get(b) !== h) { b.innerHTML = h; this.html.set(b, h); } }
    this.veilRender?.();
  }
  private renderInfo() {
    const s = this.g.s, id = this.sel >= 0 ? s.board[this.sel] : null;
    if (id) {
      const d = C.ITEMS[id], n = C.nextOf(id), have = this.g.same(this.sel).length + 1;
      this.put('.info', `<button class="more" data-a="detail" aria-label="Szczegóły: ${d.name}"><img src="${art(id)}" alt="">${n && s.res.crystal > 0 ? `<img class="gem" src="${art('i-crystal')}" alt="">` : ''}</button><div class="t"><b>${d.name}</b><small>${n ? `Masz ${Math.min(3, have)} z 3 do połączenia` : 'Najwyższy poziom'}</small></div>
        ${this.g.canPlaceItem(id) ? `<button class="act" data-a="toTray"><img src="${art('i-kingdom')}" alt="">Postaw</button>` : ''}<button class="act" data-a="toBag" ${s.bag.length >= s.bagSize ? 'disabled' : ''}><img src="${art('i-bag')}" alt="">Schowaj</button><button class="act num" data-a="sell"><img src="${art('i-gold')}" alt="">+${C.SELL[C.lvlOf(id)]}</button>`);
      return;
    }
    if (s.tut === 0) { this.put('.info', `<img src="${art('n2')}" alt=""><div class="t"><b>Przeciągnij sadzonkę na drugą</b><small>Trzy takie same obiekty tworzą nowy</small></div>`); return; }
    if (s.tut === 1) { this.put('.info', `<img src="${art('gen-n')}" alt=""><div class="t"><b>Stuknij w Szklarnię</b><small>Stamtąd biorą się nowe obiekty</small></div>`); return; }
    if (!this.g.free().length) { this.put('.info', `<img src="${art('i-bag')}" alt=""><div class="t"><b>Plansza jest pełna</b><small>Połącz trójkę, oddaj zamówienie albo sprzedaj coś zbędnego</small></div>`); return; }
    const tip = this.tip(); if (tip) { this.put('.info', tip); return; }
    const q = this.g.activeQuests().slice().sort((a, b) => this.g.questProg(b) / b.goal - this.g.questProg(a) / a.goal)[0];
    if (!q) { this.put('.info', `<img src="${art('i-star')}" alt=""><div class="t"><b>Wszystkie zadania wykonane</b><small>Królestwo jest Twoje</small></div>`); return; }
    const p = this.g.questProg(q), done = p >= q.goal;
    this.put('.info', `<img src="${art(this.qImg(q))}" alt=""><div class="t"><b>${q.text}</b>${done ? '<small>Zadanie wykonane</small>' : `<div class="prog"><i style="transform:scaleX(${p / q.goal})"></i></div>`}</div>${done ? `<button class="btn small num" data-a="quest" data-v="${q.id}"><img src="${art('i-gold')}" alt="">Odbierz</button>` : `<b class="num">${p}/${q.goal}</b>`}`);
  }
  /** Wprowadzenie w odpowiednim momencie: każda podpowiedź znika, gdy gracz raz zrobi daną rzecz. */
  private tip() {
    const g = this.g, s = g.s, box = (img: string, h: string, p: string, b = '') => `<img src="${art(img)}" alt=""><div class="t"><b>${h}</b><small>${p}</small></div>${b}`;
    if (!s.stats.orders && s.orders.some((o) => !g.orderCells(o).includes(-1))) return box('i-chest', 'Oddaj zamówienie', 'Dotknij złotej karty nad planszą');
    if (!s.stats.placed && s.tray.length) return box('i-kingdom', 'Budynek czeka', 'Ustaw go w królestwie', '<button class="btn small" data-a="goto" data-v="kingdom">Idź</button>');
    const b = s.stats.placed ? undefined : s.board.find((i) => i && C.catOf(i) !== 'd' && C.lvlOf(i) >= C.MIN_PLACE_LVL);
    if (b) return box(b, `${C.ITEMS[b].name}: czas na królestwo`, 'Dotknij go i wybierz „Postaw”');
    if (s.regions.length === 1 && C.REGIONS.some((r) => g.canUnlock(r))) return box('i-kingdom', 'Możesz odkryć nowy teren', 'Daje stałą premię', '<button class="btn small" data-a="goto" data-v="kingdom">Idź</button>');
    return null;
  }
  private qImg(q: C.QuestDef) { return q.kind === 'make' ? q.arg! : q.kind === 'merge' ? 'n2' : q.kind === 'place' || q.kind === 'region' ? 'i-kingdom' : q.kind === 'order' ? 'i-chest' : q.kind === 'gen' ? 'gen-o' : q.kind === 'decor' ? 'd1' : q.kind === 'discover' ? 'i-book' : 'i-star'; }
  private renderGens() {
    const s = this.g.s;
    this.put('.gens', C.CAT_ORDER.map((c) => { const lock = s.lvl < C.CATS[c].unlock, cost = this.g.genCost(c); return `<div class="gen-w"><button class="gen${lock ? ' locked' : ''}" data-v="${c}" aria-label="${C.CATS[c].gen}"><img src="${art(`gen-${c}`)}" alt="">${lock ? '' : '<span class="n num"></span>'}</button><button class="up${!lock && cost && this.g.can(cost) ? ' can' : ''}" data-a="gen" data-v="${c}">${lock ? `Poziom ${C.CATS[c].unlock}` : cost ? `Poz. ${s.gens[c].lvl} ${I.up}` : 'Maks.'}</button></div>`; }).join('') + `<div class="side"><button data-a="bag" aria-label="Plecak"><img src="${art('i-bag')}" alt="">${s.bag.length ? `<span class="n">${s.bag.length}</span>` : ''}</button><button data-a="undo" aria-label="Cofnij ruch">${I.undo}</button></div>`);
  }
  private renderLive() {
    const s = this.g.s;
    for (const c of C.CAT_ORDER) { const b = this.$(`.gen[data-v=${c}]`), n = b.querySelector('.n'); if (!n) continue; const t = String(s.gens[c].n); if (n.textContent !== t) n.textContent = t; b.classList.toggle('empty', s.gens[c].n === 0); b.classList.toggle('pulse', s.tut === 1 && c === 'n'); }
    this.root.querySelectorAll('.order').forEach((o) => o.classList.toggle('pulse', !s.stats.orders && o.classList.contains('ready')));
    this.root.querySelector('[data-a=toTray]')?.classList.toggle('hot', !s.stats.placed);
    (this.$('[data-a=undo]') as HTMLButtonElement).disabled = !this.g.canUndo();
    const inc = this.g.income(), rate = this.g.incomeH(); this.put('.k-top', `<button class="chip num${inc > 0 ? ' can' : ''}" data-a="collect"><img src="${art('i-chest')}" alt=""><span>${inc > 0 ? `Odbierz ${fmt(inc)}` : 'Skarbiec pusty'}<small>${fmt(rate)} złota na godzinę</small></span></button><div class="k-side"><button class="chip" data-a="shop"><img src="${art('d1')}" alt="">Dekoracje</button><button class="chip${C.UPS.some((u) => this.g.up(u.id) < u.max && this.g.can(C.upCost(u, this.g.up(u.id)))) ? ' can' : ''}" data-a="ups"><img src="${art('i-star')}" alt="">Ulepszenia</button></div>`);
  }
  private renderKingdom() {
    const s = this.g.s, was = this.$('.k-bot').firstElementChild?.scrollLeft ?? 0;
    if (this.edit) { const { e, ok } = this.edit, d = C.ITEMS[e.id], old = e.uid >= 0; this.put('.k-bot', `<div class="edit"><div class="t"><b>${d.name}</b><small>${ok ? (old ? 'Przeciągnij, żeby przestawić' : 'Przeciągnij w wybrane miejsce') : 'Tu się nie zmieści'}</small></div>${old ? `<button class="act" data-a="flip">${I.flip}Odwróć</button><button class="act" data-a="unplace">${I.box}Schowaj</button>` : `<button class="act" data-a="cancel">${I.x}Anuluj</button>${C.catOf(e.id) === 'd' ? '' : `<button class="act" data-a="toBoard"><img src="${art('gen-n')}" alt="">Plansza</button>`}`}<button class="btn" data-a="confirm" ${ok ? '' : 'disabled'}>${old ? 'Gotowe' : 'Postaw'}</button></div>`); }
    else this.put('.k-bot', `<div class="tray">${s.tray.length ? s.tray.map((id, i) => `<button class="it" data-a="tray" data-v="${i}"><img src="${art(id)}" alt=""><span>${C.ITEMS[id].name}</span></button>`).join('') : `<p>${s.placed.length < 2 ? 'Zaznacz na planszy obiekt od 3. poziomu i wybierz „Postaw”. Trafi tutaj.' : `Liczba mieszkańców: ${this.g.people()}. Dotknij budynku, żeby go przestawić.`}</p>`}</div>`);
    const t = this.$('.k-bot').firstElementChild; if (t) t.scrollLeft = was;
  }
  private costH(c: Cost) { return `<div class="cost num">${(Object.keys(c) as Res[]).map((r) => `<span class="${this.g.s.res[r] < c[r]! ? 'short' : ''}"><img src="${art(`i-${r}`)}" alt="${RES[r]}">${fmt(this.g.s.res[r])} / ${fmt(c[r]!)}</span>`).join('')}</div>`; }
  private head(img: string, h: string, p: string) { return `<div class="head"><img src="${art(img)}" alt=""><div><h2>${h}</h2><p>${p}</p></div><button class="x" data-a="close" aria-label="Zamknij">${I.x}</button></div>`; }

  private quests() {
    const g = this.g, d = g.s.daily, gift = (n: number, extra = '') => `<img src="${art('i-gold')}" alt="złoto">${n}${extra}`;
    const row = (img: string, t: string, p: number, goal: number, r: string, a: string, v: string, got = false) => `<div class="row"><img src="${art(img)}" alt=""><div class="t"><b>${t}</b><div class="prog"><i style="transform:scaleX(${Math.min(1, p / goal)})"></i></div><small class="num">${Math.min(p, goal)}/${goal} · ${r}</small></div>${got ? '<b>Odebrane</b>' : `<button class="btn small" data-a="${a}" data-v="${v}" ${p >= goal ? '' : 'disabled'}>Odbierz</button>`}</div>`;
    return `<h3>Główne <small class="num">${g.s.questsDone.length} z ${C.QUESTS.length}</small></h3>${g.activeQuests().map((q) => row(this.qImg(q), q.text, g.questProg(q), q.goal, gift(q.gold, q.gift ? `<img src="${art(q.gift)}" alt="">${C.ITEMS[q.gift].name}` : ''), 'quest', q.id)).join('') || '<p class="fine">Wszystkie główne zadania za Tobą.</p>'}
      <h3>Na dziś <small>nieobowiązkowe</small></h3>${C.DAILY.map((t) => row({ merge: 'n2', order: 'i-chest', tap: 'gen-n' }[t.id], t.text, d[t.id], t.goal, gift(g.dailyGold()), 'daily', t.id, d.got.includes(t.id))).join('')}${row('i-chest', 'Skrzynia za komplet', d.got.length, C.DAILY.length, gift(g.dailyGold() * 3, ' i surowce'), 'chest', '', d.chest)}
      <h3>Zamówienia</h3>${g.s.orders.map((o) => { const ok = !g.orderCells(o).includes(-1); return `<div class="row"><div class="wants">${o.want.map((w) => `<img src="${art(w)}" alt="${C.ITEMS[w].name}">`).join('')}</div><div class="t"><small class="num">${gift(g.orderGold(o))}</small></div><button class="btn small plain" data-a="swap" data-v="${o.uid}">Wymień</button><button class="btn small" data-a="order" data-v="${o.uid}" ${ok ? '' : 'disabled'}>Oddaj</button></div>`; }).join('')}`;
  }
  private book() {
    const s = this.g.s, card = (id: ItemId) => `<button class="card${s.disc[id] ? '' : ' no'}${s.disc[id] && !s.seen[id] ? ' new' : ''}" data-a="item" data-v="${id}"><img src="${art(id)}" alt="" loading="lazy"><span>${s.disc[id] ? C.ITEMS[id].name : 'Nieodkryte'}</span></button>`;
    const sec = (n: string, l: ItemId[]) => `<h3>${n} <small class="num">${l.filter((i) => s.disc[i]).length} z ${l.length}</small></h3><div class="chain">${l.map(card).join('')}</div>`;
    return C.CAT_ORDER.map((c) => sec(C.CATS[c].name, C.CHAINS[c].map((d) => d.id))).join('') + sec('Dekoracje', C.DECOR.map((d) => d.id));
  }
  private openSheet(t: 'quests' | 'book') {
    this.sheet?.remove(); const n = Object.keys(this.g.s.disc).length;
    this.sheet = el(`<section class="sheet" aria-label="${t === 'quests' ? 'Zadania' : 'Kolekcja'}"><header><h2>${t === 'quests' ? 'Zadania' : `Kolekcja ${n}/${C.TOTAL_ITEMS}`}</h2><button class="x" data-a="tab" data-v="${this.page}" aria-label="Zamknij">${I.x}</button></header><div class="scroll"></div></section>`);
    const nav = this.$('.nav'); this.sheet.style.bottom = `${nav.offsetHeight}px`; this.root.append(this.sheet);
  }
  go(t: Tab) {
    if (t === this.tab && !this.sheet) { this.close(); return; }
    this.tab = t; this.kingdom?.stopEdit(); this.board?.cancel(); this.queue = []; this.close();
    if (t === 'quests' || t === 'book') this.openSheet(t);
    else { this.page = t; this.sheet?.remove(); this.sheet = null; this.root.querySelectorAll<HTMLElement>('.page').forEach((p) => (p.hidden = p.dataset.p !== t)); this.onTab(t); }
    this.render();
  }

  // ---------- działania ----------
  tapGen(c: Cat) {
    const b = this.$(`.gen[data-v=${c}]`), r = this.g.tapGen(c);
    if (r.ok) { const q = b.getBoundingClientRect(), o = this.root.getBoundingClientRect(); this.board.spawn(r.cell, q.left - o.left + q.width / 2, q.top - o.top + q.height / 2); return; }
    sfx('no');
    this.toast(r.why === 'full' ? 'Brak miejsca. Połącz trójkę albo coś sprzedaj.' : r.why === 'locked' ? `${C.CATS[c].gen} dołączy na ${C.CATS[c].unlock}. poziomie królestwa` : `Odnawia się co ${C.GEN[this.g.s.gens[c].lvl - 1].regen} s. Każde połączenie też dodaje ładunek.`, `gen-${c}`);
  }
  select(i: number) { this.sel = i; this.renderInfo(); }
  setEdit(e: Edit | null, ok: boolean) { this.edit = e ? { e, ok } : null; this.renderKingdom(); }
  deny(k: string) { if (k === 'need') this.toast('Potrzebny jest jeszcze jeden taki sam obiekt'); if (k === 'max') this.toast('To już najwyższy poziom. Postaw go w królestwie.'); }
  corner() { sfx('click'); this.pop(() => { const c = this.g.cornerCost(); return this.head('i-cloud', 'Zarośnięty róg', 'Odsłoń trzy nowe pola planszy. Najpierw odsłania się najtańszy róg.') + this.costH({ gold: c ?? 0 }) + `<button class="btn" data-a="corner" ${c !== null && this.g.can({ gold: c }) ? '' : 'disabled'}>Odsłoń 3 pola</button>`; }); }
  region(id: string) { const r = C.REGIONS.find((x) => x.id === id)!; this.pop(() => this.head('i-kingdom', r.name, r.desc) + (r.bonus ? `<p class="bonus">${r.bonus.text}</p>` : '') + (this.g.s.lvl < r.lvl ? `<p>Dostępne od ${r.lvl}. poziomu królestwa. Masz poziom ${this.g.s.lvl}.</p>` : '') + this.costH(r.cost) + `<button class="btn" data-a="unlock" data-v="${id}" ${this.g.canUnlock(r) ? '' : 'disabled'}>Odkryj teren</button>`); }
  private genPop(c: Cat) {
    this.pop(() => { const G = this.g.s.gens[c], d = C.GEN[G.lvl - 1], n = C.GEN[G.lvl], cost = this.g.genCost(c), lock = this.g.s.lvl < C.CATS[c].unlock; const max = (n ?? d).drop.length;
      return this.head(`gen-${c}`, C.CATS[c].gen, `Poziom ${G.lvl}. Pojemność ${this.g.cap(c)}${n ? `, po ulepszeniu ${this.g.cap(c) + n.cap - d.cap}` : ''}. Odnawia się co ${d.regen} s${n ? `, potem co ${n.regen} s` : ''}.`) + `<div class="odds num">${Array.from({ length: max }, (_, i) => `<div><img class="${this.g.s.disc[`${c}${i + 1}`] ? '' : 'dark'}" src="${art(`${c}${i + 1}`)}" alt="">${d.drop[i] ?? 0}%${n ? `<em>${n.drop[i]}%</em>` : ''}</div>`).join('')}</div>` + (lock ? `<p style="margin-top:12px">Dołączy na ${C.CATS[c].unlock}. poziomie królestwa.</p>` : cost ? this.costH(cost) + `<button class="btn" data-a="upgen" data-v="${c}" ${this.g.can(cost) ? '' : 'disabled'}>Ulepsz</button>` : '<p style="margin-top:12px">Najwyższy poziom.</p>'); });
  }
  private bagPop() { this.pop(() => { const s = this.g.s, c = this.g.bagCost(); return this.head('i-bag', 'Plecak', 'Dotknij obiektu, żeby położyć go z powrotem na planszy.') + `<div class="bag">${Array.from({ length: s.bagSize }, (_, i) => (s.bag[i] ? `<button data-a="unbag" data-v="${i}" aria-label="${C.ITEMS[s.bag[i]].name}"><img src="${art(s.bag[i])}" alt=""></button>` : '<span></span>')).join('')}</div>` + (c ? this.costH(c) + `<button class="btn" data-a="growbag" ${this.g.can(c) ? '' : 'disabled'}>Powiększ o ${C.BAG.step} miejsca</button>` : ''); }); }
  private shop() { this.pop(() => this.head('d1', 'Dekoracje', `Każda dodaje ${C.DECOR_INCOME_H} złota na godzinę i wpis w kolekcji.`) + C.DECOR.map((d) => { const l = this.g.s.lvl < d.unlock; return `<div class="row"><img class="${l ? 'dark' : ''}" src="${art(d.id)}" alt=""><div class="t"><b>${d.name}</b><small>${l ? `Od poziomu ${d.unlock}` : d.desc}</small></div><button class="btn small num" data-a="buy" data-v="${d.id}" ${l || this.g.s.res.gold < d.price ? 'disabled' : ''}><img src="${art('i-gold')}" alt="">${fmt(d.price)}</button></div>`; }).join('')); }
  private upsPop() {
    this.pop(() => this.head('i-star', 'Ulepszenia', 'Działają na stałe w całym królestwie.') + C.UPS.map((u) => { const n = this.g.up(u.id), c = C.upCost(u, n), full = n >= u.max; return `<div class="row"><img src="${art(u.img)}" alt=""><div class="t"><b>${u.name} <span class="num">${n}/${u.max}</span></b><small>${u.text(Math.min(u.max, n + 1))}</small></div>${full ? '<b>Gotowe</b>' : `<button class="btn small num" data-a="buyup" data-v="${u.id}" ${this.g.can(c) ? '' : 'disabled'}><img src="${art('i-gold')}" alt="">${fmt(c.gold!)}${c.crystal ? `<img src="${art('i-crystal')}" alt="kryształy">${c.crystal}` : ''}</button>`}</div>`; }).join(''));
  }
  /** Powrót po przerwie: najpierw dobra wiadomość. */
  welcome(away: number) {
    const n = this.g.income(); if (away < 600_000 || n < 5 || this.veil) return;
    const h = Math.round(away / 3600_000), t = h < 1 ? 'Gdy Cię nie było' : h < 24 ? `Przez ${h} godz.` : 'Pod Twoją nieobecność';
    this.pop(() => `<div class="big"><img src="${art('i-chest')}" alt=""><h2>Witaj z powrotem</h2><p>${t} królestwo zebrało ${fmt(n)} złota.</p><button class="btn" data-a="welcome">Odbierz złoto</button></div>`, true);
  }
  // ---------- kopia zapisu ----------
  private pending: unknown = null; onImport: (s: unknown) => void = () => {};
  private async exportSave() {
    const d = new Date(), name = `merge-kingdom-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    const f = new File([JSON.stringify({ game: 'merge-kingdom', save: this.g.s })], name, { type: 'application/json' });
    // Na telefonie otwiera się arkusz udostępniania (Pliki, Dysk, e-mail), na komputerze zwykłe pobranie.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); this.toast('Kopia zapisana w pobranych plikach', 'i-book');
  }
  private importSave() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => {
      let s: ReturnType<typeof loadSave> = null; try { const o = JSON.parse(await i.files![0].text()); if (o.game === 'merge-kingdom') s = loadSave(o.save, Date.now()); } catch { /* zły plik */ }
      if (!s) { sfx('no'); this.toast('To nie jest kopia zapisu Merge Kingdom'); return; }
      this.pending = s; const k = s;
      this.pop(() => `<div class="head"><div><h2>Wczytać tę kopię?</h2><p>Poziom ${k.lvl}, odkryte obiekty: ${Object.keys(k.disc).length}, tereny: ${k.regions.length}. Zastąpi obecną grę: poziom ${this.g.s.lvl}, odkryte obiekty: ${Object.keys(this.g.s.disc).length}.</p></div></div><button class="btn plain" data-a="close">Zostaw obecną grę</button><button class="btn" data-a="import2">Wczytaj kopię</button>`);
    };
    i.click();
  }
  private item(id: ItemId, cell = -1) {
    this.g.markSeen(id); const s = this.g.s, c = C.catOf(id), k = !!s.disc[id];
    this.pop(() => `<div class="head"><img class="${k ? '' : 'dark'}" src="${art(id)}" alt=""><div><h2>${k ? C.ITEMS[id].name : 'Nieodkryte'}</h2><p>${c === 'd' ? 'Dekoracja' : `${C.CATS[c].name}, poziom ${C.lvlOf(id)}`}</p></div><button class="x" data-a="close" aria-label="Zamknij">${I.x}</button></div><p>${k ? C.ITEMS[id].desc : c === 'd' ? 'Znajdziesz ją w sklepie z dekoracjami albo w nagrodach za zadania.' : `Połącz trzy obiekty poziomu ${C.lvlOf(id) - 1} z tego łańcucha.`}</p>${c === 'd' ? '' : `<div class="steps">${C.CHAINS[c].map((d) => `<img class="${d.id === id ? 'on' : ''}${s.disc[d.id] ? '' : ' dark'}" src="${art(d.id)}" alt="">`).join('')}</div>`}${this.wandH(cell)}`);
  }
  private wandH(cell: number) {
    const c = cell >= 0 && this.g.s.res.crystal > 0 ? this.g.wandCost(cell) : null;
    return c === null ? '' : `${this.costH({ crystal: c })}<button class="btn" data-a="wand" data-v="${cell}" ${this.g.can({ crystal: c }) ? '' : 'disabled'}>Podnieś o poziom bez łączenia</button>`;
  }
  private settings() {
    const s = this.g.s.settings;
    this.pop(() => `<div class="head"><div><h2>Ustawienia</h2></div><button class="x" data-a="close" aria-label="Zamknij">${I.x}</button></div>
      <div class="set"><label for="v1">Muzyka</label><input id="v1" type="range" min="0" max="1" step=".05" value="${s.music}"></div><div class="set"><label for="v2">Efekty</label><input id="v2" type="range" min="0" max="1" step=".05" value="${s.sfx}"></div><div class="set"><label for="v3">Podpowiedzi ruchu</label><input id="v3" type="checkbox" ${s.hints ? 'checked' : ''}></div>
      <p class="fine">Postęp zapisuje się sam na tym urządzeniu. Kopia ochroni go przed wyczyszczeniem przeglądarki i przeniesie na inny telefon.</p><button class="btn" data-a="export">Zapisz kopię</button><button class="btn plain" data-a="import">Wczytaj kopię</button><button class="btn plain" data-a="wipe">Zacznij od nowa</button>`);
    this.veilRender = null; const v = this.veil!;
    v.addEventListener('input', () => { s.music = +v.querySelector<HTMLInputElement>('#v1')!.value; s.sfx = +v.querySelector<HTMLInputElement>('#v2')!.value; s.hints = v.querySelector<HTMLInputElement>('#v3')!.checked; setVolume(s); this.g.touch(); });
  }
  private click(ev: Event) {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-a], .gen'); if (!b || b.disabled) return; const v = b.dataset.v ?? '', g = this.g;
    if (b.classList.contains('gen')) { if ((ev as MouseEvent).detail === 0) this.tapGen(v as Cat); return; } // Enter/spacja
    const good = (ok: unknown, s: Parameters<typeof sfx>[0] = 'coin') => sfx(ok ? s : 'no');
    switch (b.dataset.a) {
      case 'tab': sfx('click'); this.go(v as Tab); break;
      case 'close': sfx('click'); this.close(); break;
      case 'settings': sfx('click'); this.settings(); break;
      case 'order': {
        const o = g.s.orders.find((x) => x.uid === +v); if (!o) break; const c = g.orderCells(o), r = b.getBoundingClientRect(), q = this.root.getBoundingClientRect();
        if (c.includes(-1)) { const miss = o.want.filter((_, i) => c[i] < 0).map((w) => C.ITEMS[w].name); sfx('click'); this.toast(`Brakuje: ${miss.join(', ')}`, o.want[c.indexOf(-1)]); break; }
        const fl = c.map((cell, i) => ({ cell, id: o.want[i] })); g.deliver(o.uid); sfx('order'); if (this.tab === 'board') this.board.fly(fl, r.left - q.left + r.width / 2, r.top - q.top + r.height / 2); break;
      }
      case 'swap': g.swapOrder(+v); sfx('click'); break;
      case 'quest': { const q = g.claimQuest(v); good(q, 'order'); if (q?.gift) this.toast(`${C.ITEMS[q.gift].name} czeka w królestwie`, q.gift); break; }
      case 'daily': good(g.claimDaily(v as 'merge')); break;
      case 'chest': good(g.claimChest(), 'order'); break;
      case 'sell': { const i = this.sel; this.sel = -1; if (g.sell(i)) sfx('coin'); this.board.select(-1); break; }
      case 'toBag': good(g.toBag(this.sel), 'drop'); this.board.select(-1); break;
      case 'toTray': { const id = g.s.board[this.sel]; if (id && g.toTray(this.sel)) { sfx('drop'); this.board.select(-1); this.go('kingdom'); requestAnimationFrame(() => requestAnimationFrame(() => this.kingdom.startTray(g.s.tray.length - 1))); } break; }
      case 'undo': this.undo(); break;
      case 'bag': sfx('click'); this.bagPop(); break;
      case 'unbag': { const c = g.fromBag(+v); if (c >= 0) { sfx('drop'); this.board.drop(c); } else { sfx('no'); this.toast('Plansza jest pełna'); } break; }
      case 'growbag': good(g.growBag()); break;
      case 'gen': sfx('click'); this.genPop(v as Cat); break;
      case 'upgen': good(g.upGen(v as Cat), 'level'); break;
      case 'corner': if (g.openCorner()) { sfx('reveal'); this.close(); } break;
      case 'unlock': if (g.unlock(v)) { this.close(); const r = C.REGIONS.find((x) => x.id === v)!; this.toast(`${r.name}: ${r.bonus!.text}`, 'i-kingdom'); } break;
      case 'collect': { const n = g.collect(); if (n) { sfx('order'); this.toast(`Skarbiec: +${fmt(n)} złota`, 'i-gold'); } else this.toast('Budynki i dekoracje zbierają złoto, także gdy nie grasz', 'i-chest'); break; }
      case 'shop': sfx('click'); this.kingdom.stopEdit(); this.shop(); break;
      case 'buy': if (g.buyDecor(v)) { sfx('coin'); this.close(); this.kingdom.startTray(g.s.tray.length - 1); } break;
      case 'toBoard': { const i = this.edit?.e.tray ?? -1; if (i < 0) break; this.kingdom.stopEdit(); const id = g.s.tray[i], c = g.trayToBoard(i); if (c >= 0) { sfx('drop'); this.toast(`${C.ITEMS[id].name} wraca na planszę`, id); } else { sfx('no'); this.toast('Na planszy nie ma wolnego miejsca'); } break; }
      case 'ups': sfx('click'); this.kingdom.stopEdit(); this.upsPop(); break;
      case 'buyup': good(g.buyUp(v as C.UpId), 'level'); break;
      case 'detail': sfx('click'); if (this.sel >= 0) this.item(g.s.board[this.sel]!, this.sel); break;
      case 'wand': { const i = +v, id = g.wand(i); if (id) { this.close(); this.board.magic(i); } else sfx('no'); break; }
      case 'goto': sfx('click'); this.go(v as Tab); break;
      case 'welcome': { const n = g.collect(); if (n) sfx('order'); this.close(); break; }
      case 'export': void this.exportSave(); break;
      case 'import': this.importSave(); break;
      case 'import2': if (this.pending) this.onImport(this.pending); break;
      case 'tray': sfx('pick'); this.kingdom.startTray(+v); break;
      case 'confirm': this.kingdom.confirm(); break;
      case 'cancel': this.kingdom.stopEdit(); break;
      case 'flip': { const e = this.edit?.e; if (e) { this.kingdom.stopEdit(); g.flip(e.uid); this.kingdom.sync(); sfx('drop'); } break; }
      case 'unplace': { const e = this.edit?.e; if (e) { this.kingdom.stopEdit(); g.unplace(e.uid); this.kingdom.sync(); sfx('drop'); } break; }
      case 'item': sfx('click'); this.item(v); break;
      case 'wipe': this.pop(() => `<div class="head"><div><h2>Zacząć od nowa?</h2><p>Całe królestwo, kolekcja i postęp znikną na zawsze.</p></div></div><button class="btn plain" data-a="close">Zostaw moje królestwo</button><button class="btn" data-a="wipe2">Usuń postęp i zacznij od nowa</button>`); break;
      case 'wipe2': this.onWipe(); break;
    }
  }
  undo() { if (this.g.undo()) { sfx('drop'); this.board.select(-1); } }
}
