# AGENTS.md

Operational guide for agentic coding assistants working in this repository.

## Project overview

Local-only wardrobe app. 100% client-side: no backend, no accounts. Photos,
metadata, and AI inference stay in the user's browser (IndexedDB + Transformers.js
+ MobileNetV2 in a Web Worker). Public `dist/` build is served by nginx from a
Docker container (`http://localhost:8080`). **No service worker** — the app is
not a PWA, it doesn't run offline, and `docker compose down` is expected to
break the page.

The README and `docs/SPEC.md` are the source of truth for product scope and the
18 supported style presets (Polish labels, English stable keys). When touching
suggestion logic, keep `PRESETS` keys in `src/outfits.js` and the `STYLES` array
in `src/ui/itemDetail.js` in lockstep.

## Build / run / preview

Package manager: `npm` (lockfile is `package-lock.json`). Node modules already
installed in `node_modules/`. Build tool: **Vite 5** (ESM, target `es2020`).
`@huggingface/transformers` is split into its own manual chunk.

```bash
npm install              # one-time / after dep changes
npm run dev              # vite dev server, http://localhost:5173
npm run build            # production bundle -> dist/
npm run preview          # serve the build on http://localhost:4173
```

There is **no test runner, no linter, no typechecker, no formatter** wired up.
`package.json` exposes only `dev`, `build`, `preview`. Don't invent scripts.
For quick syntax sanity, run `npm run build` — Vite will surface parse errors.

## Tests

There are **no automated tests** in this repo. The `outfits.js` suggestion
engine is a pure function (`suggestOutfits(items, presetKey, limit, seed)`)
and is the most testable module if you want to add tests. Manual smoke test
is `npm run dev` + add a few items + open the "Sugestie" tab.

## Code style

### Language & modules

- Plain ES modules (`"type": "module"` in `package.json`). Always `import` /
  `export`, never `require`.
- File extensions in imports: omit `.js` (Vite resolves them).
- Path style: relative paths for siblings (`./db.js`), parent (`../outfits.js`).
- Use **dynamic `import()`** to break cycles (see `ui/wardrobe.js` triggering
  `import('../ai.js')` from a click handler). Don't introduce top-level cycles.

### Naming

- Functions and variables: `camelCase` (`renderWardrobe`, `currentCategory`).
- Constants: `UPPER_SNAKE` for true module constants (`PRESETS`, `MODEL_ID`,
  `DB_NAME`, `CATEGORY_MAP`). Locally-derived lookup tables inside functions
  are fine as `camelCase` (`byCategory`, `required`).
- CSS classes: `kebab-case` (`.actions-row`, `.preset-picker`, `.item-tile`).
- File names: `camelCase.js` for app modules (`color.js`, `outfits.js`),
  `lowercase.js` for utils (`db.js`, `ai.js`).
- Style preset keys: **English, stable** (e.g. `'smart-casual'`, `'y2k'`). Their
  UI labels are Polish (`presetLabel(key)`). Never change a key without
  migrating stored `outfit.stylePreset` values.

### Formatting

- 2-space indent, single quotes, semicolons, trailing commas where ES allows
  (matches existing files).
- One blank line between top-level `import` block and code.
- Template literals for any string with interpolation; concatenate only for
  short fixed strings.
- Prefer `const`; use `let` only on reassignment. Never `var`.

### Comments

- Keep the existing one-line header comment at the top of each module
  (`// db.js — IndexedDB wrapper for wardrobe items + outfits + prefs.`).
- Inline comments are sparse and explain *why*, not *what* — match that
  density. Don't add JSDoc or block comments.
- Polish comments are fine in this codebase (e.g. `// minimalism — ograniczona
  paleta neutrals + gładka faktura`) — keep style-key heuristics commented in
  Polish if the surrounding code is.

### Types & shapes

- No TypeScript. Types are implicit; the contract is the return value.
- When defining a new item shape, mirror the fields in `processNewItem` in
  `src/ai.js` (`imageBlob`, `thumbnailBlob`, `source`, `sourceUrl`, `createdAt`,
  `favorite`, `category`, `subcategory`, `colors`, `colorNames`, `pattern`,
  `styleTags`, `formality`).
- Item-level user overrides use the `user*` prefix (`userCategory`,
  `userStyleTags`, `userNotes`) and are preferred over AI guesses at read time.

### DOM / rendering

- Each `src/ui/*.js` module exports a single `async function renderXxx(root)`
  that replaces `root.innerHTML` and then wires event listeners on the new
  nodes. No virtual DOM, no framework.
- Modal/overlay pattern: create a `<div class="modal-back">` in
  `document.body`, append it, return a `close` function or `stop` callback.
  See `openAddModal` and `showProgress` in `ui/addItem.js`.
- Always revoke `URL.createObjectURL` after the image's `onload` fires
  (or in a `finally` block when an `Image` errors out — see
  `blobToImage` in `color.js`). Leaked object URLs are a known footgun here.
- Escape any user/AI-derived string before interpolating into HTML with the
  small `escapeHtml` helper — copy it from `ui/wardrobe.js` / `ui/suggestions.js`
  / `ui/itemDetail.js` / `ui/outfitsList.js` (it's already duplicated four
  times; if you add a fifth, consider extracting).

### Error handling

- For async user-facing operations (import, AI classify, save), wrap in
  `try / catch`, surface a flash toast or error `<pre>`, and never let an
  unhandled rejection bubble to the console silently. See
  `triggerCamera` in `ui/wardrobe.js` and the import button in `ui/addItem.js`.
- Use Polish error messages (this app's UI is Polish). Keep technical details
  terse: `'Nie udało się dodać: ' + err.message`.
- Define custom `Error` subclasses for distinct failure modes when the caller
  branches on them — see `CORSBlockedError` in `urlImport.js`.
- The `importFromUrl` flow is the reference for "validate then throw" patterns:
  empty input → `'Pusty URL'`, bad protocol → `'Tylko http/https'`,
  non-image content-type → typed error message.

### Privacy invariants (do not break)

- **No third-party proxy** for image URL import. `urlImport.js` does a direct
  `fetch` with `mode: 'cors'`; if CORS blocks it, surface the
  `corsBlockedMessage` instructions. Don't add server-side fallbacks.
- **Model weights only** come from `huggingface.co` (see `env.remoteHost` in
  `src/ai.js`). User photos must never leave the device — don't add analytics,
  beacons, or remote logging.
- Service worker registration in `src/main.js` is intentionally **disabled**.
  The app is served from a Docker container, not a PWA. A SW caches assets
  across container restarts and makes it look like the app is still running
  after `docker compose down`. Don't re-add it.

### State and storage

- Single IndexedDB: `wardrobe-db` v1, stores `items`, `outfits`, `prefs`.
  Schema lives in `openDb()`'s `onupgradeneeded`. Bump `DB_VERSION` and
  add an `if (oldVersion < N)` branch if you change the shape.
- Wrap every IDB request in `asPromise(req)` to keep call sites `async`.
- For module-level singletons that lazily initialize (DB connection, AI
  pipeline), use the cached-promise pattern (`dbPromise`, `classifierPromise`)
  rather than a synchronous global.

## File layout

```
src/
  main.js          entry, hash router, SW registration
  db.js            IndexedDB wrapper (items / outfits / prefs)
  ai.js            Transformers.js pipeline + ImageNet -> wardrobe mapping
  color.js         palette extraction, thumbnail, pattern detection
  outfits.js       PRESETS + suggestOutfits() + explainWhy()
  urlImport.js     fetch-based URL import, CORSBlockedError
  styles.css       all styling
  ui/              one render* module per screen
public/            manifest.json, icons/ (manifest kept for future PWA use)
docs/              SPEC.md, VERIFIER_REPORT.md
```

## Things to watch out for

- The `outfits.js` suggestion engine is recursive and can explode combinatorially
  with large wardrobes. The `K = Math.min(6, Math.max(2, ...))` slice per slot
  is intentional — keep it. Don't try to "improve" by removing the cap.
- `mulberry32` is the deterministic shuffle used for the seed slot of
  `suggestOutfits`. Don't replace with `Math.random()` — it makes the
  "🎲 Daj inne propozycje" button feel broken (same suggestions on every
  click for a given seed).
- `index.html` and the build emit `base: './'` (relative paths) so the PWA
  works when served from any subpath. Don't switch to absolute `/`.
- Don't re-introduce a service worker — see the privacy invariant above.
  The current build has no offline mode and that is intentional.
