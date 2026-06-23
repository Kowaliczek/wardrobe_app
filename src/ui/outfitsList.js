// ui/outfitsList.js — saved outfits.
import { listOutfits, listItems, deleteOutfit } from '../db.js';
import { presetLabel } from '../outfits.js';

export async function renderOutfitsList(root) {
  const outfits = await listOutfits();
  if (!outfits.length) {
    root.innerHTML = `
      <div class="empty">
        <h2>Brak zapisanych stylizacji</h2>
        <p>Przejdź do <a href="#/suggest">Sugestii</a> i zapisz tę, która Ci się spodoba.</p>
      </div>
    `;
    return;
  }
  const allItems = await listItems();
  const byId = new Map(allItems.map(i => [i.id, i]));

  root.innerHTML = `<div id="outfits-host"></div>`;
  const host = root.querySelector('#outfits-host');

  for (const o of outfits) {
    const items = o.itemIds.map(id => byId.get(id)).filter(Boolean);
    if (!items.length) continue;
    const tiles = items.map(it => {
      const url = URL.createObjectURL(it.thumbnailBlob || it.imageBlob);
      return `<div class="item-tile"><img alt=""/><div class="label">${escapeHtml(it.subcategory || it.category)}</div></div>`;
    }).join('');
    const card = document.createElement('div');
    card.className = 'outfit-card';
    card.innerHTML = `
      <h4>${escapeHtml(o.name)}</h4>
      <div class="why">${presetLabel(o.stylePreset)} · ${new Date(o.createdAt).toLocaleDateString('pl-PL')}</div>
      <div class="items">${tiles}</div>
      <div class="row"><button class="danger" data-id="${o.id}">Usuń</button></div>
    `;
    card.querySelectorAll('img').forEach((img, i) => {
      const url = URL.createObjectURL(items[i].thumbnailBlob || items[i].imageBlob);
      img.src = url;
      img.onload = () => URL.revokeObjectURL(url);
    });
    card.querySelector('button').onclick = async () => {
      if (!confirm('Usunąć tę stylizację?')) return;
      await deleteOutfit(o.id);
      renderOutfitsList(root);
    };
    host.appendChild(card);
  }
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
