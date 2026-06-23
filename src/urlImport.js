// urlImport.js — fetch an image from a user-pasted URL.
// Privacy rule: never proxy the URL through a third party. If CORS blocks
// the fetch, surface a clear error so the user can save the image locally
// and re-upload it via the camera/file picker.

export async function importFromUrl(rawUrl) {
  const url = (rawUrl || '').trim();
  if (!url) throw new Error('Pusty URL');
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('Niepoprawny URL'); }
  if (!/^https?:$/.test(parsed.protocol)) throw new Error('Tylko http/https');

  let response;
  try {
    response = await fetch(url, { mode: 'cors', redirect: 'follow' });
  } catch (err) {
    throw new CORSBlockedError(url);
  }
  if (!response.ok) {
    throw new Error(`Serwer zwrócił ${response.status}`);
  }
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) {
    throw new Error(`To nie wygląda na obraz (content-type: ${contentType || 'brak'}).`);
  }
  const blob = await response.blob();
  return { blob, sourceUrl: url };
}

export class CORSBlockedError extends Error {
  constructor(url) {
    super('CORS_BLOCKED');
    this.url = url;
    this.name = 'CORSBlockedError';
  }
}

export function corsBlockedMessage(url) {
  return [
    'Nie udało się pobrać obrazu — serwer blokuje pobieranie z zewnątrz (CORS).',
    `URL: ${url}`,
    '',
    'Co zrobić:',
    '1) Kliknij prawym na zdjęcie → „Zapisz jako…" (albo przytrzymaj na telefonie).',
    '2) Wróć do aplikacji i dodaj je przez przycisk aparatu / galerii.',
    '',
    'Nie używamy żadnych zewnętrznych proxy, żeby Twoje URL-e nie wyciekały.'
  ].join('\n');
}
