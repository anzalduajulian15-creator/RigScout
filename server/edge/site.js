// Runs on Cloudflare in front of rigwingman.com. It serves the website from GitHub Pages and adds the protections
// that GitHub Pages cannot send. It keeps nothing and sees no sign-in: accounts talk to the server directly.
const FROM = 'https://anzalduajulian15-creator.github.io/RigScout';
const DB = 'https://gyeraqeszeybtbxayfng.supabase.co';
const GUARD = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), browsing-topics=()',
};
const CSP = "default-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; media-src 'self'; manifest-src 'self'; worker-src 'self'; connect-src 'self' https://raw.githubusercontent.com " + DB + '; frame-src https://www.youtube-nocookie.com https://player.twitch.tv https://clips.twitch.tv; upgrade-insecure-requests';
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Not allowed', { status: 405, headers: { ...GUARD, Allow: 'GET, HEAD' } });
    if (url.protocol === 'http:' || url.hostname === 'www.rigwingman.com') { url.protocol = 'https:'; url.hostname = 'rigwingman.com'; return Response.redirect(url.href, 301); }
    if (!/^\/[\w./-]*$/.test(url.pathname) || url.pathname.includes('..') || url.pathname.includes('//')) return new Response('Not found', { status: 404, headers: GUARD });
    // Nothing about the visitor is passed on: no cookies, no address, no sign-in.
    // Phones ask for a video in pieces, so that one header is passed along.
    const part = /^bytes=\d{0,12}-\d{0,12}$/.exec(request.headers.get('Range') || ''), got = await fetch(FROM + url.pathname, { method: request.method, headers: part && url.pathname.endsWith('.mp4') ? { Range: part[0] } : {}, redirect: 'manual', cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 120, '300-599': 0 } } });
    if (got.status >= 300 && got.status < 400) { const to = new URL(got.headers.get('Location') || '/', FROM); const path = to.href.startsWith(FROM) ? to.href.slice(FROM.length) : '/'; return new Response(null, { status: 302, headers: { ...GUARD, Location: path || '/' } }); }
    const out = new Headers(GUARD); for (const h of ['Content-Type', 'ETag', 'Last-Modified', 'Content-Range', 'Accept-Ranges']) if (got.headers.get(h)) out.set(h, got.headers.get(h));
    out.set('Cache-Control', /\.(woff2|webp|png|svg|mp4|bin)$/.test(url.pathname) ? 'public, max-age=86400' : 'public, max-age=120');
    if ((got.headers.get('Content-Type') || '').includes('text/html')) out.set('Content-Security-Policy', CSP);
    // A picture or any other file opened on its own may not run or load anything.
    else if (!/javascript/.test(got.headers.get('Content-Type') || '')) out.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:; media-src 'self'; frame-ancestors 'none'; sandbox");
    return new Response(got.body, { status: got.status, headers: out });
  },
};
