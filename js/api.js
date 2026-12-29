// Every text is asked from the source and kept for a day, then asked again, so corrections reach readers.
// Without a connection the kept copy is used, whatever its age.
const DAY = 864e5, BOX = 'texts-v1';
export const Q = 'https://quranenc.com/api/v1', H = 'https://hadeethenc.com/api/v1';
export const L = 'https://api3.islamhouse.com/v3/paV29H2gm56kvLPy'; // public key, the same for every developer
export async function get(url) {
  const box = 'caches' in self ? await caches.open(BOX).catch(() => null) : null;
  const kept = box && await box.match(url);
  if (kept && Date.now() - kept.headers.get('x-at') < DAY) return kept.json();
  try {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
    const r = await fetch(url, { signal: stop.signal });
    const body = r.status === 204 ? 'null' : await r.text();
    clearTimeout(t);
    if (!r.ok) throw new Error(r.status);
    const data = JSON.parse(body);
    box?.put(url, new Response(body, { headers: { 'content-type': 'application/json', 'x-at': Date.now() } })).catch(() => {});
    return data;
  } catch (e) { if (kept) return kept.json(); throw e }
}
