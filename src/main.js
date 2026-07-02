// main.js — entry point, hash router. Service worker intentionally not registered.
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

// Service worker intentionally disabled — app is served from a Docker container,
// not a PWA. The SW cached assets across container restarts and made it look like
// the app was still running.
