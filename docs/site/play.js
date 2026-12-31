'use strict';
// Shows one video in YouTube's or Twitch's own player. The address may only hold a site and an id.
const [site, vid] = location.hash.slice(1).split('/'), SHAPE = { youtube: /^[\w-]{11}$/, twitch: /^\d{6,12}$/, clip: /^[\w-]{8,100}$/, live: /^[a-z0-9_]{3,25}$/ };
if (SHAPE[site] && SHAPE[site].test(vid)) {
  const me = encodeURIComponent(location.hostname), f = document.createElement('iframe');
  f.src = site === 'youtube' ? `https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0` : site === 'twitch' ? `https://player.twitch.tv/?video=${vid}&parent=${me}` : site === 'clip' ? `https://clips.twitch.tv/embed?clip=${vid}&parent=${me}&autoplay=true` : `https://player.twitch.tv/?channel=${vid}&parent=${me}`;
  f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; f.allowFullscreen = true; f.title = 'Video'; f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-popups'); document.getElementById('p').replaceChildren(f);
}
