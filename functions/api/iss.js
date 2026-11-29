// GET /api/iss -> today's ISS element set (NORAD 25544) from CelesTrak, cached 6 hours.
import { json, getText, cached } from './_lib.js';

export async function onRequestGet() {
  try {
    const out = await cached('iss-tle', 6 * 3600, async () => {
      const { r, text } = await getText('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE');
      const lines = text.split(/\r?\n/).map(s => s.trimEnd()).filter(s => /^[12] 25544/.test(s));
      if (!r.ok || lines.length !== 2) throw new Error('CelesTrak HTTP ' + r.status);
      return { l: lines, source: 'CelesTrak', fetchedAt: Date.now() };
    });
    return json(out, 200, 3600);
  } catch (e) { return json({ error: String(e.message || e) }, 502); }
}
