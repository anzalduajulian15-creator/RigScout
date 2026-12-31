// Understands what Cloudflare's WARP program and its test page say.
const WARP = 'C:\\Program Files\\Cloudflare\\Cloudflare WARP\\';
function warpStatus(text) {
  const t = String(text || '');
  if (/terms of service|accept-tos|registration missing|missing registration|not registered/i.test(t)) return 'setup';
  const m = /status(?: update)?["\s]*:\s*"?(\w+)/i.exec(t), w = m ? m[1].toLowerCase() : '';
  if (w === 'connected') return 'on'; if (w === 'connecting' || w === 'happyeyeballs') return 'starting'; if (w === 'disconnected' || w === 'disconnecting') return 'off';
  if (/unable to connect to the cloudflarewarp daemon|daemon/i.test(t)) return 'stopped';
  return 'unknown';
}
function warpStats(text) {
  const t = String(text || ''), num = (re) => { const m = re.exec(t); return m ? +m[1] : null; }, p = /tunnel protocol:\s*(\w+)/i.exec(t);
  return { protocol: p ? p[1] : null, latency: num(/latency:\s*([\d.]+)\s*ms/i), loss: num(/loss:\s*([\d.]+)\s*%/i) };
}
// The address is shortened before it goes anywhere, so a shared screen does not reveal it.
function trace(text) {
  const o = Object.fromEntries(String(text || '').split('\n').map((l) => l.trim().split('=')).filter((x) => x.length === 2)), ip = o.ip || '';
  const hidden = /^\d+\.\d+\.\d+\.\d+$/.test(ip) ? ip.split('.').slice(0, 2).join('.') + '.x.x' : /^[\da-f:]+$/i.test(ip) && ip.includes(':') ? ip.split(':').slice(0, 2).join(':') + ':x' : null;
  return { country: /^[A-Z]{2}$/.test(o.loc) ? o.loc : null, city: /^[A-Z]{3}$/.test(o.colo) ? o.colo : null, warp: o.warp === 'on' || o.warp === 'plus', address: hidden };
}
// Is it worth keeping the VPN on while playing?
function verdict(before, after) {
  if (after == null) return null; if (before == null) return after <= 50 ? { grade: 'great', text: 'Your ping is low enough for any game with the VPN on.' } : after <= 100 ? { grade: 'ok', text: 'Fine for most games. Turn the VPN off for competitive shooters.' } : { grade: 'poor', text: 'Your ping is high. Turn the VPN off before you play online.' };
  const add = Math.round(after - before);
  if (add <= 5) return { grade: 'great', text: add < -3 ? `The VPN takes a quicker route and saves you ${-add} ms. Leave it on.` : 'The VPN makes no difference you would feel. Leave it on while you play.' };
  if (add <= 20 && after <= 80) return { grade: 'ok', text: `The VPN adds ${add} ms. Fine for most games. Turn it off for competitive shooters.` };
  return { grade: 'poor', text: `The VPN adds ${add} ms. Turn it off before you play online.` };
}
module.exports = { WARP, warpStatus, warpStats, trace, verdict };
