// Keeps a list of every place RigScout has contacted since it opened, and why. It is never saved or sent.
const WHY = [['steamstatic.com', 'Game pictures'], ['steampowered.com', 'Game details, prices and service status'], ['steamcommunity.com', 'Your public Steam profile and friends'], ['githubusercontent.com', 'RigScout settings'], ['github.com', 'New versions of RigScout'], ['supabase.co', 'RigScout community: your profile and chat'], ['discordstatus.com', 'Service status'], ['cloudflarestatus.com', 'Service status'], ['status.epicgames.com', 'Service status'], ['discord.com', 'Discord linking and server list'], ['discordapp.com', 'Discord pictures'], ['xboxlive.com', 'Your Xbox profile'], ['xbl.io', 'Your Xbox Gamerscore'], ['live.com', 'Xbox sign-in'], ['microsoftonline.com', 'Xbox sign-in'], ['gog.com', 'Game pictures'], ['gog-statics.com', 'Game pictures'], ['cheapshark.com', 'Game prices in the shop'], ['tomshardware.com', 'Deals and news'], ['slickdeals.net', 'Deals'], ['bestbuy.com', 'Live prices, with your own key'], ['cloudflare.com', 'Internet test and VPN check'], ['amazonaws.com', 'Ping by game region'], ['1.1.1.1', 'Live ping'], ...['news.xbox.com', 'blog.playstation.com', 'nintendolife.com', 'store.epicgames.com', 'pcgamer.com', 'eurogamer.net', 'gamespot.com', 'feedburner.com'].map((s) => [s, 'News headlines'])];
function makeContacts() {
  const seen = new Map();
  return {
    note(u, why) { let host; try { const x = new URL(String(u)); if (!/^(https?|wss?):$/.test(x.protocol)) return; host = x.hostname; } catch { return; } const was = seen.get(host), w = why || (WHY.find(([s]) => host === s || host.endsWith('.' + s)) || [])[1] || 'Other'; seen.set(host, { host, why: w, at: Date.now(), n: (was ? was.n : 0) + 1 }); },
    list: () => [...seen.values()].sort((a, b) => b.at - a.at),
  };
}
module.exports = { makeContacts };
