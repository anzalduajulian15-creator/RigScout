// Sites the app may open in the browser. Links from deal feeds go through this too.
const SITES = ['tomshardware.com', 'slickdeals.net', 'bestbuy.com', 'newegg.com', 'amazon.com', 'pcpartpicker.com', 'steampowered.com', 'github.com', 'pawnio.eu', 'nvidia.com', 'amd.com', 'intel.com', 'microsoft.com'];
function linkAllowed(u) {
  let x; try { x = new URL(String(u)); } catch { return false; }
  return x.protocol === 'https:' && !x.username && !x.password && !x.port && SITES.some((s) => x.hostname === s || x.hostname.endsWith('.' + s));
}
// Stop reading a reply that is far bigger than it should be.
async function readCapped(res, max) {
  if (new URL(res.url || 'https://x').protocol !== 'https:') throw new Error('Not a secure address');
  const parts = []; let n = 0; const r = res.body.getReader();
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { await r.cancel(); throw new Error('Reply was too large'); } parts.push(value); }
  return Buffer.concat(parts).toString('utf8');
}
module.exports = { linkAllowed, readCapped, SITES };
