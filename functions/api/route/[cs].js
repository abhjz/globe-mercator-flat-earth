// GET /api/route/{callsign} -> origin / destination from adsbdb.com, cached 30 days (unknown callsigns 1 day).
import { json, getJSON, cached } from '../_lib.js';

const ap = a => a && { name: a.name, iata: a.iata_code || '', icao: a.icao_code || '', city: a.municipality || '', country: a.country_name || '', lat: +a.latitude, lon: +a.longitude };

export async function onRequestGet({ params }) {
  const cs = String(params.cs || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  if (!cs) return json({ cs, known: false });
  try {
    const out = await cached('route-' + cs, 30 * 86400, async () => {
      const { r, body } = await getJSON('https://api.adsbdb.com/v0/callsign/' + encodeURIComponent(cs), {}, 15000);
      if (r.ok && body?.response?.flightroute) {
        const f = body.response.flightroute;
        return { cs, known: true, airline: f.airline?.name || '', iata: f.callsign_iata || '', origin: ap(f.origin), midpoint: ap(f.midpoint), destination: ap(f.destination) };
      }
      if (r.status === 404 || r.status === 400) return { cs, known: false };
      throw new Error('adsbdb HTTP ' + r.status);
    });
    return json(out, 200, 3600);
  } catch (e) { return json({ error: String(e.message || e) }, 502); }
}
