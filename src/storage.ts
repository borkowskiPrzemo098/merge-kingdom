// IndexedDB jako główny zapis, localStorage jako kopia na wypadek nagłego zamknięcia karty.
import type { Save } from './sim/game';
const DB = 'merge-kingdom', KEY = 'save', LS = 'merge-kingdom.save';
let dbp: Promise<IDBDatabase | null> | null = null;
const open = () => (dbp ??= new Promise((ok) => {
  try {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = r.onblocked = () => ok(null);
  } catch { ok(null); }
}));
const parse = (s: string | null) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

export async function read(): Promise<unknown> {
  const db = await open();
  const a = db ? await new Promise<Save | null>((ok) => { const r = db.transaction('kv').objectStore('kv').get(KEY); r.onsuccess = () => ok(r.result ?? null); r.onerror = () => ok(null); }) : null;
  let b: Save | null = null;
  try { b = parse(localStorage.getItem(LS)); } catch { /* tryb prywatny */ }
  return !a ? b : !b ? a : (b.savedAt ?? 0) > (a.savedAt ?? 0) ? b : a;
}
export async function write(s: Save) {
  s.savedAt = Date.now();
  const copy = JSON.parse(JSON.stringify(s));
  const db = await open();
  if (!db) return writeSync(s);
  await new Promise<void>((ok) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(copy, KEY); t.oncomplete = () => ok(); t.onerror = t.onabort = () => { writeSync(s); ok(); }; });
}
export function writeSync(s: Save) { s.savedAt = Date.now(); try { localStorage.setItem(LS, JSON.stringify(s)); } catch { /* brak miejsca */ } }
export function keepBroken(raw: unknown) { try { localStorage.setItem(`${LS}.nieczytelny`, JSON.stringify(raw)); } catch { /* */ } }
export async function wipe() {
  try { localStorage.removeItem(LS); } catch { /* */ }
  const db = await open();
  if (db) await new Promise<void>((ok) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(KEY); t.oncomplete = t.onerror = () => ok(); });
}
