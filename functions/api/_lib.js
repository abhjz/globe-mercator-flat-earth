// Shared helpers for the live-data endpoints (Cloudflare Pages Functions).
const UA = 'globe-mercator-flat-earth/1.0 (+https://github.com/abhjz/globe-mercator-flat-earth)';

export const json = (body, status = 200, maxAge = 0) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store' },
});

export async function getJSON(url, opts = {}, ms = 20000) {
  const r = await fetch(url, { ...opts, headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers || {}) }, signal: AbortSignal.timeout(ms) });
  let body = null; try { body = await r.json(); } catch { }
  return { r, body };
}

export async function getText(url, ms = 20000) {
  const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(ms) });
  return { r, text: r.ok ? await r.text() : '' };
}

// Cloudflare's edge cache (shared by visitors near the same data centre), plus a copy in this worker's memory.
const mem = new Map();
export async function cached(key, seconds, make) {
  const now = Date.now(), m = mem.get(key);
  if (m && now - m.at < seconds * 1000) return m.body;
  const req = new Request('https://cache.local/' + encodeURIComponent(key));
  let cache = null; try { cache = caches.default; } catch { }
  if (cache) { const hit = await cache.match(req); if (hit) { const body = await hit.json(); mem.set(key, { at: now, body }); return body; } }
  const body = await make();
  if (body != null) {
    mem.set(key, { at: now, body }); if (mem.size > 500) mem.delete(mem.keys().next().value);
    if (cache) await cache.put(req, new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${seconds}` } })).catch(() => { });
  }
  return body;
}
