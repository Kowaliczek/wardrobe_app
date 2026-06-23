// ui/wardrobe.js — gallery view of all items + filters + add buttons.
import { listItems, countItems } from '../db.js';
import { openAddModal } from './addItem.js';

let currentCategory = null;
let favoritesOnly = false;

export async function renderWardrobe(root) {
  root.innerHTML = `
    <div class="actions-row">
      <button id="add-camera">📷 Aparat / galeria</button>
      <button id="add-url" class="ghost">🔗 Dodaj z linku</button>
    </div>
    <div class="filters" id="filters">
      <button data-cat="" class="${!currentCategory ? 'active' : ''}">Wszystkie</button>
      <button data-cat="top" class="${currentCategory === 'top' ? 'active' : ''}">Góra</button>
      <button data-cat="bottom" class="${currentCategory === 'bottom' ? 'active' : ''}">Dół</button>
      <button data-cat="dress" class="${currentCategory === 'dress' ? 'active' : ''}">Sukienki</button>
      <button data-cat="outerwear" class="${currentCategory === 'outerwear' ? 'active' : ''}">Okrycia</button>
      <button data-cat="shoes" class="${currentCategory === 'shoes' ? 'active' : ''}">Buty</button>
      <button data-cat="bag" class="${currentCategory === 'bag' ? 'active' : ''}">Torby</button>
      <button data-cat="accessory" class="${currentCategory === 'accessory' ? 'active' : ''}">Akcesoria</button>
      <button id="fav-filter" class="${favoritesOnly ? 'active' : ''}">★ Ulubione</button>
    </div>
    <div id="grid-host"></div>
  `;

  document.getElementById('add-camera').onclick = () => triggerCamera();
  document.getElementById('add-url').onclick = () => openAddModal(root);
  document.getElementById('fav-filter').onclick = (e) => {
    favoritesOnly = !favoritesOnly;
    e.currentTarget.classList.toggle('active', favoritesOnly);
    refreshGrid();
  };
  root.querySelectorAll('#filters button[data-cat]').forEach(btn => {
    btn.onclick = () => {
      currentCategory = btn.dataset.cat || null;
      root.querySelectorAll('#filters button[data-cat]').forEach(b => b.classList.toggle('active', b === btn));
      refreshGrid();
    };
  });

  await refreshGrid();
}

async function refreshGrid() {
  const host = document.getElementById('grid-host');
  const items = await listItems({ category: currentCategory, favoritesOnly });
  if (!items.length) {
    host.innerHTML = `
      <div class="empty">
        <h2>Twoja garderoba jest pusta</h2>
        <p>Dodaj pierwsze ubranie aparatem, z galerii, albo wklej link z sieci.</p>
      </div>
    `;
    return;
  }
  host.innerHTML = '<div class="grid"></div>';
  const grid = host.firstElementChild;
  for (const it of items) {
    const card = document.createElement('div');
    card.className = 'card';
    const url = URL.createObjectURL(it.thumbnailBlob || it.imageBlob);
    const swatches = (it.colors || []).slice(0, 3).map(c => `<span style="background:${c}"></span>`).join('');
    card.innerHTML = `
      <img loading="lazy" alt="${escapeHtml(it.subcategory || it.category)}" />
      <span class="badge">${escapeHtml(it.subcategory || it.category || '?')}</span>
      <div class="swatches">${swatches}</div>
      <div class="meta">${it.favorite ? '★ ' : ''}${escapeHtml(it.subcategory || it.category || '')}</div>
    `;
    card.querySelector('img').src = url;
    card.onclick = () => { location.hash = `#/item/${it.id}`; URL.revokeObjectURL(url); };
    grid.appendChild(card);
    // Revoke later when image actually loaded
    card.querySelector('img').onload = () => URL.revokeObjectURL(url);
  }
}

function triggerCamera() {
  const input = document.getElementById('file-input');
  input.value = '';
  input.onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { processNewItem } = await import('../ai.js');
    const { addItem } = await import('../db.js');
    const { showProgress } = await import('./addItem.js');
    const stop = showProgress('Analizuję zdjęcie… może potrwać kilka sekund przy pierwszym użyciu.');
    try {
      const item = await processNewItem(file, 'camera');
      await addItem(item);
      stop();
      flash('Dodano do garderoby');
      const root = document.getElementById('view');
      renderWardrobe(root);
    } catch (err) {
      stop();
      flash('Nie udało się dodać: ' + err.message, true);
    }
  };
  input.click();
}

function flash(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.toggle('err', isError);
  t.hidden = false;
  clearTimeout(flash._t);
  flash._t = setTimeout(() => { t.hidden = true; }, 2500);
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
