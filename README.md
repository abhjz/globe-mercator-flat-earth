# Globe vs Mercator vs Flat earth

An interactive map that shows the same flights, sky and places on three maps side by side: the globe, the Mercator projection, and Gleason's 1892 flat-earth map (north-polar azimuthal equidistant).

Features: flights over both poles (One More Orbit, Pan Am 50 and others), live planes, the ISS, day and night, Sun and Moon, planets, stars, Moon phases, eclipses, a ground view (Stellarium Web Engine), an all-sky dome, weather, prayer times, Qibla direction and the Hijri date.

The site is static: the public landing page (`index.html`, `lp/`, built with the Taste Skill kit), the map app at `app/index.html` (locked by `functions/_middleware.js`), `assets/` and `swe/`, plus three small Cloudflare Pages Functions in `functions/api/` for live data:

| Endpoint | Data | Cache |
|---|---|---|
| `/api/planes?lat=&lon=` | OpenSky Network (whole world), adsb.lol as fallback | 60 s |
| `/api/route/{callsign}` | adsbdb.com | 30 days |
| `/api/iss` | CelesTrak element set for NORAD 25544 | 6 h |

Weather comes straight from Open-Meteo in the visitor's browser.

Optional Cloudflare secrets: `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET` (a free OpenSky account: 4,000 API credits a day instead of 400).

## Credits and licences

- **Stellarium Web Engine** (`swe/`): AGPL-3.0, © Stellarium Labs SAS and contributors. See `swe/LICENSE` and `swe/NOTICE`; `swe/stellarium-web-engine.orig.js` is the unmodified file and `swe/NOTICE` describes our one change.
- **Weather**: [Open-Meteo.com](https://open-meteo.com/), CC BY 4.0. Model forecast, not an observation.
- **Live planes**: [OpenSky Network](https://opensky-network.org/), [adsb.lol](https://adsb.lol/) (ODbL); routes: [adsbdb.com](https://www.adsbdb.com/).
- **ISS orbit**: [CelesTrak](https://celestrak.org/).
- **Astronomy**: [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT); stars and constellations: [d3-celestial](https://github.com/ofrohn/d3-celestial) data (BSD-3-Clause).
- **Hijri calendar**: Umm al-Qura month table from hijridate (MIT, © Mohammed Alshehri); algorithm ported from mubakhit/hijri-cli (Waqf Public License).
- **Maps**: Natural Earth via world-atlas (public domain). Earth images: NASA Blue Marble Next Generation (October 2004, with topography and bathymetry) and NASA Black Marble 2012, public domain; 8192×4096 versions in `assets/earth-day-8k.jpg` / `earth-night-8k.jpg`, 4096×2048 fallbacks from the three-globe examples.
- **Capitals**: Natural Earth populated places (public domain).
- **Libraries** (loaded from jsDelivr): three.js, d3, topojson-client, satellite.js.

Not for commercial use: Open-Meteo's free API and OpenSky's data are free for non-commercial use only.
