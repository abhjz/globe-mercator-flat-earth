// Site lock: the landing page (/, /lp/*) is public; the map app (/app/), its files and every /api call need the access code first.
// The code itself is NOT in this repository: it is the Cloudflare secret SITE_CODE
// (set with `npx wrangler pages secret put SITE_CODE --project-name globe-mercator-flat-earth`).
// After the right code, the visitor gets a cookie (30 days) holding a hash of the code, so it can't be guessed from the cookie.

const COOKIE = 'gvmg_site';
const OPEN = new Set(['/', '/index.html', '/favicon.svg', '/share.jpg', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-180.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png']);
const isOpen = (p) => OPEN.has(p) || p.startsWith('/lp/');

async function token(code) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gvmg-site:' + code));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const cookieOf = (req, name) => {
  for (const part of (req.headers.get('Cookie') || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return '';
};
const safeNext = (n) => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : '/app/');

function page(next, wrong) {
  const esc = (s) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="theme-color" content="#070b14"><title>Globe vs Mercator vs Flat earth</title>
<style>
*{box-sizing:border-box}html,body{height:100%;margin:0}
body{background:#070b14;color:#e8eefc;font:15px/1.45 -apple-system,"Segoe UI",sans-serif;display:grid;place-items:center;padding:20px}
form{width:min(340px,100%);background:#0d1424;border:1px solid #2b3a5e;border-radius:12px;padding:22px 22px 20px;box-shadow:0 14px 40px #000a}
h1{font-size:17px;margin:0 0 4px}p{color:#b9c8ea;margin:0 0 14px;font-size:14px}
label{display:block;font-size:13px;color:#9fb2dd;margin-bottom:5px}
input{width:100%;background:#0a1020;color:#e8eefc;border:1px solid #33456e;border-radius:8px;padding:10px 12px;font:inherit}
input:focus-visible,button:focus-visible{outline:2px solid #ffd76a;outline-offset:1px}
button{margin-top:12px;width:100%;background:#2559d9;color:#fff;border:1px solid #2559d9;border-radius:8px;padding:10px 12px;font:inherit;font-weight:600;cursor:pointer;transition:background-color .15s ease-out}
button:hover{background:#2a5ee8}.err{color:#ff9f6b;font-size:13px;margin:8px 0 0;min-height:1em}
</style></head><body>
<form method="post" action="/__unlock"><h1>Globe vs Mercator vs Flat earth</h1><p>The map is private. Enter the access code to continue. No code? Ask <a href="https://t.me/abhjz" style="color:#9fc0ff">@abhjz on Telegram</a>.</p>
<label for="c">Access code</label><input id="c" name="code" type="password" autocomplete="current-password" autofocus required>
<input type="hidden" name="next" value="${esc(next)}"><button type="submit">Open the map</button>
<p class="err" role="alert">${wrong ? 'That code is not right. Try again.' : ''}</p></form></body></html>`;
}
const html = (body, status) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

export async function onRequest(ctx) {
  const { request, env, next } = ctx;
  const url = new URL(request.url);
  if (!env.SITE_CODE) return html('<!doctype html><title>Locked</title><p style="font:15px sans-serif;padding:20px">This site is locked and not set up yet.</p>', 503); // fail closed
  if (isOpen(url.pathname)) return next();
  const good = await token(env.SITE_CODE);

  if (url.pathname === '/__unlock' && request.method === 'POST') {
    const form = await request.formData();
    const code = String(form.get('code') || '').trim().toLowerCase();
    const to = safeNext(String(form.get('next') || '/app/'));
    if (code && (await token(code)) === good) {
      return new Response(null, { status: 303, headers: { Location: to, 'Cache-Control': 'no-store',
        'Set-Cookie': `${COOKIE}=${good}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax` } });
    }
    await new Promise(r => setTimeout(r, 600));            // slow down guessing a little
    return html(page(to, true), 401);
  }

  if (cookieOf(request, COOKIE) === good) {
    const res = await next();
    if (request.method === 'GET' && (url.pathname === '/app/' || url.pathname.endsWith('.html'))) {
      const r = new Response(res.body, res); r.headers.set('Cache-Control', 'no-cache'); r.headers.set('X-Robots-Tag', 'noindex'); return r;
    }
    return res;
  }
  if (url.pathname.startsWith('/api/')) return new Response(JSON.stringify({ error: 'locked' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
  return html(page(url.pathname + url.search, false), 401);
}
