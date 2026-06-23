// outfits.js — deterministic rule-based outfit suggestion engine.

// PRESETS — style keys (English, stable) + labels (Polish, based on the eolsen.pl
// blog "Jakie są style ubioru?"). Adding a new preset here automatically makes it
// appear in the Suggestions screen.
const PRESETS = {
  // --- Klasyczne i współczesne ---
  'classic': {
    label: 'Elegancki / klasyczny',
    targetFormality: 0.75,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'outerwear', required: false },
      { name: 'accessory', required: false }
    ],
    accent: ['white', 'black', 'gray', 'blue', 'beige']  // "biel, czerń, beż, granat, szarość"
  },
  casual: {
    label: 'Casual',
    targetFormality: 0.2,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'outerwear', required: false }
    ],
    accent: []
  },
  'smart-casual': {
    label: 'Smart casual',
    targetFormality: 0.55,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'outerwear', required: false },
      { name: 'accessory', required: false }
    ],
    accent: ['white', 'blue', 'gray', 'black']
  },
  sportowy: {
    label: 'Sportowy',
    targetFormality: 0.15,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true }
    ],
    accent: ['black', 'gray', 'white', 'blue', 'green']
  },

  // --- Kreatywne ---
  minimalistyczny: {
    label: 'Minimalizm',
    targetFormality: 0.4,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'outerwear', required: false }
    ],
    accent: ['white', 'black', 'gray', 'beige']  // ograniczona paleta
  },
  boho: {
    label: 'Boho',
    targetFormality: 0.25,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'accessory', required: false },
      { name: 'outerwear', required: false }
    ],
    accent: ['brown', 'cream', 'orange', 'yellow', 'pink', 'red']  // wzory, warstwy
  },
  vintage: {
    label: 'Vintage',
    targetFormality: 0.45,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'accessory', required: false }
    ],
    accent: ['brown', 'cream', 'orange', 'yellow', 'pink', 'teal']  // nostalgia z dekad
  },
  retro: {
    label: 'Retro',
    targetFormality: 0.45,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true }
    ],
    accent: ['orange', 'pink', 'teal', 'yellow']  // barwy dawnych dekad
  },
  'pin-up': {
    label: 'Pin-up',
    targetFormality: 0.5,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'accessory', required: false }
    ],
    accent: ['red', 'pink', 'white', 'black']
  },
  eklektyzm: {
    label: 'Eklektyzm',
    targetFormality: 0.4,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'accessory', required: false },
      { name: 'outerwear', required: false }
    ],
    accent: []  // mieszanka — brak wymuszonej palety
  },

  // --- Subkulturowe / epoki ---
  y2k: {
    label: 'Y2K',
    targetFormality: 0.3,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'bag', required: false },
      { name: 'accessory', required: false }
    ],
    accent: ['pink', 'blue', 'purple', 'silver', 'red']
  },
  rockowy: {
    label: 'Rockowy',
    targetFormality: 0.4,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'outerwear', required: false },  // skórzana kurtka
      { name: 'accessory', required: false }
    ],
    accent: ['black', 'gray', 'red']
  },
  punk: {
    label: 'Punk',
    targetFormality: 0.3,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'outerwear', required: false },
      { name: 'accessory', required: false }
    ],
    accent: ['black', 'red', 'pink']  // agresywne kolory
  },
  grunge: {
    label: 'Grunge',
    targetFormality: 0.2,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'outerwear', required: false }  // flanelowa koszula
    ],
    accent: ['gray', 'brown', 'black', 'red']
  },

  // --- Globalne i etniczne ---
  streetwear: {
    label: 'Streetwear',
    targetFormality: 0.2,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'accessory', required: false }
    ],
    accent: ['black', 'white', 'gray', 'blue']
  },
  glamour: {
    label: 'Glamour',
    targetFormality: 0.85,
    slots: [
      { name: 'dress', required: false },
      { name: 'top', required: true },
      { name: 'bottom', required: false },
      { name: 'shoes', required: true },
      { name: 'accessory', required: false }
    ],
    accent: ['black', 'gold', 'red', 'purple']  // blask, satyna, cekiny
  },
  etno: {
    label: 'Etno',
    targetFormality: 0.3,
    slots: [
      { name: 'top', required: true },
      { name: 'bottom', required: true },
      { name: 'shoes', required: true },
      { name: 'accessory', required: false }
    ],
    accent: ['orange', 'red', 'brown', 'yellow', 'pink', 'green']
  },

  // --- Koktajlowy (zostawiony z oryginału — pasuje do "Glamour" ale lżejszy) ---
  cocktail: {
    label: 'Cocktail',
    targetFormality: 0.8,
    slots: [
      { name: 'dress', required: false },     // optional: full dress replaces top+bottom
      { name: 'top', required: true },
      { name: 'bottom', required: false },
      { name: 'shoes', required: true },
      { name: 'accessory', required: false }
    ],
    accent: ['black', 'red', 'purple', 'gold']
  }
};

export const PRESET_KEYS = Object.keys(PRESETS);

export function presetLabel(key) {
  return PRESETS[key]?.label ?? key;
}

function itemScoreForPreset(item, presetKey, preset) {
  let score = 0;
  if (item.styleTags?.includes(presetKey)) score += 1.0;
  if (item.userStyleTags?.includes(presetKey)) score += 0.5;
  const fDelta = Math.abs((item.formality ?? 0.4) - preset.targetFormality);
  score += Math.max(0, 0.3 - fDelta);
  if (preset.accent.length > 0) {
    const itemColors = item.colorNames ?? [];
    const hit = itemColors.some(c => preset.accent.includes(c));
    if (hit) score += 0.2;
  }
  if (item.pattern === 'bold-pattern' && presetKey === 'boho') score += 0.15;
  if (item.pattern === 'solid' && presetKey === 'cocktail') score += 0.15;
  if (item.pattern === 'bold-pattern' && presetKey === 'smart-casual') score -= 0.1;
  return score;
}

function pickTopN(items, n) {
  return [...items].sort((a, b) => b._score - a._score).slice(0, n);
}

function colorHarmonyBonus(colorsA, colorsB) {
  // crude: -1 if highly contrasting accents, +0.2 if both neutral, 0 otherwise
  if (!colorsA || !colorsB) return 0;
  const neutrals = new Set(['black', 'white', 'gray', 'beige', 'cream']);
  const aNeut = colorsA.every(c => neutrals.has(c));
  const bNeut = colorsB.every(c => neutrals.has(c));
  if (aNeut || bNeut) return 0.2;
  // Both colorful — small penalty if too many hues
  const unique = new Set([...colorsA, ...colorsB]);
  if (unique.size > 4) return -0.2;
  return 0;
}

function comboScore(items, presetKey) {
  let score = items.reduce((s, it) => s + (it._score ?? 0), 0);
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      score += colorHarmonyBonus(items[i].colorNames, items[j].colorNames);
    }
  }
  return score;
}

function combinationKey(items) {
  return items.map(i => i.id).sort((a, b) => a - b).join('-');
}

// Generate outfit candidates for a preset.
// Returns up to `limit` outfits, each is an array of items.
export function suggestOutfits(items, presetKey, limit = 3, seed = 0) {
  const preset = PRESETS[presetKey];
  if (!preset) throw new Error(`Unknown preset: ${presetKey}`);

  const required = preset.slots.filter(s => s.required).map(s => s.name);
  const optional = preset.slots.filter(s => !s.required).map(s => s.name);

  // Score every item once per preset
  const scored = items.map(it => ({ ...it, _score: itemScoreForPreset(it, presetKey, preset) }));
  const byCategory = {};
  for (const it of scored) {
    (byCategory[it.category] ||= []).push(it);
  }

  // For dresses in cocktail: try outfits that are just a dress + shoes + accessory.
  const candidates = [];
  const seen = new Set();

  function pushIfNew(items) {
    if (items.length === 0) return;
    const key = combinationKey(items);
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(items);
  }

  // Strategy 1: if preset can use a dress in place of top+bottom (cocktail)
  if (presetKey === 'cocktail' && byCategory.dress && byCategory.dress.length) {
    const tops = pickTopN(byCategory.dress, 5);
    const shoes = pickTopN(byCategory.shoes ?? [], 5);
    const acc = pickTopN(byCategory.accessory ?? [], 5);
    for (const d of tops) {
      for (const s of shoes.length ? shoes : [{ id: null, _score: 0 }]) {
        for (const a of acc) {
          pushIfNew([d, s, a].filter(x => x.id != null));
        }
        pushIfNew([d, s].filter(x => x.id != null));
      }
    }
  }

  // Strategy 2: required slot filling (top + bottom + shoes + optionals)
  function cartesian(slots, acc, idx) {
    if (idx === slots.length) {
      pushIfNew([...acc]);
      return;
    }
    const slotName = slots[idx];
    const pool = (byCategory[slotName] ?? []).slice().sort((a, b) => b._score - a._score);
    // Use top-K per slot to avoid explosion
    const K = Math.min(6, Math.max(2, Math.ceil(limit * 2)));
    const slice = pool.slice(0, K);
    if (slice.length === 0) {
      // skip slot if nothing available
      cartesian(slots, acc, idx + 1);
      return;
    }
    for (const it of slice) {
      cartesian(slots, [...acc, it], idx + 1);
    }
  }

  cartesian(required, [], 0);
  // Add one optional item to candidates
  const filledCandidates = candidates.map(c => {
    if (optional.length === 0) return c;
    const usedCats = new Set(c.map(i => i.category));
    const optPicks = [];
    for (const o of optional) {
      if (usedCats.has(o)) continue;
      const pool = byCategory[o];
      if (pool && pool.length) optPicks.push(pool.sort((a, b) => b._score - a._score)[0]);
    }
    return [...c, ...optPicks];
  });

  // Score and rank
  const ranked = filledCandidates
    .map(items => ({ items, score: comboScore(items, presetKey) }))
    .sort((a, b) => b.score - a.score);

  // Apply a small deterministic shuffle for the seed slot
  const rng = mulberry32(seed);
  for (let i = ranked.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ranked[i], ranked[j]] = [ranked[j], ranked[i]];
  }

  // Take top-N distinct
  const out = [];
  const outSeen = new Set();
  for (const c of ranked) {
    const k = combinationKey(c.items);
    if (outSeen.has(k)) continue;
    outSeen.add(k);
    out.push(c.items);
    if (out.length >= limit) break;
  }
  return out;
}

function mulberry32(a) {
  return function () {
    let t = (a += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function explainWhy(items, presetKey) {
  const preset = PRESETS[presetKey];
  const tags = items.flatMap(i => i.styleTags ?? []);
  const tagCount = {};
  for (const t of tags) tagCount[t] = (tagCount[t] || 0) + 1;
  const top = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
  if (top.length === 0) return `Neutralny zestaw w stylu ${preset.label}`;
  return `Pasuje do ${preset.label}: ${top.join(', ')}`;
}
