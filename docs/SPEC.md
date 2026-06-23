# SPEC — Wardrobe PWA

> Lokalna garderoba + sugestie stylizacji. Zero backendu, zero kont, zero opłat.

## 1. Stos technologiczny

| Warstwa | Wybór | Dlaczego |
|---|---|---|
| Runtime | Przeglądarka (PWA) | Zero instalacji, działa na iOS/Android/desktop |
| UI | Vanilla JS + CSS (bez frameworka) | Zero toolchainu do zrozumienia; łatwo hostować statycznie |
| Bundler | **Vite** | Szybki dev server, produkcyjny bundling, ESM, service worker out-of-the-box |
| Storage | IndexedDB (przez `idb` wrapper albo ręcznie) | Bloby obrazów + metadane; przetrwa zamknięcie przeglądarki |
| AI inference | **Transformers.js** (`@huggingface/transformers`) w wersji przeglądarkowej | Lokalnie w WebWorker; modele jako pliki statyczne pobierane z CDN HF |
| Modele | `Xenova/mobilenet_v2` (klasyfikacja ogólna) + heurystyki koloru/kształtu | Lekki, ~16MB, sensowna dokładność na kategoriach typu "shoe / dress / coat" |
| PWA | Własny service worker + `manifest.json` | Instalowalna, działa offline |

**Pinowane wersje:** `vite@^5`, `@huggingface/transformers@^3`.

## 2. Model danych (IndexedDB)

Baza: `wardrobe-db` v1.

### Object store: `items`
Klucz: `id` (auto-increment).

```ts
{
  id: number,
  imageBlob: Blob,           // oryginalne zdjęcie, pełna rozdzielczość
  thumbnailBlob: Blob,       // 256x256, cache do galerii
  source: 'camera' | 'upload' | 'url',
  sourceUrl?: string,        // jeśli z URL
  createdAt: number,         // unix ms
  // AI tags:
  category: string,          // 'top' | 'bottom' | 'dress' | 'outerwear' | 'shoes' | 'accessory' | 'bag'
  subcategory?: string,      // np. 't-shirt', 'jeans', 'heels'
  colors: string[],          // dominujące kolory (CSS hex), max 3
  pattern?: string,          // 'solid' | 'striped' | 'floral' | 'printed' | ...
  season?: string[],         // ['spring', 'summer', ...]
  formality: number,         // 0 = bardzo casual, 1 = bardzo formalny
  styleTags: string[],       // ['boho','y2k','minimalist','streetwear','romantic','edgy']
  aiConfidence: number,      // 0..1
  // user overrides:
  userCategory?: string,
  userStyleTags?: string[],
  userNotes?: string,
  favorite: boolean
}
```

### Object store: `outfits`
Klucz: `id` (auto-increment).

```ts
{
  id: number,
  name: string,
  stylePreset: 'boho' | 'y2k' | 'casual' | 'smart-casual' | 'cocktail' | string,
  itemIds: number[],
  createdAt: number,
  rating?: number            // 0..5
}
```

### Object store: `prefs`
Klucz: `key` (string).

```ts
{ key: 'palette', value: 'auto' | 'light' | 'dark' }
{ key: 'onboarded', value: true }
{ key: 'preferredStyles', value: ['boho','casual'] }
```

## 3. Mapa ekranów

| Ekran | Ścieżka | Odpowiedzialność |
|---|---|---|
| Wardrobe (główna) | `/` | Galeria ubrań (siatka miniaturek), przyciski "Dodaj" (aparat/plik/link), filtr kategorii, filtr ulubionych |
| Add by URL | modal | Pole tekstowe na URL + przycisk Import; wyświetla błąd CORS z instrukcją save&upload |
| Item detail | `/item/:id` | Duże zdjęcie, tagi AI, tagi użytkownika (edytowalne), przycisk ulubione, usuń |
| Suggestions | `/suggest?style=boho` | Lista 3 propozycji outfitów; "daj inne" (shuffle), "zapisz", "odrzuć" |
| Saved outfits | `/outfits` | Lista zapisanych stylizacji |

## 4. Pipeline AI

`src/ai.js`:

1. Po wrzuceniu obrazu → resize do 224x224 (canvas), wyciągnij paletę kolorów (median cut na pikselach, max 3).
2. Uruchom MobileNetV2 → top-5 klasyfikacji.
3. Zmapuj klasy ImageNet na nasze `category` (słownik mapowania; wbudowany).
4. Heurystyki wzoru: zróżnicowanie kolorów i entropia gradientu → `solid`/`patterned`.
5. Formalność: z kategorii + wzoru (np. sukienka koktajlowa + gładka = formality 0.7).
6. Style tags: z kategorii + palety (np. "boho" jeśli fringed/floral; "y2k" jeśli kolorowe/syntetyczne wyglądające). To **heurystyki uproszczone** — nie pełna klasyfikacja, ale wystarczające na MVP.
7. Wynik zapisz do `items`. Użytkownik może edytować ręcznie.

Model ładuje się leniwie (po pierwszym wrzuceniu), z paskiem postępu. Model cache'uje się przez service worker → drugi raz bez sieci.

## 5. Silnik sugestii outfitów

`src/outfits.js`. Deterministyczny, rule-based.

Dla każdego presetu stylu (`Boho`, `Y2K`, `Casual`, `Smart Casual`, `Cocktail`, ...):

1. **Filtr kandydatów** — score każdego itemu:
   - `+1.0` jeśli `styleTags` zawiera preset
   - `+0.5` jeśli `userStyleTags` zawiera preset
   - `+0.3` za bliskość `formality` do targetu presetu
   - `+0.2` za zgodność koloru z paletą presetu (soft)
2. **Wymagane sloty** — każdy preset definiuje sloty (np. Casual: `top + bottom + shoes`; Cocktail: `dress + shoes + accessory`; Boho: `top + bottom + outerwear? + shoes + accessory`).
3. **Kombinacje** — szukaj zestawów pokrywających sloty (z zachowaniem limitu max 1 z danej kategorii w słocie).
4. **Walidacja kolorów** — kara za konflikt (np. dwa neonowe elementy w Smart Casual); nagroda za harmonię (analogiczne kolory).
5. **Top 3** z najwyższym score'em → prezentacja. Shuffle = ten sam pipeline z losowym ziarnem.

Tablica presetów (config, łatwo rozszerzalna):

Lista stylów oparta o blog eolsen.pl „Jakie są style ubioru?":

**Klasyczne i współczesne** (4): Elegancki / klasyczny, Casual, Smart casual, Sportowy
**Kreatywne** (6): Minimalizm, Boho, Vintage, Retro, Pin-up, Eklektyzm
**Subkulturowe / epoki** (4): Y2K, Rockowy, Punk, Grunge
**Globalne i etniczne** (3): Streetwear, Glamour, Etno
**Okazjonalne** (1): Cocktail

Razem **18 presetów**. Klucze po angielsku (stabilne), etykiety po polsku.

```js
const PRESETS = {
  // Klasyczne i współczesne
  'classic':        { formality: 0.75, slots: [...], accent: ['white','black','gray','blue','beige'] },
  'casual':         { formality: 0.20, slots: [...], accent: [] },
  'smart-casual':   { formality: 0.55, slots: [...], accent: ['white','blue','gray','black'] },
  'sportowy':       { formality: 0.15, slots: [...], accent: ['black','gray','white','blue','green'] },
  // Kreatywne
  'minimalistyczny':{ formality: 0.40, slots: [...], accent: ['white','black','gray','beige'] },
  'boho':           { formality: 0.25, slots: [...], accent: ['brown','cream','orange','yellow','pink','red'] },
  'vintage':        { formality: 0.45, slots: [...], accent: ['brown','cream','orange','yellow','pink','teal'] },
  'retro':          { formality: 0.45, slots: [...], accent: ['orange','pink','teal','yellow'] },
  'pin-up':         { formality: 0.50, slots: [...], accent: ['red','pink','white','black'] },
  'eklektyzm':      { formality: 0.40, slots: [...], accent: [] },
  // Subkulturowe / epoki
  'y2k':            { formality: 0.30, slots: [...], accent: ['pink','blue','purple','silver','red'] },
  'rockowy':        { formality: 0.40, slots: [...], accent: ['black','gray','red'] },
  'punk':           { formality: 0.30, slots: [...], accent: ['black','red','pink'] },
  'grunge':         { formality: 0.20, slots: [...], accent: ['gray','brown','black','red'] },
  // Globalne i etniczne
  'streetwear':     { formality: 0.20, slots: [...], accent: ['black','white','gray','blue'] },
  'glamour':        { formality: 0.85, slots: [...], accent: ['black','gold','red','purple'] },
  'etno':           { formality: 0.30, slots: [...], accent: ['orange','red','brown','yellow','pink','green'] },
  // Okazjonalne
  'cocktail':       { formality: 0.80, slots: [...], accent: ['black','red','purple','gold'] }
};
```

Każdy preset ma zdefiniowane: `label` (PL), `targetFormality`, `slots` (wymagane i opcjonalne), `accent` (paleta kolorów preferowana). Dodanie nowego stylu = dodanie wpisu do tej tabeli.

## 6. Struktura plików

```
wardrobe-app/
├── docs/SPEC.md
├── index.html
├── package.json
├── vite.config.js
├── public/
│   ├── manifest.json
│   ├── sw.js
│   └── icons/icon-192.png
├── src/
│   ├── main.js                # router + bootstrap
│   ├── db.js                  # IndexedDB wrapper
│   ├── ai.js                  # Transformers.js pipeline
│   ├── urlImport.js
│   ├── outfits.js             # silnik sugestii
│   ├── color.js               # median cut + paleta
│   ├── styles.css
│   └── ui/
│       ├── wardrobe.js
│       ├── addItem.js
│       ├── itemDetail.js
│       ├── suggestions.js
│       └── outfitsList.js
└── README.md
```

## 7. Znane ograniczenia i przyszłe haki

- **Brak sync** — dane giną przy wyczyszczeniu przeglądarki. Przyszły hook: `db.js` ma jedno miejsce trzymające wszystkie store'y → łatwo dodać warstwę Supabase.
- **CORS przy imporcie URL** — część sklepów zablokuje pobranie. Wtedy user dostaje instrukcję "zapisz obraz → wrzuć z telefonu". (Nie używamy żadnego proxy z uwagi na prywatność URL-i użytkownika.)
- **AI tagi są uproszczone** — heurystyki, nie pełna klasyfikacja modowa. Użytkownik może je nadpisać ręcznie.
- **Brak integracji z pogodą** — przyszły hook: `getForecast()` stub.
- **Limit rozmiaru** — IndexedDB ma ~GB miejsca, ale mobilne przeglądarki mogą evictować dane przy niskim storage. Użytkownik powinien eksportować co jakiś czas (TODO: przycisk "Eksportuj JSON+obrazy").
