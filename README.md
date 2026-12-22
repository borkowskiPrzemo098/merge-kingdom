# Merge Kingdom

Mobilna gra przeglądarkowa: stawiasz i łączysz obiekty przez dwanaście pór roku, wybierasz karty zmieniające zasady i odbudowujesz królestwo. TypeScript, Vite, Web Audio, PWA.

- `npm run dev`: gra na http://localhost:5396
- `npm test`: zasady i boty
- `npm run build && npm run test:e2e`: testy w przeglądarce (Edge), zrzuty w `e2e/zrzuty`
- `node tests/balans.mts 30 n mira 3`: 30 partii bota, strategia (n, o, g, a, mix, byle, los), władca, korona
- `npm run deploy`: testy i publikacja na gałęzi gh-pages; `node e2e/offline.mjs <adres>` sprawdza wersję online

Gdzie co jest (`src/run/`): zasady, karty, władcy, korony i balans w `rules.ts`, mapa i miejsca do odbudowy w `kingdom.ts`, postęp między partiami w `meta.ts`, ekran w `main.ts` i `run.css`.
Adres z `?wszystko` ma osobny zapis z odblokowanymi władcami i kartami, a `?test` udostępnia stan w konsoli jako `__run`.

## Klasyczna wersja 0.2
Spokojna gra bez przegranej w Phaserze: `klasyczna.html`, `src/main.ts`, `src/sim`, `src/scenes`, `src/ui`. Działa przez `npm run dev`, nie jest publikowana.
