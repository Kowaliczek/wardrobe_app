// ai.js — local image classification via Transformers.js (MobileNetV2).
// Lazy loads the model on first call. Reports progress via callback.

import { pipeline, env } from '@huggingface/transformers';
import { extractPalette, makeThumbnail, detectPattern, hexToHueName } from './color.js';

// Configure transformers to use local cache + CDN for model weights only (no API).
env.allowLocalModels = true;
env.useBrowserCache = true;
// We only allow models from HF hub (public). User data never leaves the device.
env.remoteHost = 'https://huggingface.co';

const MODEL_ID = 'Xenova/mobilenet_v2';

let classifierPromise = null;
let progressCb = () => {};

export function setProgressCallback(cb) {
  progressCb = typeof cb === 'function' ? cb : () => {};
}

async function getClassifier() {
  if (!classifierPromise) {
    classifierPromise = pipeline('image-classification', MODEL_ID, {
      quantized: true,
      progress_callback: (data) => {
        progressCb({ status: data.status, file: data.file, progress: data.progress });
      }
    });
  }
  return classifierPromise;
}

// Map ImageNet class labels to our wardrobe categories.
// A pragmatic dictionary — not exhaustive, but covers common apparel classes.
const CATEGORY_MAP = {
  // top
  'jersey': 'top', 'T-shirt': 'top', 'shirt': 'top', 'sweater': 'top',
  'sweatshirt': 'top', 'cardigan': 'top', 'pullover': 'top', 'tank top': 'top',
  'blouse': 'top', 'polo': 'top', 'vestment': 'top',
  // bottom
  'jeans': 'bottom', 'trousers': 'bottom', 'shorts': 'bottom', 'miniskirt': 'bottom',
  'skirt': 'bottom', 'swimming trunks': 'bottom', 'leggings': 'bottom',
  // dress
  'dress': 'dress', 'gown': 'dress', 'wedding gown': 'dress',
  // outerwear
  'coat': 'outerwear', 'jacket': 'outerwear', 'cloak': 'outerwear',
  'overcoat': 'outerwear', 'raincoat': 'outerwear', 'poncho': 'outerwear',
  'trench coat': 'outerwear', 'parka': 'outerwear', 'fur coat': 'outerwear',
  'bulletproof vest': 'outerwear',
  // shoes
  'running shoe': 'shoes', 'sneaker': 'shoes', 'loafer': 'shoes',
  'pump': 'shoes', 'heel': 'shoes', 'sandal': 'shoes', 'boot': 'shoes',
  'clog': 'shoes', 'espadrille': 'shoes', 'Oxford': 'shoes',
  // bag
  'handbag': 'bag', 'backpack': 'bag', 'purse': 'bag', 'tote bag': 'bag',
  'duffel bag': 'bag', 'mailbag': 'bag', 'plastic bag': 'bag',
  // accessory
  'scarf': 'accessory', 'cowboy hat': 'accessory', 'bonnet': 'accessory',
  'sombrero': 'accessory', 'feather boa': 'accessory', 'sunglasses': 'accessory',
  'necklace': 'accessory', 'earring': 'accessory', 'bracelet': 'accessory',
  'bow tie': 'accessory', 'necktie': 'accessory', 'glove': 'accessory',
  'mitten': 'accessory', 'umbrella': 'accessory'
};

const SUBCATEGORY_MAP = {
  'jeans': 'jeans',
  'dress': 'dress',
  'gown': 'evening-gown',
  'T-shirt': 't-shirt',
  'shirt': 'shirt',
  'blouse': 'blouse',
  'sweater': 'sweater',
  'cardigan': 'cardigan',
  'running shoe': 'sneakers',
  'sneaker': 'sneakers',
  'pump': 'pumps',
  'heel': 'heels',
  'boot': 'boots',
  'sandal': 'sandals',
  'handbag': 'handbag',
  'backpack': 'backpack',
  'coat': 'coat',
  'jacket': 'jacket',
  'parka': 'parka'
};

// Heuristic formality on a 0..1 scale, derived from category + pattern + color saturation.
function guessFormality(category, pattern) {
  let base;
  switch (category) {
    case 'dress': base = 0.7; break;
    case 'outerwear': base = 0.5; break;
    case 'top': base = 0.4; break;
    case 'bottom': base = 0.4; break;
    case 'shoes': base = 0.4; break;
    case 'bag': base = 0.4; break;
    case 'accessory': base = 0.5; break;
    default: base = 0.4;
  }
  if (pattern === 'bold-pattern') base -= 0.1;
  if (pattern === 'subtle-pattern') base += 0.05;
  if (pattern === 'solid') base += 0.05;
  return Math.max(0, Math.min(1, base));
}

// Heuristic style tags — pragmatic associations. Keys match PRESETS in outfits.js.
function guessStyleTags(category, colorNames, pattern) {
  const tags = new Set();
  const hasWarm = colorNames.some(c => ['red','orange','yellow','brown','pink'].includes(c));
  const hasCool = colorNames.some(c => ['blue','teal','purple','green'].includes(c));
  const hasNeutral = colorNames.some(c => ['black','white','gray','beige','cream'].includes(c));
  const allNeutral = colorNames.length > 0 && colorNames.every(c => ['black','white','gray','beige','cream'].includes(c));
  const bold = pattern === 'bold-pattern';
  const solid = pattern === 'solid';

  // minimalism — ograniczona paleta neutrals + gładka faktura
  if (allNeutral && solid) tags.add('minimalistyczny');
  // boho — ciepłe kolory + wzór
  if (hasWarm && bold) tags.add('boho');
  // vintage — ciepłe + umiarkowany wzór (mniej agresywny niż boho)
  if (hasWarm && pattern === 'patterned') tags.add('vintage');
  // retro — bez konkretnego koloru, ale solid + ciepłe
  if (solid && hasWarm && category !== 'accessory') tags.add('retro');
  // pin-up — czerwień + gładka (np. suk)
  if (colorNames.includes('red') && category === 'dress' && !bold) tags.add('pin-up');
  // Y2K — srebrny / różowy / niebieski + odważny wzór (syntetyczny look)
  if ((colorNames.includes('silver') || colorNames.includes('pink')) && bold) tags.add('y2k');
  // rockowy — czerń + outerwear (kurtka skórzana)
  if (allNeutral && category === 'outerwear') tags.add('rockowy');
  // punk — czerń + czerwień (manifest)
  if (colorNames.includes('black') && colorNames.includes('red')) tags.add('punk');
  // grunge — szarość/brąz + wzór (luźny look lat 90.)
  if (colorNames.some(c => ['gray','brown'].includes(c)) && pattern !== 'solid') tags.add('grunge');
  // streetwear — top + sneakers-friendly palette (czerń/szarość)
  if (category === 'top' && (colorNames.includes('black') || colorNames.includes('gray'))) tags.add('streetwear');
  // glamour — sukienka + czerwony/złoty/fioletowy
  if (category === 'dress' && (colorNames.includes('red') || colorNames.includes('gold') || colorNames.includes('purple'))) tags.add('glamour');
  // etno — dużo kolorów + wzór
  if (bold && colorNames.length >= 2 && (hasWarm || hasCool)) tags.add('etno');
  // klasyczny — gładkie + neutralne
  if (solid && allNeutral) tags.add('classic');
  // smart-casual — gładkie + biały/niebieski
  if (solid && (colorNames.includes('white') || colorNames.includes('blue')) && category !== 'accessory') tags.add('smart-casual');
  // casual — luźne, neutralne (top)
  if (solid && hasNeutral && category === 'top') tags.add('casual');
  // eklektyzm — bold + wiele kolorów (mieszanka)
  if (bold && colorNames.length >= 3) tags.add('eklektyzm');
  // cocktail — formalna sukienka / gładka
  if (category === 'dress' && solid && (colorNames.includes('black') || colorNames.includes('red'))) tags.add('cocktail');

  return Array.from(tags);
}

function urlForBlob(blob) {
  return URL.createObjectURL(blob);
}

export async function classifyImage(blob) {
  const url = urlForBlob(blob);
  try {
    const classifier = await getClassifier();
    const output = await classifier(url, { topk: 5 });

    let category = 'unknown';
    let subcategory = null;
    let confidence = 0;
    for (const item of output) {
      const label = item.label.split(',')[0].trim();
      const mapped = CATEGORY_MAP[label];
      if (mapped) {
        category = mapped;
        subcategory = SUBCATEGORY_MAP[label] || label.toLowerCase().replace(/\s+/g, '-');
        confidence = item.score;
        break;
      }
    }

    const palette = await extractPalette(blob);
    const colorNames = palette.map(hexToHueName);
    const pattern = await detectPattern(blob);
    const styleTags = guessStyleTags(category, colorNames, pattern);
    const formality = guessFormality(category, pattern);

    return {
      category,
      subcategory,
      confidence,
      colors: palette,
      colorNames: Array.from(new Set(colorNames)),
      pattern,
      styleTags,
      formality
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function processNewItem(blob, source, sourceUrl = null) {
  const thumbnailBlob = await makeThumbnail(blob);
  const tags = await classifyImage(blob);
  return {
    imageBlob: blob,
    thumbnailBlob,
    source,
    sourceUrl,
    createdAt: Date.now(),
    favorite: false,
    ...tags
  };
}
