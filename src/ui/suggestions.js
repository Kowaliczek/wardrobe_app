// ui/suggestions.js — pick a style preset, see 3 outfit suggestions.
import { listItems, saveOutfit } from '../db.js';
import { suggestOutfits, presetLabel, PRESET_KEYS, explainWhy } from '../outfits.js';

let currentPreset = PRESET_KEYS[0] ?? 'casual';
let seed = 0;

export async function renderSuggestions(root) {
  root.innerHTML = `
    <h2 style="margin: 0 0 8px">Sugestie stylizacji</h2>
    <p style="color: var(--muted); margin: 0 0 12px; font-size: 13px">
      ${PRESET_KEYS.length} stylów do wyboru — aplikacja dobierze 3 zestawy z Twojej garderoby (lokalnie, bez wysyłania danych).
    </p>
    <div class="preset-picker" id="presets"></div>
    <button id="shuffle" class="ghost" style="width:100%; margin-bottom:12px;">🎲 Daj inne propozycje</button>
    <div id="outfits-host"></div>
  `;

  const picker = root.querySelector('#presets');
  for (const key of PRESET_KEYS) {
    const btn = document.createElement('button');
    btn.textContent = presetLabel(key);
    btn.dataset.key = key;
    if (key === currentPreset) btn.classList.add('active');
    btn.onclick = () => {
      currentPreset = key;
      seed = 0;
      picker.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
      refresh();
    };
    picker.appendChild(btn);
  }

  root.querySelector('#shuffle').onclick = () => { seed = Math.floor(Math.random() * 1e9); refresh(); };

  await refresh();
}

async function refresh() {
  const host = document.getElementById('outfits-host');
  const items = await listItems();
  if (items.length < 2) {
    host.innerHTML = `
      <div class="empty">
        <h2>Za mało ubrań</h2>
        <p>Dodaj przynajmniej 2 elementy, żeby zobaczyć sugestie.</p>
        <p><a href="#/">← Wróć do garderoby</a></p>
      </div>
    `;
    return;
  }
  const outfits = suggestOutfits(items, currentPreset, 3, seed);
  if (!outfits.length) {
    host.innerHTML = `
      <div class="empty">
        <h2>Brak pasujących zestawów</h2>
        <p>Dla stylu "${presetLabel(currentPreset)}" nie udało się dobrać ubrań. Spróbuj innego stylu albo dodaj więcej elementów.</p>
      </div>
    `;
    return;
  }
  host.innerHTML = '';
  outfits.forEach((items, idx) => {
    const card = document.createElement('div');
    card.className = 'outfit-card';
    const tiles = items.map(it => {
      // No object URL created in the template — it's created after the DOM nodes exist,
      // so we never leak a URL we forgot to revoke.
      return `
        <div class="item-tile">
          <img alt="${escapeHtml(it.subcategory || it.category)}" data-img-pending="1" />
          <div class="label">${escapeHtml(it.subcategory || it.category)}</div>
        </div>
      `;
    }).join('');
    card.innerHTML = `
      <h4>Propozycja ${idx + 1}</h4>
      <div class="why">${escapeHtml(explainWhy(items, currentPreset))}</div>
      <div class="items">${tiles}</div>
      <div class="row">
        <button data-act="save">💾 Zapisz</button>
        <button data-act="shuffle" class="ghost">↻ Zmień</button>
      </div>
    `;
    card.querySelectorAll('img').forEach((img, i) => {
      const it = items[i];
      const url = URL.createObjectURL(it.thumbnailBlob || it.imageBlob);
      img.src = url;
      img.onload = () => URL.revokeObjectURL(url);
    });
    card.querySelector('[data-act="save"]').onclick = async () => {
      await saveOutfit({
        name: `${presetLabel(currentPreset)} #${idx + 1}`,
        stylePreset: currentPreset,
        itemIds: items.map(i => i.id),
        createdAt: Date.now()
      });
      flash('Zapisano stylizację');
    };
    card.querySelector('[data-act="shuffle"]').onclick = () => { seed = Math.floor(Math.random() * 1e9); refresh(); };
    host.appendChild(card);
  });
}

function flash(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(flash._t);
  flash._t = setTimeout(() => { t.hidden = true; }, 1800);
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
