// Sites the app may open in the browser. Links from deal feeds go through this too.
const SITES = ['rigwingman.com', 'modrinth.com', 'nexusmods.com', 'thunderstore.io', 'curseforge.com', 'mods.factorio.com', 'fabricmc.net', 'neoforged.net', 'tomshardware.com', 'slickdeals.net', 'bestbuy.com', 'newegg.com', 'amazon.com', 'pcpartpicker.com', 'steampowered.com', 'github.com', 'pawnio.eu', 'nvidia.com', 'amd.com', 'intel.com', 'microsoft.com', 'wikipedia.org', 'bing.com', 'xbl.io', 'steamcommunity.com', 'xbox.com', 'playstation.com', 'nintendo.com', 'nintendolife.com', 'epicgames.com', 'gog.com', 'cheapshark.com', 'pcgamer.com', 'eurogamer.net', 'gamespot.com', 'youtube.com', 'youtu.be', 'twitch.tv', 'one.one.one.one', 'anzalduajulian15-creator.github.io', 'ko-fi.com', 'discordstatus.com', 'cloudflarestatus.com', 'discord.gg', 'buymeacoffee.com', 'obsproject.com', 'missingkids.org', 'cybertip.org', 'ftc.gov', 'stopncii.org', 'python.org', 'scratch.mit.edu', 'freecodecamp.org', 'godotengine.org', 'code.visualstudio.com', 'bazzite.gg', 'linuxmint.com', 'ubuntu.com', 'fedoraproject.org', 'rufus.ie', 'etcher.balena.io', 'protondb.com', 'gamingonlinux.com', 'torproject.org'];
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
// The support button may only ever point at a creator page on one of these sites.
const supportLink = (u) => (typeof u === 'string' && /^https:\/\/(ko-fi\.com|buymeacoffee\.com|github\.com\/sponsors)\/[A-Za-z0-9_-]{1,60}$/.test(u) ? u : null);
// The stores' own picture servers, and nothing else.
const pictureFrom = (u) => { try { const x = new URL(String(u)); return x.protocol === 'https:' && !x.username && !x.port && /(^|\.)(steamstatic\.com|xboxlive\.com|gog-statics\.com)$|^(store-images\.s-microsoft\.com|[a-z]{1,3}cdn\.thunderstore\.io)$/.test(x.hostname); } catch { return false; } };
module.exports = { pictureFrom, supportLink, linkAllowed, readCapped, SITES };
