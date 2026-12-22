// Cała zawartość gry. Nowy łańcuch, dekoracja, teren czy zadanie dopisuje się tylko tutaj.
export type Cat = 'n' | 'o' | 'g' | 'a';
export type Res = 'gold' | 'wood' | 'stone' | 'crystal';
export type Cost = Partial<Record<Res, number>>;
/** Id obiektu: litera kategorii + poziom, np. "n3". Dekoracje: "d1".."d12". */
export type ItemId = string;

export interface ItemDef { id: ItemId; name: string; desc: string }

export const CATS: Record<Cat, { name: string; gen: string; genDesc: string; unlock: number; res: Res }> = {
  n: { name: 'Natura', gen: 'Szklarnia', genDesc: 'Daje sadzonki i drzewka', unlock: 1, res: 'wood' },
  o: { name: 'Osadnictwo', gen: 'Wóz cieśli', genDesc: 'Daje namioty i chaty', unlock: 1, res: 'gold' },
  g: { name: 'Gospodarstwo', gen: 'Wóz rolnika', genDesc: 'Daje ziarna i grządki', unlock: 2, res: 'gold' },
  a: { name: 'Architektura', gen: 'Kamieniarz', genDesc: 'Daje fundamenty i mury', unlock: 3, res: 'stone' },
};
export const CAT_ORDER: Cat[] = ['n', 'o', 'g', 'a'];

const chain = (c: Cat, rows: [string, string][]): ItemDef[] => rows.map(([name, desc], i) => ({ id: `${c}${i + 1}`, name, desc }));

export const CHAINS: Record<Cat, ItemDef[]> = {
  n: chain('n', [
    ['Sadzonka', 'Dwa listki i dużo ambicji.'],
    ['Młode drzewko', 'Palik pomaga mu trzymać fason na wietrze.'],
    ['Jabłonka', 'Pierwsze owoce znikają, zanim zdążą dojrzeć.'],
    ['Stara jabłoń', 'W jej cieniu mieści się cała wioska.'],
    ['Zagajnik', 'Sosny i dęby, a między nimi ścieżka saren.'],
    ['Pradawny dąb', 'Ktoś zamontował w nim drzwi. Nikt nie wie kto.'],
    ['Drzewo życia', 'Jego liście świecą nawet w bezksiężycową noc.'],
    ['Drzewo świata', 'Z jego korzeni wypływa każda rzeka królestwa.'],
  ]),
  o: chain('o', [
    ['Namiot', 'Wystarczy na pierwszą noc na polanie.'],
    ['Chata z bali', 'Ciasna, ale pachnie żywicą.'],
    ['Domek', 'Tynk pomalowany, w oknie pali się światło.'],
    ['Dom rodzinny', 'Na parapetach kwiaty, na strychu skarby.'],
    ['Kamienica', 'Na parterze piekarnia, na górze trzy rodziny.'],
    ['Rezydencja', 'Turkusowe dachy widać z drugiego brzegu jeziora.'],
    ['Dwór', 'Tu odbywają się bale i ważne narady.'],
    ['Dwór królewski', 'Pod złotą kopułą zapadają decyzje o całej krainie.'],
  ]),
  g: chain('g', [
    ['Ziarna', 'Garść złota, tylko jeszcze o tym nie wie.'],
    ['Grządka', 'Marchew, kapusta i jeden bardzo zadowolony ślimak.'],
    ['Pole pszenicy', 'Szumi przy każdym podmuchu.'],
    ['Zagroda', 'Kura uważa, że to ona tu rządzi.'],
    ['Duża farma', 'Silos pełny, stodoła też.'],
    ['Wiatrak', 'Miele mąkę dla całej doliny.'],
    ['Młyn wodny', 'Koło obraca się dzień i noc.'],
    ['Wielki folwark', 'Karmi królestwo i jeszcze zostaje na festyn.'],
  ]),
  a: chain('a', [
    ['Fundament', 'Cztery belki i plan narysowany patykiem.'],
    ['Budowa', 'Rusztowanie stoi, murarz na przerwie.'],
    ['Kamienny dom', 'Przetrwa każdą zimę.'],
    ['Wieża strażnicza', 'Z góry widać wszystko, nawet obiad u sąsiada.'],
    ['Zamek', 'Dwie wieże, jedna brama i mnóstwo dumy.'],
    ['Wielki zamek', 'Most zwodzony skrzypi, ale działa.'],
    ['Pałac królewski', 'Iglice błyszczą o wschodzie słońca.'],
    ['Cytadela gwiazd', 'Złota gwiazda na szczycie prowadzi wędrowców do domu.'],
  ]),
};
export const MAX_LVL = 8;

export interface DecorDef extends ItemDef { price: number; unlock: number }
export const DECOR: DecorDef[] = [
  { id: 'd1', name: 'Rabata', desc: 'Kwitnie od wiosny do pierwszych mrozów.', price: 60, unlock: 1 },
  { id: 'd4', name: 'Ławka pod pergolą', desc: 'Najlepsze miejsce na popołudnie.', price: 90, unlock: 2 },
  { id: 'd7', name: 'Strach na wróble', desc: 'Wróble bardzo go lubią.', price: 130, unlock: 2 },
  { id: 'd5', name: 'Latarnia', desc: 'Rozświetla drogę do domu.', price: 180, unlock: 3 },
  { id: 'd6', name: 'Studnia życzeń', desc: 'Wrzuć monetę, zobacz, co się stanie.', price: 260, unlock: 4 },
  { id: 'd3', name: 'Zielony królik', desc: 'Przycinany co czwartek.', price: 340, unlock: 5 },
  { id: 'd2', name: 'Staw z liliami', desc: 'Żaby dają koncert po zmroku.', price: 480, unlock: 6 },
  { id: 'd8', name: 'Ule', desc: 'Trzy rodziny pszczół, jeden miód.', price: 650, unlock: 7 },
  { id: 'd9', name: 'Altana', desc: 'Winorośl zarosła dach i nikt nie narzeka.', price: 900, unlock: 8 },
  { id: 'd10', name: 'Fontanna', desc: 'Szum wody słychać na całym rynku.', price: 1300, unlock: 9 },
  { id: 'd11', name: 'Kamienny lew', desc: 'Dzieci twierdzą, że czasem mruga.', price: 1900, unlock: 10 },
  { id: 'd12', name: 'Złota brama', desc: 'Otwiera się tylko dla przyjaciół.', price: 2800, unlock: 11 },
];

export const ITEMS: Record<ItemId, ItemDef> = {};
for (const c of CAT_ORDER) for (const d of CHAINS[c]) ITEMS[d.id] = d;
for (const d of DECOR) ITEMS[d.id] = d;
export const TOTAL_ITEMS = Object.keys(ITEMS).length;

export const catOf = (id: ItemId) => id[0] as Cat | 'd';
export const lvlOf = (id: ItemId) => +id.slice(1);
export const nextOf = (id: ItemId): ItemId | null => (catOf(id) !== 'd' && lvlOf(id) < MAX_LVL ? `${id[0]}${lvlOf(id) + 1}` : null);

// ---------- Tereny (współrzędne w pikselach mapy 1344 x 1792) ----------
export type BonusKey = 'wood' | 'stone' | 'mergeGold' | 'order' | 'income' | 'decor';
export interface RegionDef { id: string; name: string; desc: string; lvl: number; cost: Cost; poly: [number, number][]; c: [number, number]; r: [number, number]; xp: number; bonus?: { k: BonusKey; v: number; text: string } }
const oval = (x: number, y: number, rx: number, ry: number): [number, number][] =>
  Array.from({ length: 14 }, (_, i) => { const t = (i / 14) * Math.PI * 2; return [x + Math.cos(t) * rx, y + Math.sin(t) * ry]; });
export const REGIONS: RegionDef[] = [
  { id: 'polana', name: 'Polana', desc: 'Tu wszystko się zaczyna.', lvl: 1, cost: {}, poly: oval(700, 1590, 245, 118), c: [700, 1590], r: [270, 140], xp: 0 },
  { id: 'las', name: 'Leśna dolina', desc: 'Mchy, sosny i cisza.', lvl: 2, cost: { gold: 40, wood: 8 }, poly: oval(325, 1160, 200, 105), c: [325, 1160], r: [270, 170], xp: 40, bonus: { k: 'wood', v: 0.5, text: '+50% drewna z połączeń' } },
  { id: 'jezioro', name: 'Jezioro', desc: 'Półwysep z piaszczystym brzegiem.', lvl: 4, cost: { gold: 180, wood: 45 }, poly: [[945, 1055], [1035, 1045], [1085, 1115], [1235, 1165], [1240, 1225], [1150, 1275], [1070, 1325], [965, 1295], [945, 1225], [985, 1150]], c: [1085, 1190], r: [240, 200], xp: 80, bonus: { k: 'order', v: 0.25, text: '+25% złota za zamówienia' } },
  { id: 'wzgorza', name: 'Złote wzgórza', desc: 'Tarasy pełne słońca.', lvl: 6, cost: { gold: 550, wood: 120, stone: 40 }, poly: oval(320, 612, 190, 98), c: [320, 620], r: [290, 160], xp: 140, bonus: { k: 'mergeGold', v: 0.5, text: '+50% złota z połączeń' } },
  { id: 'kwiaty', name: 'Dolina kwiatów', desc: 'Lawenda aż po horyzont.', lvl: 8, cost: { gold: 1400, wood: 190, stone: 140 }, poly: oval(1065, 692, 195, 88), c: [1060, 690], r: [280, 170], xp: 220, bonus: { k: 'decor', v: 3, text: 'Dekoracje zarabiają 4 razy więcej' } },
  { id: 'gory', name: 'Góry', desc: 'Płaskowyż nad wodospadem.', lvl: 10, cost: { gold: 3000, wood: 300, stone: 300 }, poly: oval(300, 212, 185, 62), c: [290, 210], r: [280, 150], xp: 320, bonus: { k: 'stone', v: 0.5, text: '+50% kamienia z połączeń' } },
  { id: 'zamek', name: 'Królewskie wzgórze', desc: 'Miejsce czekające na pałac.', lvl: 12, cost: { gold: 6000, wood: 520, stone: 600, crystal: 10 }, poly: oval(950, 158, 265, 105), c: [945, 160], r: [360, 180], xp: 500, bonus: { k: 'income', v: 0.5, text: '+50% dochodu całego królestwa' } },
];

// ---------- Balans ----------
export const BOARD = 7;
/** Zarośnięte rogi planszy: po trzy pola, odsłaniane za złoto. */
export const CORNERS: { cells: number[]; cost: number }[] = [
  { cells: [0, 1, 7], cost: 80 }, { cells: [5, 6, 13], cost: 250 }, { cells: [35, 42, 43], cost: 700 }, { cells: [41, 47, 48], cost: 1500 },
];
export const SELL = [0, 1, 3, 8, 22, 60, 160, 420, 1100];
export const MERGE_GOLD = [0, 0, 3, 7, 18, 45, 120, 320, 900];
export const MERGE_MAT = [0, 0, 2, 5, 13, 32, 80, 200, 500];
export const INCOME_H = [0, 2, 6, 15, 36, 85, 190, 420, 950];
export const DECOR_INCOME_H = 12;
export const INCOME_CAP_H = 8;
export const MIN_PLACE_LVL = 3;
export const GEN = [
  { drop: [85, 15], cap: 16, regen: 10, cost: {} as Cost },
  { drop: [66, 28, 6], cap: 20, regen: 9, cost: { gold: 120, wood: 20 } as Cost },
  { drop: [48, 35, 17], cap: 24, regen: 8, cost: { gold: 350, wood: 70, stone: 20 } as Cost },
  { drop: [32, 36, 25, 7], cap: 28, regen: 7, cost: { gold: 1200, wood: 150, stone: 90 } as Cost },
  { drop: [18, 32, 32, 18], cap: 32, regen: 6, cost: { gold: 3500, wood: 320, stone: 260, crystal: 3 } as Cost },
];
export const BAG = { start: 4, max: 12, step: 2, cost: (n: number) => Math.round(60 * Math.pow(2.1, (n - 4) / 2)) };
export const XP_DISCOVER = [0, 5, 10, 18, 35, 70, 140, 280, 600];
export const XP_PLACE = [0, 0, 0, 6, 14, 32, 70, 150, 320];
export const xpFor = (lvl: number) => Math.round(30 + 16 * lvl + 5 * lvl * lvl);

// ---------- Stałe ulepszenia królestwa: tu idzie nadwyżka złota ----------
export type UpId = 'market' | 'craft' | 'roads' | 'vault' | 'store' | 'fair';
export interface UpDef { id: UpId; name: string; img: string; max: number; base: number; per: number; text: (n: number) => string }
export const UPS: UpDef[] = [
  { id: 'market', name: 'Targ', img: 'g8', max: 6, base: 200, per: 0.15, text: (n) => `Zamówienia płacą ${n * 15}% więcej` },
  { id: 'craft', name: 'Warsztaty', img: 'a2', max: 6, base: 260, per: 0.2, text: (n) => `Połączenia dają ${n * 20}% więcej surowców i złota` },
  { id: 'roads', name: 'Drogi', img: 'gen-o', max: 6, base: 300, per: 0.2, text: (n) => `Królestwo zarabia ${n * 20}% więcej` },
  { id: 'vault', name: 'Skarbiec', img: 'i-chest', max: 4, base: 240, per: 2, text: (n) => `Zbiera złoto przez ${INCOME_CAP_H + n * 2} godzin` },
  { id: 'store', name: 'Spichlerze', img: 'g5', max: 5, base: 280, per: 4, text: (n) => `Każdy generator mieści ${n * 4} ładunków więcej` },
  { id: 'fair', name: 'Festyn', img: 'd1', max: 5, base: 450, per: 0.04, text: (n) => `${n * 4}% szans na podwójny wynik połączenia` },
];
export const upCost = (u: UpDef, n: number): Cost => ({ gold: Math.round((u.base * Math.pow(2.5, n)) / 10) * 10, ...(n === u.max - 1 ? { crystal: 4 } : {}) });
/** Różdżka: za kryształy podnosi jeden obiekt o poziom, bez trójki. */
export const WAND = [0, 1, 1, 2, 3, 6, 14, 30];
/** Mieszkańcy, których sprowadza dom danego poziomu. */
export const PEOPLE = [0, 1, 2, 3, 5, 8, 14, 24, 40];

export const UNDO_MS = 10_000;

// ---------- Zadania główne: liczą się od początku gry, więc nic się nie marnuje ----------
export type QuestKind = 'merge' | 'make' | 'place' | 'region' | 'level' | 'order' | 'gen' | 'decor' | 'discover' | 'earn';
export interface QuestDef { id: string; text: string; kind: QuestKind; arg?: string; goal: number; gold: number; xp: number; gift?: ItemId }
const q = (id: string, text: string, kind: QuestKind, goal: number, gold: number, xp: number, arg?: string, gift?: ItemId): QuestDef => ({ id, text, kind, goal, gold, xp, arg, gift });
export const QUESTS: QuestDef[] = [
  q('m1', 'Połącz pierwszą trójkę', 'merge', 1, 15, 8),
  q('dom', 'Zbuduj domek', 'make', 1, 25, 12, 'o3'),
  q('post', 'Postaw obiekt w królestwie', 'place', 1, 30, 15, undefined, 'd1'),
  q('zam1', 'Zrealizuj 2 zamówienia', 'order', 2, 30, 15),
  q('las', 'Odkryj Leśną dolinę', 'region', 1, 40, 20, 'las'),
  q('m30', 'Wykonaj 30 połączeń', 'merge', 30, 50, 20),
  q('jab', 'Wyhoduj 3 jabłonki', 'make', 3, 50, 20, 'n3'),
  q('pole', 'Obsiej pole pszenicy', 'make', 1, 40, 20, 'g3'),
  q('gen', 'Ulepsz dowolny generator', 'gen', 1, 70, 25),
  q('dek', 'Kup dekorację', 'decor', 1, 40, 20),
  q('dom4', 'Zbuduj dom rodzinny', 'make', 1, 80, 30, 'o4', 'd4'),
  q('odk14', 'Odkryj 14 obiektów', 'discover', 14, 90, 35),
  q('jez', 'Odkryj Jezioro', 'region', 1, 120, 45, 'jezioro'),
  q('wieza', 'Wznieś wieżę strażniczą', 'make', 1, 120, 40, 'a4'),
  q('zam10', 'Zrealizuj 10 zamówień', 'order', 10, 150, 50),
  q('post8', 'Postaw 8 obiektów w królestwie', 'place', 8, 160, 50, undefined, 'd5'),
  q('m150', 'Wykonaj 150 połączeń', 'merge', 150, 200, 60),
  q('zagaj', 'Wyhoduj zagajnik', 'make', 1, 220, 70, 'n5'),
  q('farma', 'Rozbuduj dużą farmę', 'make', 1, 220, 70, 'g5'),
  q('wzg', 'Odkryj Złote wzgórza', 'region', 1, 300, 90, 'wzgorza'),
  q('zamek5', 'Zbuduj zamek', 'make', 1, 350, 100, 'a5', 'd6'),
  q('odk22', 'Odkryj 22 obiekty', 'discover', 22, 350, 100),
  q('kam3', 'Postaw 3 kamienice', 'make', 3, 450, 110, 'o5'),
  q('kwi', 'Odkryj Dolinę kwiatów', 'region', 1, 600, 140, 'kwiaty'),
  q('zam40', 'Zrealizuj 40 zamówień', 'order', 40, 700, 150),
  q('dab', 'Wyhoduj pradawny dąb', 'make', 1, 800, 170, 'n6', 'd2'),
  q('wiat', 'Zbuduj wiatrak', 'make', 1, 800, 170, 'g6'),
  q('gor', 'Odkryj Góry', 'region', 1, 1200, 220, 'gory'),
  q('dek8', 'Zgromadź 8 dekoracji', 'decor', 8, 1200, 220),
  q('wz', 'Zbuduj wielki zamek', 'make', 1, 1500, 260, 'a6', 'd10'),
  q('m1000', 'Wykonaj 1000 połączeń', 'merge', 1000, 2000, 300),
  q('kzamek', 'Odkryj Królewskie wzgórze', 'region', 1, 2500, 350, 'zamek'),
  q('pal', 'Wznieś pałac królewski', 'make', 1, 4000, 500, 'a7', 'd12'),
  q('zycie', 'Wyhoduj drzewo życia', 'make', 1, 4000, 500, 'n7'),
  q('odk40', 'Odkryj 40 obiektów', 'discover', 40, 6000, 700),
  q('cyt', 'Wznieś Cytadelę gwiazd', 'make', 1, 15000, 1500, 'a8'),
];
export const DAILY = [
  { id: 'merge', text: 'Wykonaj 15 połączeń', goal: 15 },
  { id: 'order', text: 'Zrealizuj 3 zamówienia', goal: 3 },
  { id: 'tap', text: 'Użyj generatorów 30 razy', goal: 30 },
] as const;
