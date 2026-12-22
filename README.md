# Merge Kingdom

Mobilna gra typu merge 3 z budową królestwa. Phaser 3, TypeScript, Vite, IndexedDB, Web Audio, PWA.

- `npm run dev`: gra na http://localhost:5396
- `npm test`: zasady, zapis i bot sprawdzający balans
- `npm run build && npm run test:e2e`: test w prawdziwej przeglądarce (Edge), zrzuty w `e2e/zrzuty`
- `npm run art`: ponowne cięcie grafik z `zrodla/` do `public/art`
- `npm run deploy`: publikacja na gałęzi gh-pages (wymaga ustawionego `origin`)

Gdzie co jest: treść i cały balans w `src/config/content.ts`, zasady bez grafiki w `src/sim/game.ts`, plansza i mapa w `src/scenes/`, interfejs HTML w `src/ui/ui.ts`.
Dodanie `?test` do adresu udostępnia stan gry w konsoli jako `__mk`.

## Wersja 0.2
- Premie terenów, stałe ulepszenia (`UPS`) i różdżka: `src/config/content.ts`; reguły w `src/sim/game.ts`.
- Mieszkańcy, dym i skrzydła wiatraka: `src/scenes/life.ts`. Rozcięcie wiatraka: `scripts/wiatrak.py` (część `npm run art`).
- Kopia zapisu i podpowiedzi: `src/ui/ui.ts`. Test: `node e2e/v02.mjs [full|tips|hud]`.
