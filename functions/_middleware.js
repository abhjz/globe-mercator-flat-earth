import { createServerClient, parseCookieHeader, serializeCookieHeader } from './_vendor/supabase.js';

const project = 'https://aegjexkaylelmqjyrgiq.supabase.co';
const publishableKey = 'sb_publishable_a-Lnhbevo7ATjyAJS9VeCA_NDpQRzbh';
const googleClient = '514921087432-6f3md7t3hd8j0ubt540jk5c0rdj6vt8q.apps.googleusercontent.com';
// Cloudflare Turnstile. Supabase checks the token (Authentication > Attack Protection); the secret is only there.
const captcha = '<div class="cf-turnstile" data-sitekey="0x4AAAAAAGa9cU19YYlf5_ui" data-theme="dark" data-size="flexible"></div><noscript><p class="err">Turn on JavaScript to use email sign-in.</p></noscript><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>';
const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const signInPage = (to, {mode='signin', error='', email=''} = {}) => {
  const create = mode === 'signup', query = encodeURIComponent(to);
  return page(create ? 'Create your account' : 'Sign in to open the map', `<p>Explore Globe vs Mercator vs Flat Earth.</p>
<a class="action" href="/auth/start?to=${query}">Continue with Google</a>
<p class="or">or use your email</p>
<form method="post" action="/auth/${mode}"><input type="hidden" name="to" value="${esc(to)}">
<label>Email<input name="email" type="email" autocomplete="email" required value="${esc(email)}"></label>
<label>Password<input name="password" type="password" autocomplete="${create ? 'new-password' : 'current-password'}" ${create ? 'minlength="8" ' : ''}required>${create ? '<span class="hint">At least 8 characters</span>' : ''}</label>
${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}${captcha}<button>${create ? 'Create account' : 'Sign in'}</button></form>
<small>${create ? `Have an account? <a href="/app/">Sign in</a>` : `<a href="/auth/signup?to=${query}">Create account</a><a href="/auth/forgot">Forgot password?</a>`}</small>
<small>We record your email and latest map visit. <a href="/privacy">Sign-in privacy</a><a href="/">Homepage</a></small>`, 401);
};
const forgotPage = (error='') => page('Reset your password', `<form method="post" action="/auth/forgot"><label>Email<input name="email" type="email" autocomplete="email" required></label>${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}${captcha}<button>Send reset link</button></form><small><a href="/app/">Back to sign in</a></small>`);
const passwordPage = (error='') => page('Choose a new password', `<form method="post" action="/auth/password"><label>New password<input name="password" type="password" autocomplete="new-password" minlength="8" required><span class="hint">At least 8 characters</span></label>${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}<button>Save password</button></form>`);
const messages = {captcha_failed:'Wait for the security check to finish, then try again.',invalid_credentials:'Wrong email or password.',email_not_confirmed:'Confirm your email first: open the link we sent you.',weak_password:'Choose a stronger password.',same_password:'Choose a password you have not used here.',email_address_invalid:'Enter a valid email address.',over_request_rate_limit:'Too many tries. Wait a few minutes.',over_email_send_rate_limit:'Too many emails were sent. Wait an hour and try again.',email_address_not_authorized:'Email sign-up is not available yet. Please continue with Google.'};
const say = error => messages[error.code] || 'That did not work. Please try again.';
const hex = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2,'0')).join('');
const open = new Set(['/', '/index.html', '/ar', '/ar/', '/ar/demo', '/ar/demo/', '/ar/about', '/ar/about/', '/ar/whitepaper', '/ar/whitepaper/', '/ar/privacy', '/ar/guides', '/ar/guides/', '/ar/guides/why-planes-fly-over-greenland', '/ar/guides/why-planes-fly-over-greenland/', '/ar/guides/midnight-sun', '/ar/guides/midnight-sun/', '/ar/guides/globe-vs-mercator-vs-flat-earth-map', '/ar/guides/globe-vs-mercator-vs-flat-earth-map/', '/ar/guides/gleason-1892-flat-earth-map', '/ar/guides/gleason-1892-flat-earth-map/', '/ar/guides/southern-flights-flat-earth-map', '/ar/guides/southern-flights-flat-earth-map/', '/ar/guides/mercator-projection-distortion', '/ar/guides/mercator-projection-distortion/', '/ar/guides/qibla-direction-great-circle', '/ar/guides/qibla-direction-great-circle/', '/demo', '/demo/', '/about', '/about/', '/whitepaper', '/whitepaper/', '/favicon.svg', '/share.jpg', '/sw.js', '/robots.txt', '/sitemap.xml', '/llms.txt', '/favicon.ico', '/4f0c6b1d9a7e4c52b8d3e6a1f7029c58.txt', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-180.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png']);
const page = (title, content, status = 200) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Globe vs Mercator vs Flat Earth</title>${title === 'Sign-in privacy' ? '<meta name="description" content="What 3maps.earth stores when you sign in, who can see it, and how to ask for your account to be deleted."><link rel="canonical" href="https://3maps.earth/privacy"><link rel="alternate" hreflang="en" href="https://3maps.earth/privacy"><link rel="alternate" hreflang="ar" href="https://3maps.earth/ar/privacy"><link rel="alternate" hreflang="x-default" href="https://3maps.earth/privacy"><meta property="og:type" content="website"><meta property="og:site_name" content="3maps.earth"><meta property="og:title" content="Sign-in privacy · 3maps.earth"><meta property="og:description" content="What 3maps.earth stores when you sign in, who can see it, and how to ask for your account to be deleted."><meta property="og:url" content="https://3maps.earth/privacy"><meta property="og:image" content="https://3maps.earth/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">' : ''}<style>*{box-sizing:border-box}body{margin:0;background:#080e1b;color:#edf2fc;min-height:100svh;display:grid;place-items:center;font:16px/1.6 system-ui}main{max-width:32rem;padding:32px}img{width:52px}h1{line-height:1.2}a{color:#9cc6ff}main{width:100%}.action,button{display:block;width:100%;text-align:center;background:#315dc9;color:white;border:0;padding:11px 18px;border-radius:10px;text-decoration:none;font:inherit;font-weight:650;cursor:pointer;margin-top:10px}label{display:block;margin-top:12px}input{display:block;width:100%;margin-top:4px;padding:10px 12px;border-radius:10px;border:1px solid #64749a;background:#0f1930;color:inherit;font:inherit}.hint{display:block;color:#b3c0da;font-size:13px}.err{color:#ffb08a}.cf-turnstile{margin-top:14px;min-height:65px}.or{text-align:center;color:#b3c0da;margin:18px 0 0}a:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid #ffd76a;outline-offset:2px}small{display:block;margin-top:22px}small a{margin-right:16px}</style></head><body><main><img src="/icons/icon-192.png" alt=""><h1>${title}</h1>${content}</main></body></html>`, {status, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',...(title === 'Sign-in privacy' ? {} : {'X-Robots-Tag':'noindex'}),'Referrer-Policy':'same-origin'}});
const safeMap = value => {
  try {
    const target = new URL(value, 'https://map.invalid');
    if (target.origin === 'https://map.invalid' && target.pathname === '/app/') return target.pathname + target.search;
  } catch {}
  return '/app/';
};

export async function onRequest({request,next}) {
  const url = new URL(request.url), path = url.pathname;
  // One address: the old pages.dev site and www move to 3maps.earth (308 keeps the path, query and method). Preview deployments (<hash>.globe-….pages.dev) are left alone.
  if (url.hostname === 'globe-mercator-flat-earth.pages.dev' || url.hostname === 'www.3maps.earth') return Response.redirect('https://3maps.earth' + path + url.search, 308);
  if (open.has(path) || path.startsWith('/lp/') || path === '/guides' || path.startsWith('/guides/')) return next();
  if (path === '/privacy') return page('Sign-in privacy', '<p>Cloudflare Turnstile checks for bots on the email forms. Supabase handles sign-in, with Google if you choose it. Passwords are stored only as a hash by Supabase. The map operator can see your account email, sign-in activity and latest map visit. We use this information to understand who uses the map. A session cookie keeps you signed in.</p><p>For questions or to request account deletion, <a href="https://t.me/abhjz">contact the map operator</a>.</p><a href="/">Return to homepage</a> · <a href="/ar/privacy" lang="ar" hreflang="ar">العربية</a>');
  const jar = new Map(parseCookieHeader(request.headers.get('Cookie') || '').map(c => [c.name,c.value]));
  const updates = [];
  const cookieOptions = {path:'/', secure:url.protocol === 'https:', httpOnly:true, sameSite:'lax'};
  const setCookie = (name,value,options) => {
    jar.set(name,value);
    updates.push(serializeCookieHeader(name,value,{...options,...cookieOptions}));
  };
  const client = createServerClient(project,publishableKey,{
    cookieOptions,
    cookies:{
      getAll:()=>Array.from(jar,([name,value])=>({name,value})),
      setAll:items=>items.forEach(({name,value,options})=>setCookie(name,value,options))
    }
  });
  function finish(result) {
    const response = new Response(result.body,result);
    response.headers.set('Cache-Control','private, no-store');
    // same-origin, not no-referrer: no-referrer makes browsers send "Origin: null" with our own forms, and the Origin checks below refuse them
    response.headers.set('Referrer-Policy','same-origin');
    for(const cookie of updates) response.headers.append('Set-Cookie',cookie);
    return response;
  }
  const redirect = target => finish(new Response(null,{status:303,headers:{Location:target}}));
  const retry = () => finish(page('Sign-in could not be completed','<p>Your session may have expired or sign-in was cancelled.</p><a class="action" href="/auth/start">Try Google sign-in again</a>',401));
  // Google returns the ID token straight to this site (form POST), so its consent page names this domain, not Supabase's, and no client secret is needed.
  // The nonce cookie must be SameSite=None: the browser drops Lax cookies on Google's cross-site POST.
  const nonceOptions = {path:'/auth/callback',secure:true,httpOnly:true,sameSite:'none'};
  if (path === '/auth/start' && request.method === 'GET') {
    const nonce = crypto.randomUUID() + crypto.randomUUID();
    updates.push(serializeCookieHeader('map_nonce',nonce,{...nonceOptions,maxAge:600}));
    const target = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    target.search = new URLSearchParams({client_id:googleClient,redirect_uri:url.origin+'/auth/callback',response_type:'id_token',response_mode:'form_post',scope:'openid email profile',nonce:await hex(nonce),state:safeMap(url.searchParams.get('to')),prompt:'select_account'});
    return redirect(target.href);
  }
  if (path === '/auth/callback' && request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const token = form && form.get('id_token'), nonce = jar.get('map_nonce');
    updates.push(serializeCookieHeader('map_nonce','',{...nonceOptions,maxAge:0}));
    if(typeof token !== 'string' || !nonce || (await client.auth.signInWithIdToken({provider:'google',token,nonce})).error) return retry();
    return redirect(safeMap(form.get('state')));
  }
  // Links from the confirmation and password emails
  if (path === '/auth/callback' && request.method === 'GET') {
    const code = url.searchParams.get('code');
    const {data,error} = code ? await client.auth.exchangeCodeForSession(code) : {error:true};
    if(error) return url.searchParams.has('error') || !code ? retry() : finish(page('Open the link on the same device','<p>If you were confirming your email, it is confirmed: sign in with your password. To reset a password, open the newest email link in the browser where you asked for it.</p><a class="action" href="/app/">Sign in</a>',401));
    if(/recovery/i.test(data.redirectType || '')) return redirect('/auth/password');
    return redirect('/app/');
  }
  if (path === '/auth/signup' && request.method === 'GET') return finish(signInPage(safeMap(url.searchParams.get('to')),{mode:'signup'}));
  if (path === '/auth/forgot' && request.method === 'GET') return finish(forgotPage());
  if (request.method === 'POST' && ['/auth/signin','/auth/signup','/auth/forgot','/auth/password'].includes(path)) {
    if(request.headers.get('Origin') !== url.origin) return finish(page('That request was blocked','<p>Please go back to the map and try again.</p><a class="action" href="/app/">Open the map</a>',403));
    const form = await request.formData().catch(() => null);
    const field = name => {const v = form && form.get(name);return typeof v === 'string' ? v.slice(0,2048) : ''};
    const email = field('email').trim(), password = field('password'), to = safeMap(field('to')), mode = path.slice(6);
    const emailRedirectTo = url.origin+'/auth/callback', captchaToken = field('cf-turnstile-response') || undefined;
    if(mode === 'forgot') {
      const {error} = await client.auth.resetPasswordForEmail(email,{redirectTo:emailRedirectTo,captchaToken});
      return finish(error ? forgotPage(say(error)) : page('Check your email','<p>If that address has an account, we sent a link to choose a new password.</p><a class="action" href="/app/">Back to sign in</a>'));
    }
    if(mode === 'password') {
      if(!(await client.auth.getClaims()).data?.claims?.sub) return retry();
      const {error} = password.length < 8 ? {error:{code:'weak_password'}} : await client.auth.updateUser({password});
      return error ? finish(passwordPage(say(error))) : redirect('/app/');
    }
    const signup = mode === 'signup';
    const {data,error} = signup && password.length < 8 ? {error:{code:'weak_password'}} : signup ? await client.auth.signUp({email,password,options:{emailRedirectTo,captchaToken}}) : await client.auth.signInWithPassword({email,password,options:{captchaToken}});
    if(error) return finish(signInPage(to,{mode,email,error:say(error)}));
    // Same text for new and existing addresses, so nobody can test which emails have accounts. Supabase emails new addresses only.
    if(!data.session) return finish(page('Check your email',`<p>If <b>${esc(email)}</b> is new here, we sent it a confirmation link. Check spam too, then open the link in this browser.</p><p><b>No email?</b> You may already have an account, for example from signing in with Google. Continue with Google, or set a password.</p><a class="action" href="/auth/start?to=${encodeURIComponent(to)}">Continue with Google</a><a class="action" href="/auth/forgot">Set a password by email</a><small><a href="/app/">Back to sign in</a></small>`));
    return redirect(to);
  }
  if (path === '/auth/logout' && request.method === 'POST') {
    if(request.headers.get('Origin') !== url.origin) return finish(page('That request was blocked','<p>Please go back to the map and try again.</p><a class="action" href="/app/">Open the map</a>',403));
    const {error} = await client.auth.signOut({scope:'local'});
    if(error) return finish(page('Sign-out unavailable','<p>Please return to the map and try again.</p>',503));
    return redirect('/');
  }
  const {data} = await client.auth.getClaims();
  if(data?.claims?.sub && path === '/auth/password' && request.method === 'GET') return finish(passwordPage());
  if(path === '/auth/password') return retry();
  if(!data?.claims?.sub) {
    if(path === '/app/' || path === '/app' || path === '/app/index.html') {
      return finish(signInPage(safeMap('/app/'+url.search)));
    }
    // Only these paths hold locked files; anything else does not exist for a signed-out visitor.
    if(!/^\/(app|assets|swe|api|auth)(\/|$)/.test(path)) return finish(page('Page not found','<p>This page does not exist.</p><a class="action" href="/">Homepage</a><small><a href="/guides/">Guides</a></small>',404));
    return finish(new Response(null,{status:401}));
  }
  if(request.method === 'GET' && ['/app','/app/','/app/index.html'].includes(path)) {
    const {error} = await client.auth.updateUser({data:{last_map_visit:new Date().toISOString()}});
    if(error) console.warn('Latest map visit could not be recorded');
  }
  return finish(await next());
}
