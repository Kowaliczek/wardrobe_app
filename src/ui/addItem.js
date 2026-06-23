// ui/addItem.js — modal for URL import + progress overlay for AI work.
import { importFromUrl, CORSBlockedError, corsBlockedMessage } from '../urlImport.js';
import { processNewItem } from '../ai.js';
import { addItem } from '../db.js';

export function openAddModal(root) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `
    <div class="modal">
      <h3>Dodaj z linku</h3>
      <p style="color:var(--muted); font-size:13px; margin: 4px 0 12px">
        Wklej adres URL obrazka. Jeśli strona blokuje pobieranie, poprosimy Cię o ręczne zapisanie pliku.
      </p>
      <input type="url" id="url-input" placeholder="https://example.com/zdjecie.jpg" />
      <div class="row">
        <button id="url-cancel" class="ghost">Anuluj</button>
        <button id="url-import">Pobierz</button>
      </div>
      <div id="url-progress" hidden style="margin-top: 12px;">
        <span class="spinner"></span> <span id="url-progress-label">Pobieram…</span>
        <div class="progress"><div id="url-progress-bar" style="width:0%"></div></div>
      </div>
      <pre id="url-error" hidden style="white-space:pre-wrap; font-size:12px; color: var(--danger); margin-top: 12px;"></pre>
    </div>
  `;
  document.body.appendChild(back);

  const close = () => back.remove();
  back.querySelector('#url-cancel').onclick = close;
  back.addEventListener('click', (e) => { if (e.target === back) close(); });

  back.querySelector('#url-import').onclick = async () => {
    const input = back.querySelector('#url-input');
    const url = input.value;
    const progress = back.querySelector('#url-progress');
    const label = back.querySelector('#url-progress-label');
    const bar = back.querySelector('#url-progress-bar');
    const errBox = back.querySelector('#url-error');
    errBox.hidden = true;
    progress.hidden = false;
    label.textContent = 'Pobieram obraz…';
    bar.style.width = '10%';

    try {
      const { blob, sourceUrl } = await importFromUrl(url);
      bar.style.width = '40%';
      label.textContent = 'Analizuję zdjęcie…';
      const stop = showProgress('AI analizuje ubranie…');
      const item = await processNewItem(blob, 'url', sourceUrl);
      stop();
      bar.style.width = '90%';
      label.textContent = 'Zapisuję…';
      await addItem(item);
      bar.style.width = '100%';
      close();
      location.hash = '#/';
      // re-render via hashchange
      setTimeout(() => window.dispatchEvent(new HashChangeEvent('hashchange')), 50);
    } catch (err) {
      progress.hidden = true;
      errBox.hidden = false;
      if (err instanceof CORSBlockedError) {
        errBox.textContent = corsBlockedMessage(err.url);
      } else {
        errBox.textContent = 'Błąd: ' + (err.message || err);
      }
    }
  };
}

export function showProgress(message) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `
    <div class="modal" style="text-align:center;">
      <span class="spinner" style="width:32px; height:32px; border-width:3px;"></span>
      <p id="prog-msg" style="margin: 12px 0 4px">${message || 'Pracuję…'}</p>
      <div class="progress" style="margin-top:8px"><div id="prog-bar" style="width:5%"></div></div>
    </div>
  `;
  document.body.appendChild(back);

  let stopped = false;
  // Lazy import of ai.js just to wire progress callback without circular dep at top level.
  import('../ai.js').then(mod => {
    if (stopped) return;
    mod.setProgressCallback((data) => {
      if (data.status === 'progress' && typeof data.progress === 'number') {
        back.querySelector('#prog-bar').style.width = `${Math.round(data.progress)}%`;
      } else if (data.status === 'done') {
        back.querySelector('#prog-bar').style.width = '100%';
        back.querySelector('#prog-msg').textContent = 'Analiza gotowa, zapisuję…';
      }
    });
  });

  return () => { stopped = true; back.remove(); };
}
