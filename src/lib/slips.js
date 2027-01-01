// Turns an error into a short note without anything private in it: no user name, folders, addresses, keys or numbers that point to a person.
const os = require('os');
function clean(t, user = (() => { try { return os.userInfo().username; } catch { return ''; } })()) {
  let s = String(t == null ? '' : t).slice(0, 4000).replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f]+/g, ' ');
  s = s.replace(/file:\/\/\/?/gi, '').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '(email)').replace(/\bhttps?:\/\/([\w.-]+)[^\s'")\]]*/gi, (_m, h) => `https://${h}/...`);
  // A path keeps only the file's name when the file is ours. Every other path is gone.
  s = s.replace(/(?:(?<![a-z])[a-z]:(?!\/\/)|\\\\[\w.$-]+|~|(?<![\w.])\/(?:home|users|tmp|mnt|root|var|opt))[\\/][^\n:*?"<>|]*?(?=:\d|["'<>|\n)]|$)/gi, (m) => { const n = m.split(/[\\/]/).pop().trim(); return /^[\w-]+\.(js|mjs|ps1|html|css|dll|node)$/.test(n) ? n : '(a file)'; });
  s = s.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '(address)').replace(/\b(?:[0-9a-f]{1,4}:){3,}[0-9a-f:]+\b/gi, '(address)').replace(/\b[0-9a-f]{8}-[0-9a-f-]{20,}\b/gi, '(id)').replace(/\b(?=[\w-]*\d)[\w-]{24,}\b/g, '(id)').replace(/\b\d{7,}\b/g, '(number)');
  if (user && user.length > 2) s = s.replace(new RegExp(user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '(name)');
  return s.replace(/[ ]{2,}/g, ' ').trim();
}
// The message and the first places in our own code. Nothing else of the trace is kept.
function note(where, e) {
  const msg = clean((e && e.message) || e || 'Unknown').split('\n')[0].slice(0, 240), at = [...String((e && e.stack) || '').matchAll(/([\w-]+\.(?:js|mjs)):(\d+)(?::\d+)?/g)].map((m) => `${m[1]}:${m[2]}`).filter((x, i, l) => l.indexOf(x) === i).slice(0, 4).join(' < ');
  return { where: String(where).replace(/[^a-z0-9 .:-]/gi, '').slice(0, 40), what: msg || 'Unknown', at };
}
const sign = (n) => require('crypto').createHash('sha256').update([n.where, n.what.replace(/\d+/g, '#'), n.at].join('|')).digest('hex').slice(0, 16);
module.exports = { clean, note, sign };
