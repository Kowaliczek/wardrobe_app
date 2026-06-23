// color.js — extract dominant colors from an image (median cut, k=3) + helpers.
// Pure functions, no external deps.

export async function extractPalette(blob, k = 3, sampleSize = 224) {
  const img = await blobToImage(blob);
  const canvas = document.createElement('canvas');
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
  const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

  // Collect pixels (skip near-transparent)
  const pixels = [];
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 128) continue;
    pixels.push([data[i], data[i + 1], data[i + 2]]);
  }
  if (pixels.length === 0) return ['#cccccc'];

  // Bucket each pixel into nearest centroid, recompute centroid, iterate.
  let centroids = initCentroids(pixels, k);
  for (let iter = 0; iter < 8; iter++) {
    const buckets = centroids.map(() => []);
    for (const p of pixels) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = distSq(p, centroids[c]);
        if (d < bestD) { bestD = d; best = c; }
      }
      buckets[best].push(p);
    }
    let changed = false;
    for (let c = 0; c < centroids.length; c++) {
      if (buckets[c].length === 0) continue;
      const next = average(buckets[c]);
      if (distSq(next, centroids[c]) > 1) {
        centroids[c] = next;
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Sort by cluster size (descending) to get dominant first.
  const sizes = centroids.map((cent, i) => {
    let s = 0;
    for (const p of pixels) {
      let bestD = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = distSq(p, centroids[c]);
        if (d < bestD) bestD = d;
      }
      s += bestD;
    }
    return { idx: i, score: s };
  });
  sizes.sort((a, b) => a.score - b.score);
  return sizes.map(s => rgbToHex(centroids[s.idx]));
}

function initCentroids(pixels, k) {
  // Deterministic: take evenly spaced samples as initial seeds.
  const step = Math.max(1, Math.floor(pixels.length / k));
  const out = [];
  for (let i = 0; i < k; i++) {
    out.push(pixels[Math.min(pixels.length - 1, i * step)]);
  }
  return out;
}

function average(pixels) {
  let r = 0, g = 0, b = 0;
  for (const p of pixels) { r += p[0]; g += p[1]; b += p[2]; }
  return [Math.round(r / pixels.length), Math.round(g / pixels.length), Math.round(b / pixels.length)];
}

function distSq(a, b) {
  const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

export async function makeThumbnail(blob, size = 256) {
  const img = await blobToImage(blob);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  // Cover-fit
  const ratio = Math.max(size / img.width, size / img.height);
  const w = img.width * ratio;
  const h = img.height * ratio;
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
}

function blobToImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

// Hue bucket → friendly color name (used for AI tags + outfit harmony).
export function hexToHueName(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const v = max / 255;
  const s = max === 0 ? 0 : (max - min) / max;
  if (s < 0.1) {
    if (v < 0.25) return 'black';
    if (v > 0.85) return 'white';
    return 'gray';
  }
  const h = (() => {
    const d = max - min;
    if (max === r) return ((g - b) / d + (g < b ? 6 : 0)) / 6;
    if (max === g) return ((b - r) / d + 2) / 6;
    return ((r - g) / d + 4) / 6;
  })();
  const hueDeg = h * 360;
  if (hueDeg < 20 || hueDeg >= 340) return 'red';
  if (hueDeg < 50) return 'orange';
  if (hueDeg < 75) return 'yellow';
  if (hueDeg < 165) return 'green';
  if (hueDeg < 200) return 'teal';
  if (hueDeg < 250) return 'blue';
  if (hueDeg < 290) return 'purple';
  if (hueDeg < 340) return 'pink';
  return 'brown';
}

// Detect simple pattern (solid vs patterned) from pixel variance.
export async function detectPattern(blob) {
  const img = await blobToImage(blob);
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, 64, 64);
  const data = ctx.getImageData(0, 0, 64, 64).data;
  // Compute average neighbor difference
  let total = 0, count = 0;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 63; x++) {
      const i = (y * 64 + x) * 4;
      const j = (y * 64 + x + 1) * 4;
      total += Math.abs(data[i] - data[j]) + Math.abs(data[i + 1] - data[j + 1]) + Math.abs(data[i + 2] - data[j + 2]);
      count++;
    }
  }
  const avg = total / count;
  if (avg < 12) return 'solid';
  if (avg < 25) return 'subtle-pattern';
  if (avg < 45) return 'patterned';
  return 'bold-pattern';
}
