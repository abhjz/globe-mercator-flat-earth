// GET /api/planes?lat=..&lon=..  -> live aircraft. OpenSky (whole world), cached 60 s; adsb.lol around lat/lon as fallback.
// Optional secrets in Cloudflare (Settings > Variables): OPENSKY_CLIENT_ID, OPENSKY_CLIENT_SECRET (4,000 credits a day instead of 400).
import { json, getJSON, cached } from './_lib.js';

let token = null, tokenExp = 0;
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
  const { r, body } = await getJSON('https://opensky-network.org/api/states/all', t ? { headers: { Authorization: 'Bearer ' + t } } : {}, 25000);
  if (r.status === 429) throw new Error('OpenSky daily limit reached');
  if (!r.ok || !body) throw new Error('OpenSky HTTP ' + r.status);
  const planes = [];
  for (const s of body.states || []) {
    const lon = s[5], lat = s[6]; if (lon == null || lat == null) continue;
    const alt = s[7] ?? s[13];
    planes.push({ hex: s[0], cs: (s[1] || '').trim(), country: s[2] || '', lon: +lon.toFixed(4), lat: +lat.toFixed(4),
      alt_m: alt == null ? null : Math.round(alt), kt: s[9] == null ? null : Math.round(s[9] * 1.943844),
      track: s[10] == null ? null : Math.round(s[10]), ground: !!s[8] });
  }
  const rem = r.headers.get('x-rate-limit-remaining');
  return { source: 'OpenSky', dataTime: (body.time || Math.floor(Date.now() / 1000)) * 1000, planes, credits: rem == null ? null : +rem, auth: !!t, fetchedAt: Date.now() };
}

async function fromAdsbLol(lat, lon) {
  const { r, body } = await getJSON(`https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/250`);
  if (!r.ok || !body) throw new Error('adsb.lol HTTP ' + r.status);
  const planes = [];
  for (const a of body.ac || []) {
    if (a.lat == null || a.lon == null) continue;
    const ground = a.alt_baro === 'ground';
    planes.push({ hex: a.hex || '', cs: (a.flight || '').trim(), country: '', lon: +(+a.lon).toFixed(4), lat: +(+a.lat).toFixed(4),
      alt_m: ground ? 0 : (typeof a.alt_baro === 'number' ? Math.round(a.alt_baro * 0.3048) : null),
      kt: a.gs == null ? null : Math.round(a.gs), track: a.track == null ? null : Math.round(a.track), ground });
  }
  return { source: 'adsb.lol', dataTime: body.now || Date.now(), planes, area: { lat: +lat, lon: +lon, radius_nm: 250 }, fetchedAt: Date.now() };
}

let pausedUntil = 0, lastWhy = ''; // after an OpenSky failure, use adsb.lol for 10 minutes
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const lat = Math.max(-89, Math.min(89, +u.searchParams.get('lat') || 25)).toFixed(0), lon = ((((+u.searchParams.get('lon') || 55) + 540) % 360) - 180).toFixed(0);
  let why = '';
  if (Date.now() > pausedUntil) {
    try { const d = await cached('opensky-all', 60, () => fromOpenSky(env)); if (d) return json(d); }
    catch (e) { why = lastWhy = String(e.message || e); pausedUntil = Date.now() + 10 * 60e3; }
  } else why = 'OpenSky paused after an error: ' + lastWhy;
  if (u.searchParams.has('retry')) pausedUntil = 0;
  try { const d = await cached(`adsblol-${lat},${lon}`, 60, () => fromAdsbLol(lat, lon)); return json({ ...d, note: why }); }
  catch (e) { return json({ error: `${why ? why + '; ' : ''}${e.message || e}` }, 502); }
}
