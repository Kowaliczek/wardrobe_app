# 👗 Moja Garderoba

Lokalna aplikacja PWA do budowania własnej garderoby i otrzymywania sugestii stylizacji w wybranym stylu (18 stylów z bloga eolsen.pl: Boho, Y2K, Casual, Smart Casual, Cocktail, Klasyczny, Sportowy, Minimalizm, Vintage, Retro, Pin-up, Eklektyzm, Rockowy, Punk, Grunge, Streetwear, Glamour, Etno).

## Zasady (ważne!)

- **100% po stronie przeglądarki** — zero backendu, zero kont, zero opłat.
- **Dane w IndexedDB** — zdjęcia i metadane siedzą tylko u Ciebie. Po wyczyszczeniu cache przeglądarki → tracisz dane. Traktuj jak notatnik w przeglądarce, nie jak chmurę.
- **AI lokalnie** — klasyfikacja obrazu przez Transformers.js + MobileNetV2 działa w WebWorke. Modele ściągają się z publicznego CDN Hugging Face (jedyne zewnętrzne wywołanie — tylko wagi modelu, **nie Twoje zdjęcia**).
- **Import z URL** — przeglądarka próbuje pobrać obraz wprost. Wiele sklepów blokuje to przez CORS — wtedy dostajesz instrukcję „zapisz obraz i wrzuć z telefonu". **Nie używamy żadnego proxy**, więc Twoje linki nie są wysyłane do osób trzecich.

## Uruchomienie

```bash
cd wardrobe-app
npm install
npm run dev          # tryb developerski, http://localhost:5173
npm run build        # produkcyjny bundling → dist/
npm run preview      # podgląd buildu na http://localhost:4173
```

## Uruchomienie w Dockerze

Lekki multi-stage build (Node 20 alpine → nginx 1.27 alpine). Wynik działa jak
produkcyjna PWA: serwowane z `dist/`, service worker + manifest dostępne,
asymetryczny cache (haszowane assety `immutable`, `sw.js` / `index.html` zawsze
świeże).

```bash
docker compose build   # buduje obraz (pierwsze uruchomienie ~1-2 min)
docker compose up -d   # kontener w tle, http://localhost:8080
docker compose down    # zatrzymaj
docker compose logs -f # logi nginx
```

Pliki: `Dockerfile`, `nginx.conf`, `docker-compose.yaml`, `.dockerignore`.

Po pierwszym `npm run dev` otwórz `http://localhost:5173`. Dodaj ubranie aparatem / plikiem / linkiem — aplikacja automatycznie:

1. Zrobi miniaturkę 256×256.
2. Wyciągnie paletę 3 dominujących kolorów.
3. Uruchomi lokalne AI (pierwszy raz = pobieranie modelu ~16MB, potem z cache).
4. Przypisze kategorię, tagi stylu, formality, wzór.
5. Zapisze do IndexedDB.

## Sugestie stylizacji

Aplikacja rozumie **18 stylów** (lista z bloga eolsen.pl). Wybierz dowolny z pickera → 3 najlepsze zestawy z Twojej garderoby. Możesz:

- 💾 zapisać stylizację
- 🎲 potrząsnąć (shuffle)
- ✏️ poprawić tagi AI ręcznie w szczegółach ubrania (kategoria, tagi stylu) — silnik sugestii to honoruje.

## Instalacja jako PWA

W przeglądarce na telefonie: „Dodaj do ekranu głównego". Aplikacja będzie zachowywać się jak natywna — z ikoną, bez paska adresu, z możliwością pracy offline (po pierwszym otwarciu).

## Struktura

```
wardrobe-app/
├── index.html
├── package.json
├── vite.config.js
├── public/
│   ├── manifest.json         # PWA manifest
│   ├── sw.js                 # service worker
│   └── icons/                # 192 / 512 px
├── src/
│   ├── main.js               # router + bootstrap
│   ├── db.js                 # IndexedDB wrapper
│   ├── ai.js                 # Transformers.js pipeline
│   ├── color.js              # paleta + wzór
│   ├── urlImport.js          # import z URL (bez proxy)
│   ├── outfits.js            # silnik sugestii
│   ├── styles.css
│   └── ui/                   # ekrany (wardrobe, addItem, itemDetail, suggestions, outfitsList)
└── docs/SPEC.md              # pełna specyfikacja
```

## Znane ograniczenia

| Co | Status | Przyszły hook |
|---|---|---|
| Synchronizacja między urządzeniami | ❌ brak | `db.js` ma jedno miejsce trzymające store'y → można dodać warstwę Supabase |
| Eksport garderoby | ❌ brak | dodać „Eksportuj ZIP z JSON + obrazami" |
| Integracja z pogodą | ❌ brak | stub `getForecast()` |
| Zaawansowana klasyfikacja AI | uproszczona heurystyka | wymienić MobileNet na dedykowany model modowy |
| CORS przy imporcie URL | ograniczenie przeglądarki | user zapisuje lokalnie i wrzuca ręcznie |

## Licencja

MIT. Używaj, forkuj, dopasowuj do siebie.
