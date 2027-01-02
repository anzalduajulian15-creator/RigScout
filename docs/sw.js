'use strict';
// Lets rigwingman.com work on a phone without internet. It keeps copies of public pages only. The account page, sign-in and messages are never kept.
const NAME = 'rw-10a', PAGES = ['./', 'ask.html', 'site/ask-page.js', 'site/ask-brain.js', 'fix.html', 'can-i-run-it.html', 'fit.html', 'learn.html', 'linux.html', 'tor.html', 'secure.html', 'top-games.html', 'site/pages.css', 'site/oxanium.woff2', 'site/barlow-400.woff2', 'site/barlow-600.woff2', 'site/icon.png', 'site/app.js', 'site/home.js', 'site/fix.js', 'site/check.js', 'site/fit.js', 'site/learn.js', 'site/linux.js', 'site/scenes/skyline.svg'];
const at = (p) => new URL(p, registration.scope).href, KEEP = new Set(PAGES.map(at));
addEventListener('install', (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(PAGES.map(at))).then(() => skipWaiting())); });
addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((n) => n !== NAME && !n.startsWith('rw-ask-')).map((n) => caches.delete(n)))).then(() => clients.claim())); });
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), key = u.origin + u.pathname; if (e.request.method !== 'GET' || u.origin !== location.origin || !KEEP.has(key)) return;
  // The newest page wins. The kept copy is only for when there is no connection.
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && r.type === 'basic' && !r.redirected) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then((c) => c.put(key, copy))); } return r; }).catch(() => caches.match(key).then((r) => r || Response.error())));
});
