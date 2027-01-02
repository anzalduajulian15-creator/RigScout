// The achievements a game itself has on Steam, read from your own public profile page. Shown as they are, with Steam's figure for how rare each one is.
const plain = (s, n) => String(s || '').replace(/&(#?\w{2,6});/g, (m, k) => ({ __proto__: null, amp: '&', quot: '"', lt: '<', gt: '>', apos: "'", '#39': "'" })[k] ?? m).replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
// Plain searches instead of patterns, so a broken or hostile reply of any shape is read in one pass and cannot keep the app busy.
const part = (x, tag) => { const i = x.indexOf(`<${tag}>`); if (i < 0) return ''; const j = x.indexOf(`</${tag}>`, i); if (j < 0) return ''; const v = x.slice(i + tag.length + 2, Math.min(j, i + 700)), c = v.startsWith('<![CDATA['); return c ? v.slice(9).split(']]>')[0] : v.includes('<') ? '' : v; };
// Only pictures from Steam's own picture server are ever used.
const icon = (u) => { const m = /\/images\/apps\/(\d{1,9})\/([0-9a-f]{40})\.(jpg|png)$/i.exec(String(u).trim()); return m ? `https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${m[1]}/${m[2].toLowerCase()}.${m[3].toLowerCase()}` : null; };
const OPEN = '<achievement closed="', CLOSE = '</achievement>';
function read(xml, most = 1000) {
  const s = String(xml || '').slice(0, 12e6), out = [];
  for (let pos = 0, end; out.length < most && (end = s.indexOf(CLOSE, pos)) >= 0; pos = end + CLOSE.length) {
    const near = s.slice(Math.max(pos, end - 4500), end), i = near.lastIndexOf(OPEN); if (i < 0 || !/^[01]">/.test(near.substr(i + OPEN.length, 3))) continue;
    const got = near[i + OPEN.length] === '1', x = near.slice(i + OPEN.length + 3), name = plain(part(x, 'name'), 90); if (!name) continue;
    out.push({ api: part(x, 'apiname').toLowerCase().slice(0, 120), name, text: plain(part(x, 'description'), 220), icon: icon(part(x, got ? 'iconClosed' : 'iconOpen')) || icon(part(x, 'iconClosed')), got, at: got ? (+part(x, 'unlockTimestamp') || 0) * 1000 || null : null });
  }
  return out;
}
// Yours first, newest on top. After that the ones most players have, because those are the easiest next.
function sort(list, percents) {
  const p = new Map((percents || []).map((x) => [String(x.name).toLowerCase(), +x.percent])); for (const a of list) a.world = p.has(a.api) && p.get(a.api) >= 0 ? p.get(a.api) : null;
  return [...list].sort((a, b) => b.got - a.got || (a.got ? (b.at || 0) - (a.at || 0) : (b.world ?? -1) - (a.world ?? -1)));
}
module.exports = { read, sort, icon };
