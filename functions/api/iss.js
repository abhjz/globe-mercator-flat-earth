// GET /api/iss -> today's ISS element set (NORAD 25544) from CelesTrak, cached 6 hours.
import { json, getText, cached } from './_lib.js';

export async function onRequestGet({request}) {
  const id = new URL(request.url).searchParams.get('catnr') || '25544';
  if (!['25544', '20580'].includes(id)) return json({error:'Unknown satellite'}, 400);
  try {
    const out = await cached(`sat-tle-${id}`, 6 * 3600, async () => {
      const { r, text } = await getText(`https://celestrak.org/NORAD/elements/gp.php?CATNR=${id}&FORMAT=TLE`);
      const lines = text.split(/\r?\n/).map(s => s.trimEnd()).filter(s => (s.startsWith('1 '+id) || s.startsWith('2 '+id)));
      if (!r.ok || lines.length !== 2) throw new Error('CelesTrak HTTP ' + r.status);
      return { l: lines, source: 'CelesTrak', fetchedAt: Date.now() };
    });
    return json(out, 200, 3600);
  } catch (e) { return json({ error: String(e.message || e) }, 502); }
}
