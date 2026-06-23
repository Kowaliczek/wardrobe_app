// ui/itemDetail.js — view & edit a single wardrobe item.
import { getItem, putItem, deleteItem } from '../db.js';

const CATS = ['top','bottom','dress','outerwear','shoes','bag','accessory','unknown'];
// Style keys MUST match PRESETS in outfits.js.
const STYLES = [
  // klasyczne i współczesne
  'classic','casual','smart-casual','sportowy',
  // kreatywne
  'minimalistyczny','boho','vintage','retro','pin-up','eklektyzm',
  // subkulturowe / epoki
  'y2k','rockowy','punk','grunge',
  // globalne i etniczne
  'streetwear','glamour','etno',
  // okazjonalne
  'cocktail'
];

export async function renderItemDetail(root, id) {
  const item = await getItem(Number(id));
  if (!item) {
    root.innerHTML = `<div class="empty"><h2>Nie znaleziono ubrania</h2><p><a href="#/">Wróć do garderoby</a></p></div>`;
    return;
  }
  const imgUrl = URL.createObjectURL(item.imageBlob);
  root.innerHTML = `
    <div class="item-detail">
      <img alt="ubranie" />
      <div class="info">
        <div class="tag-row">
          <span class="tag">${item.source}${item.sourceUrl ? ' · link' : ''}</span>
          ${item.favorite ? '<span class="tag">★ ulubione</span>' : ''}
        </div>
        <label>Kategoria
          <select id="cat">
            ${CATS.map(c => `<option value="${c}" ${c === (item.userCategory || item.category) ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </label>
        <label>Podkategoria
          <input id="subcat" type="text" value="${escapeHtml(item.subcategory || '')}" />
        </label>
        <label>Twoje tagi stylu (trzymaj Ctrl/Cmd)
          <select id="styles" multiple size="4">
            ${STYLES.map(s => `<option value="${s}" ${(item.userStyleTags || item.styleTags || []).includes(s) ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </label>
        <label>Notatka
          <textarea id="note" rows="2">${escapeHtml(item.userNotes || '')}</textarea>
        </label>
        <div class="actions-row">
          <button id="save">Zapisz zmiany</button>
          <button id="fav" class="ghost">${item.favorite ? '★ Usuń z ulubionych' : '☆ Dodaj do ulubionych'}</button>
        </div>
        <button id="del" class="danger" style="width:100%">Usuń z garderoby</button>
      </div>
    </div>
  `;
  root.querySelector('img').src = imgUrl;
  root.querySelector('img').onload = () => URL.revokeObjectURL(imgUrl);

  root.querySelector('#save').onclick = async () => {
    item.userCategory = root.querySelector('#cat').value;
    item.subcategory = root.querySelector('#subcat').value;
    item.userStyleTags = Array.from(root.querySelector('#styles').selectedOptions).map(o => o.value);
    item.userNotes = root.querySelector('#note').value;
    await putItem(item);
    flash('Zapisano');
    setTimeout(() => location.hash = '#/', 200);
  };

  root.querySelector('#fav').onclick = async () => {
    item.favorite = !item.favorite;
    await putItem(item);
    renderItemDetail(root, id);
  };

  root.querySelector('#del').onclick = async () => {
    if (!confirm('Na pewno usunąć to ubranie?')) return;
    await deleteItem(item.id);
    flash('Usunięto');
    location.hash = '#/';
  };
}

function flash(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(flash._t);
  flash._t = setTimeout(() => { t.hidden = true; }, 1500);
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
