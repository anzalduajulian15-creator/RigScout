'use strict';
// Turns a YouTube or Twitch address into the short id RigWingman keeps. Anything else is refused.
function parse(u) {
  let x; try { x = new URL(String(u || '').trim().replace(/^(?!https?:)/i, 'https://')); } catch { return null; }
  if (!/^https?:$/.test(x.protocol) || x.username || x.password || x.port) return null; const host = x.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), p = x.pathname.split('/').filter(Boolean), ok = (r, v) => (r.test(v || '') ? v : null); let v;
  if (host === 'youtu.be') { v = ok(/^[\w-]{11}$/, p[0]); return v && { site: 'youtube', vid: v, short: false }; }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') { v = ok(/^[\w-]{11}$/, p[0] === 'watch' ? x.searchParams.get('v') : ['shorts', 'live', 'embed'].includes(p[0]) ? p[1] : null); return v && { site: 'youtube', vid: v, short: p[0] === 'shorts' }; }
  if (host === 'clips.twitch.tv') { v = ok(/^[\w-]{8,100}$/, p[0]); return v && { site: 'clip', vid: v, short: true }; }
  if (host === 'twitch.tv') {
    if (p[0] === 'videos') { v = ok(/^\d{6,12}$/, p[1]); return v && { site: 'twitch', vid: v, short: false }; }
    if (p[1] === 'clip') { v = ok(/^[\w-]{8,100}$/, p[2]); return v && { site: 'clip', vid: v, short: true }; }
    v = p.length === 1 && !/^(directory|settings|downloads|search|subscriptions|wallet|drops|jobs|turbo|store|prime)$/i.test(p[0]) ? ok(/^\w{3,25}$/, p[0]) : null; return v && { site: 'live', vid: v.toLowerCase(), short: false };
  }
  return null;
}
const SHAPE = { youtube: /^[\w-]{11}$/, twitch: /^\d{6,12}$/, clip: /^[\w-]{8,100}$/, live: /^[a-z0-9_]{3,25}$/ };
const good = (site, vid) => !!(SHAPE[site] && SHAPE[site].test(String(vid)));
const page = (site, vid) => (!good(site, vid) ? null : site === 'youtube' ? `https://www.youtube.com/watch?v=${vid}` : site === 'twitch' ? `https://www.twitch.tv/videos/${vid}` : site === 'clip' ? `https://clips.twitch.tv/${vid}` : `https://www.twitch.tv/${vid}`);
module.exports = { parse, good, page };
