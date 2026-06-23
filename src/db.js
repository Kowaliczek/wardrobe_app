// db.js — IndexedDB wrapper for wardrobe items + outfits + prefs.
// No remote calls. All data stays in the user's browser.

const DB_NAME = 'wardrobe-db';
const DB_VERSION = 1;

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('items')) {
        const store = db.createObjectStore('items', { keyPath: 'id', autoIncrement: true });
        store.createIndex('category', 'category');
        store.createIndex('favorite', 'favorite');
        store.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains('outfits')) {
        db.createObjectStore('outfits', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('prefs')) {
        db.createObjectStore('prefs', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(storeName, mode = 'readonly') {
  return openDb().then(db => db.transaction(storeName, mode).objectStore(storeName));
}

function asPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// ===== Items =====

export async function addItem(item) {
  const store = await tx('items', 'readwrite');
  return asPromise(store.add(item));
}

export async function putItem(item) {
  const store = await tx('items', 'readwrite');
  return asPromise(store.put(item));
}

export async function getItem(id) {
  const store = await tx('items');
  return asPromise(store.get(id));
}

export async function deleteItem(id) {
  const store = await tx('items', 'readwrite');
  return asPromise(store.delete(id));
}

export async function listItems({ category, favoritesOnly } = {}) {
  const store = await tx('items');
  const all = await asPromise(store.getAll());
  return all
    .filter(it => !category || it.category === category)
    .filter(it => !favoritesOnly || it.favorite)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function countItems() {
  const store = await tx('items');
  return asPromise(store.count());
}

// ===== Outfits =====

export async function saveOutfit(outfit) {
  const store = await tx('outfits', 'readwrite');
  return asPromise(store.add(outfit));
}

export async function listOutfits() {
  const store = await tx('outfits');
  const all = await asPromise(store.getAll());
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteOutfit(id) {
  const store = await tx('outfits', 'readwrite');
  return asPromise(store.delete(id));
}

// ===== Prefs =====

export async function getPref(key, defaultValue = null) {
  const store = await tx('prefs');
  const row = await asPromise(store.get(key));
  return row ? row.value : defaultValue;
}

export async function setPref(key, value) {
  const store = await tx('prefs', 'readwrite');
  return asPromise(store.put({ key, value }));
}
