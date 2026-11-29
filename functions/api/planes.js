// GET /api/planes?lat=..&lon=..  -> live aircraft around a point.
// OpenSky (whole world) refuses Cloudflare's servers (HTTP 522), so the website asks adsb.lol for seven 250 nm circles
// (one in the centre, six around it ~700 km out: about 2,300 km across), with adsb.fi as backup for each circle.
// Circles snap to a 2° grid and are cached 60 s, so nearby visitors share them.
// Set OPENSKY_TRY=1 (and optionally OPENSKY_CLIENT_ID / OPENSKY_CLIENT_SECRET) in Cloudflare to try OpenSky first.
import { json, getJSON, cached } from './_lib.js';

const R_NM = 250, RING_KM = 700;

function parseAdsb(body) {
  const out = [];
  for (const a of body.ac || body.aircraft || []) {
    if (a.lat == null || a.lon == null) continue;
    const ground = a.alt_baro === 'ground';
    out.push({ hex: a.hex || '', cs: (a.flight || '').trim(), country: '', lon: +(+a.lon).toFixed(4), lat: +(+a.lat).toFixed(4),
      alt_m: ground ? 0 : (typeof a.alt_baro === 'number' ? Math.round(a.alt_baro * 0.3048) : null),
      kt: a.gs == null ? null : Math.round(a.gs), track: a.track == null ? null : Math.round(a.track), ground });
  }
  return out;
}
const SRC = { 'adsb.lol': (lat, lon) => `https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/${R_NM}`,
              'adsb.fi': (lat, lon) => `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${R_NM}` };
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* Both services allow about one request a second. One worker per service takes the next circle from a shared queue and waits
   1.2 s between its own requests. adsb.fi refuses some servers (403): it is then skipped for 10 minutes. A 429 (too many
   requests) puts the circle back in the queue after a pause; each circle gets up to 3 tries. Answers are cached 60 s. */
const dead = {}; // service -> time it may be tried again
async function fetchCircles(keys) {
  const out = new Map(), fails = new Map(), queue = [];
  for (const [lat, lon] of keys) {
    const k = `circle-${lat},${lon}`, hit = await cached(k, 60, () => null);
    if (hit) out.set(k, hit); else queue.push({ lat, lon, k, tries: 0, notBefore: 0 });
  }
  const deadline = Date.now() + 20000;
  const worker = async name => {
    let last = 0;
    while (queue.length && Date.now() < deadline) {
      if ((dead[name] || 0) > Date.now()) return;
      const now = Date.now(), i = queue.findIndex(q => q.notBefore <= now);
      if (i < 0) { await sleep(300); continue; }
      const q = queue.splice(i, 1)[0]; q.tries++;
      const wait = last + 1200 - Date.now(); if (wait > 0) await sleep(wait); last = Date.now();
      try {
        const { r, body } = await getJSON(SRC[name](q.lat, q.lon), {}, 7000);
        if (r.ok && body) { const v = { src: name, planes: parseAdsb(body) }; out.set(q.k, v); await cached(q.k, 60, () => v); continue; }
        fails.set(q.k, `${name} HTTP ${r.status}`);
        if (r.status === 403) dead[name] = Date.now() + 10 * 60e3;
        if (r.status === 429) { q.notBefore = Date.now() + 2000; last = Date.now() + 800; }
      } catch (e) { fails.set(q.k, `${name} ${e.message || e}`); }
      if (q.tries < 3) queue.push(q);
    }
  };
  await Promise.all([worker('adsb.lol'), worker('adsb.fi')]);
  return keys.map(([lat, lon]) => { const k = `circle-${lat},${lon}`; return out.has(k) ? { ok: true, v: out.get(k) } : { ok: false, why: fails.get(k) || 'no answer in time' }; });
}
// point at distance d (km) and bearing b (deg) from lat/lon
function dest(lat, lon, d, b) {
  const R = Math.PI / 180, f1 = lat * R, l1 = lon * R, a = d / 6371, t = b * R;
  const f2 = Math.asin(Math.sin(f1) * Math.cos(a) + Math.cos(f1) * Math.sin(a) * Math.cos(t));
  const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(a) * Math.cos(f1), Math.cos(a) - Math.sin(f1) * Math.sin(f2));
  return [f2 / R, ((l2 / R + 540) % 360) - 180];
}
const snap = x => Math.round(x / 2) * 2;

async function fromCircles(lat, lon) {
  const pts = [[lat, lon], ...[0, 60, 120, 180, 240, 300].map(b => dest(lat, lon, RING_KM, b))]
    .map(([a, b]) => [Math.max(-88, Math.min(88, snap(a))), ((snap(b) + 540) % 360) - 180]);
  const seen = new Set(), keys = [];
  for (const p of pts) { const k = p.join(','); if (!seen.has(k)) { seen.add(k); keys.push(p); } }
  const res = await fetchCircles(keys);
  const planes = [], hexes = new Set(), srcs = new Set(); let ok = 0, why = ''; const fails = [];
  for (const r of res) {
    if (!r.ok) { why = r.why; fails.push(why); continue; }
    ok++; srcs.add(r.v.src);
    for (const p of r.v.planes) { const k = p.hex || `${p.cs}|${p.lat}|${p.lon}`; if (hexes.has(k)) continue; hexes.add(k); planes.push(p); }
  }
  if (!ok) throw new Error(why || 'no data');
  return { source: [...srcs].join(' + '), dataTime: Date.now(), planes, fetchedAt: Date.now(),
    area: { lat, lon, radius_nm: Math.round((RING_KM / 1.852) + R_NM), label: `about ${(Math.round((RING_KM + R_NM * 1.852) * 2 / 100) * 100).toLocaleString("en")} km across, around the view`, circles: keys.length, answered: ok },
    ...(ok < keys.length ? { note: `${keys.length - ok} of ${keys.length} areas didn't answer`, why: fails.slice(0, 3) } : {}) };
}

/* optional OpenSky (whole world), only when OPENSKY_TRY=1 */
let token = null, tokenExp = 0, pausedUntil = 0;
async function openskyToken(env) {
  if (!env.OPENSKY_CLIENT_ID || !env.OPENSKY_CLIENT_SECRET) return null;
  if (token && Date.now() < tokenExp - 60e3) return token;
  const r = await fetch('https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.OPENSKY_CLIENT_ID, client_secret: env.OPENSKY_CLIENT_SECRET }),
    signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('OpenSky login failed (' + r.status + ')');
  const j = await r.json(); token = j.access_token; tokenExp = Date.now() + (j.expires_in || 1800) * 1000;
  return token;
}
async function fromOpenSky(env) {
  const t = await openskyToken(env);
  const { r, body } = await getJSON('https://opensky-network.org/api/states/all', t ? { headers: { Authorization: 'Bearer ' + t } } : {}, 20000);
  if (!r.ok || !body) throw new Error('OpenSky HTTP ' + r.status);
  const planes = [];
  for (const s of body.states || []) {
    const lon = s[5], lat = s[6]; if (lon == null || lat == null) continue;
    const alt = s[7] ?? s[13];
    planes.push({ hex: s[0], cs: (s[1] || '').trim(), country: s[2] || '', lon: +lon.toFixed(4), lat: +lat.toFixed(4),
      alt_m: alt == null ? null : Math.round(alt), kt: s[9] == null ? null : Math.round(s[9] * 1.943844), track: s[10] == null ? null : Math.round(s[10]), ground: !!s[8] });
  }
  return { source: 'OpenSky', dataTime: (body.time || Math.floor(Date.now() / 1000)) * 1000, planes, auth: !!t, fetchedAt: Date.now() };
}

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const lat = Math.max(-89, Math.min(89, +u.searchParams.get('lat') || 25)), lon = ((((+u.searchParams.get('lon') || 55) + 540) % 360) - 180);
  let why = '';
  if (env.OPENSKY_TRY === '1' && Date.now() > pausedUntil) {
    try { const d = await cached('opensky-all', 60, () => fromOpenSky(env)); if (d) return json(d); }
    catch (e) { why = String(e.message || e); pausedUntil = Date.now() + 10 * 60e3; }
  }
  try { const d = await fromCircles(+lat.toFixed(2), +lon.toFixed(2)); if (why) d.note = (d.note ? d.note + '; ' : '') + why; return json(d); }
  catch (e) { return json({ error: `${why ? why + '; ' : ''}${e.message || e}` }, 502); }
}
