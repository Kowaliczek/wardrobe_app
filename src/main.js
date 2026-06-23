// main.js — entry point, hash router, service worker registration.
import { renderWardrobe } from './ui/wardrobe.js';
import { renderItemDetail } from './ui/itemDetail.js';
import { renderSuggestions } from './ui/suggestions.js';
import { renderOutfitsList } from './ui/outfitsList.js';

const root = document.getElementById('view');

function setActiveTab(name) {
  document.querySelectorAll('.tabs a').forEach(a => {
    a.classList.toggle('active', a.dataset.tab === name);
  });
}

function route() {
  const hash = location.hash || '#/';
  const match = hash.match(/^#\/(item)\/(\d+)/);
  if (match) {
    setActiveTab('wardrobe');
    renderItemDetail(root, match[2]);
    return;
  }
  if (hash.startsWith('#/suggest')) {
    setActiveTab('suggest');
    renderSuggestions(root);
    return;
  }
  if (hash.startsWith('#/outfits')) {
    setActiveTab('outfits');
    renderOutfitsList(root);
    return;
  }
  setActiveTab('wardrobe');
  renderWardrobe(root);
}

window.addEventListener('hashchange', route);
route();

// Register service worker (only in production-ish environments).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(err => {
      console.warn('SW register failed', err);
    });
  });
}
