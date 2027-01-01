// Headlines for each platform. RigWingman shows the title and where it came from, and opens the original site to read it.
const FEEDS = {
  steam: [['Steam', 'https://store.steampowered.com/feeds/news.xml']], xbox: [['Xbox Wire', 'https://news.xbox.com/en-us/feed/']], playstation: [['PlayStation Blog', 'https://blog.playstation.com/feed/']], nintendo: [['Nintendo Life', 'https://www.nintendolife.com/feeds/latest']], epic: [['Epic Games Store', 'https://store.epicgames.com/blog/rss/?lang=en-US']],
  all: [['PC Gamer', 'https://www.pcgamer.com/rss/'], ['Eurogamer', 'https://www.eurogamer.net/feed'], ['GameSpot', 'https://www.gamespot.com/feeds/game-news/']],
};
// These launchers have no feed of their own, so they get the stories from gaming sites that mention their games.
const WORDS = { riot: /valorant|league of legends|riot games|teamfight tactics|\b2xko\b/i, battlenet: /blizzard|overwatch|diablo|warcraft|hearthstone|starcraft|call of duty|battle\.net/i, gog: /\bgog\b|cd projekt|cyberpunk|witcher/i, ubisoft: /ubisoft|assassin.s creed|rainbow six|far cry|the division|ghost recon|just dance/i, ea: /\bea\b|electronic arts|battlefield|apex legends|the sims|\bea sports\b|mass effect|dragon age|need for speed/i, epic: /fortnite|epic games|unreal/i, xbox: /xbox|game pass|halo|forza/i, steam: /\bsteam\b|valve|steam deck/i };
const NAMES = { all: 'All gaming', steam: 'Steam', xbox: 'Xbox', playstation: 'PlayStation', nintendo: 'Nintendo', epic: 'Epic Games', battlenet: 'Battle.net', riot: 'Riot', ea: 'EA', ubisoft: 'Ubisoft', gog: 'GOG' };
const text = (s, n) => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]{0,2000}>/g, ' ').replace(/&#(\d{1,6});/g, (_, d) => { try { return String.fromCodePoint(+d); } catch { return ''; } }).replace(/&#x([0-9a-f]{1,5});/gi, (_, d) => { try { return String.fromCodePoint(parseInt(d, 16)); } catch { return ''; } }).replace(/&quot;/g, '"').replace(/&apos;|&rsquo;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
function parse(xml, source) {
  const out = []; let at = 0; xml = String(xml || '');
  for (let i = 0; i < 80; i++) {
    const a = xml.slice(at).search(/<(item|entry)[\s>]/); if (a < 0) break; const from = at + a, end = xml.indexOf(xml.startsWith('<item', from) ? '</item>' : '</entry>', from); if (end < 0) break; const x = xml.slice(from, Math.min(end, from + 60000)); at = end + 6;
    const tag = (n) => { const o = new RegExp(`<${n}(?:\\s[^>]{0,300})?>`).exec(x); if (!o) return ''; const e = x.indexOf(`</${n}>`, o.index); return e < 0 ? '' : x.slice(o.index + o[0].length, e); };
    const href = /<link[^>]{0,200}href="([^"]{1,600})"/.exec(x), link = text(tag('link'), 600) || (href ? href[1] : ''), title = text(tag('title'), 160), date = Date.parse(text(tag('pubDate') || tag('published') || tag('updated') || tag('dc:date'), 60)) || 0; let u; try { u = new URL(link); } catch { continue; }
    if (title && u.protocol === 'https:') out.push({ title, link: u.href, source, date });
  }
  return out;
}
// Notes from RigWingman itself, kept in docs/updates.json. They are plain text only.
function updates(j) {
  return (Array.isArray(j) ? j : []).slice(0, 50).filter((x) => x && /^\d{4}-\d\d-\d\d$/.test(x.date) && Date.parse(x.date) && typeof x.title === 'string' && typeof x.text === 'string')
    .map((x) => ({ date: x.date, title: text(x.title, 80), text: text(x.text, 400) })).filter((x) => x.title && x.text).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
}
function steamGame(j, name) { return [].concat((j && j.appnews && j.appnews.newsitems) || []).filter((n) => n && n.title && n.gid).slice(0, 5).map((n) => ({ title: text(n.title, 160), link: `https://store.steampowered.com/news/app/${+n.appid || 0}/view/${String(n.gid).replace(/\D/g, '')}`, source: name, date: (+n.date || 0) * 1000 })); }
module.exports = { updates, FEEDS, WORDS, NAMES, parse, steamGame };
