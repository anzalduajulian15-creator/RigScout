// The lock for game saves in the cloud. Everything here happens on this PC; what leaves it cannot be read without the key.
// One random key locks every save. That key is itself locked three ways: with the save password, with a recovery code on paper,
// and split between RigWingman and a helper. No single one of those two halves says anything about the key.
const C = require('crypto'), Z = require('zlib'), { tidy, newCode } = require('./locker');
const VER = 1, b64 = (b) => Buffer.from(b).toString('base64'), un = (s, n) => { const b = Buffer.from(String(s || ''), 'base64'); if (n && b.length !== n) throw new Error('That does not fit.'); return b; };
const stretch = (text, salt) => new Promise((ok, no) => C.scrypt(String(text).normalize('NFKC'), salt, 32, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));
function seal(key, data, label) { const iv = C.randomBytes(12), c = C.createCipheriv('aes-256-gcm', key, iv); c.setAAD(Buffer.from(label)); const ct = Buffer.concat([c.update(data), c.final()]); return Buffer.concat([Buffer.from([VER]), iv, c.getAuthTag(), ct]); }
function open(key, box, label) { const b = Buffer.from(box); if (b[0] !== VER || b.length < 29) throw new Error('This was not made by RigWingman.'); const d = C.createDecipheriv('aes-256-gcm', key, b.subarray(1, 13), { authTagLength: 16 }); d.setAAD(Buffer.from(label)); d.setAuthTag(b.subarray(13, 29)); return Buffer.concat([d.update(b.subarray(29)), d.final()]); }
const sub = (key, what) => Buffer.from(C.hkdfSync('sha256', key, Buffer.alloc(0), 'rigwingman-vault-1|' + what, 32));
const newKey = () => C.randomBytes(32), mark = (key) => sub(key, 'mark').subarray(0, 12).toString('hex');

// ---- Password and paper code ----
// The server sees a salt and a locked key. Guessing a password means 128 MB of memory and a good part of a second per try.
function weak(pw) { const s = String(pw || ''); if (s.length < 10) return 'Use at least 10 characters. Three or four random words work well.'; if (new Set(s).size < 5 || /^(.{1,3})\1+$/.test(s) || /^(password|qwerty|1234|letmein|rigwingman|iloveyou)/i.test(s)) return 'That one is easy to guess. Three or four random words work well.'; return null; }
async function wrap(key, secret, kind) { const salt = C.randomBytes(16); return b64(Buffer.concat([salt, seal(await stretch(kind === 'code' ? tidy(secret) : secret, salt), key, 'wrap|' + kind)])); }
async function unwrap(box, secret, kind) { const b = un(box); try { return open(await stretch(kind === 'code' ? tidy(secret) : secret, b.subarray(0, 16)), b.subarray(16), 'wrap|' + kind); } catch { throw new Error(kind === 'code' ? 'That code does not open your saves. Check every letter.' : 'That is not your save password.'); } }

// ---- Helpers ----
// For each helper the key is hidden behind two random halves. RigWingman keeps one half and the locked key, the helper has the other half.
// Two helpers together have two halves of different pairs, which is nothing.
function split(key, n) { const id = C.randomBytes(6).toString('hex'), ours = C.randomBytes(32), theirs = C.randomBytes(32), both = Buffer.from(C.hkdfSync('sha256', Buffer.concat([ours, theirs]), Buffer.from(id), 'rigwingman-vault-1|helper', 32)); return { id, name: String(n || '').slice(0, 40), ours: b64(ours), box: b64(seal(both, key, 'helper|' + id)), theirs: card(id, theirs) }; }
function join(ours, box, paper) { const { id, half } = read(paper), both = Buffer.from(C.hkdfSync('sha256', Buffer.concat([un(ours, 32), half]), Buffer.from(id), 'rigwingman-vault-1|helper', 32)); try { return open(both, un(box), 'helper|' + id); } catch { throw new Error('This helper code belongs to another set of saves.'); } }
// A helper's half as something a person can type from paper: groups of letters that leave out the ones that look alike, with a check at the end.
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function to32(b) { let out = '', bits = 0, v = 0; for (const x of b) { v = (v << 8) | x; bits += 8; while (bits >= 5) { bits -= 5; out += ABC[(v >>> bits) & 31]; v &= (1 << bits) - 1; } } if (bits) out += ABC[(v << (5 - bits)) & 31]; return out; }
function from32(s) { const out = []; let bits = 0, v = 0; for (const c of s) { const i = ABC.indexOf(c); if (i < 0) throw new Error('That code has a letter that cannot be in it.'); v = (v << 5) | i; bits += 5; if (bits >= 8) { bits -= 8; out.push((v >>> bits) & 255); v &= (1 << bits) - 1; } } return Buffer.from(out); }
const check = (b) => C.createHash('sha256').update('rigwingman-card').update(b).digest().subarray(0, 2);
function card(id, half) { const b = Buffer.concat([Buffer.from(id, 'hex'), half]); return to32(Buffer.concat([b, check(b)])).replace(/(.{4})(?=.)/g, '$1-'); }
function read(paper) { const b = from32(tidy(paper)); if (b.length !== 40) throw new Error('That code is too short or too long. It has 16 groups of 4.'); const body = b.subarray(0, 38); if (!check(body).equals(b.subarray(38))) throw new Error('One letter in that code is wrong. Check it again.'); return { id: body.subarray(0, 6).toString('hex'), half: Buffer.from(body.subarray(6)) }; }

// ---- The saves themselves ----
// A save becomes one packed, locked file. Names and folders are inside the lock. Its game, its number and its order are part of the lock,
// so nobody can swap one for another or hand back an old one as if it were new.
const label = (owner, game, n) => `save|${owner}|${game}|${n}`, LIMIT = 200e6, FILES = 5000, PAD = 65536;
function pack(files) { // [{ path: 'a/b.sav', data: Buffer, at }]
  const head = [], parts = []; let at = 0; for (const f of files) { if (!fine(f.path)) throw new Error('A file name in this save cannot be stored.'); head.push([f.path, f.data.length, Math.round(f.at || 0), C.createHash('sha256').update(f.data).digest('base64').slice(0, 22)]); parts.push(f.data); at += f.data.length; }
  if (at > LIMIT || head.length > FILES) throw new Error('This save is too big for the cloud.'); const h = Buffer.from(JSON.stringify(head)), n = Buffer.alloc(4); n.writeUInt32BE(h.length); return Buffer.concat([n, h, ...parts]);
}
// Only plain names below the game's own folder. No way up, no drive letters, no streams, and none of the names Windows treats as devices.
const fine = (p) => typeof p === 'string' && p.length > 0 && p.length < 240 && p.split('/').every((s) => s && s !== '.' && s !== '..' && !/[\\:*?"<>|\u0000-\u001f]/.test(s) && !/[. ]$/.test(s) && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s));
// A save folder holds data. A program in there did not come from a game, so it is never written back.
const RUNS = /\.(exe|dll|com|scr|pif|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|msi|msp|reg|lnk|url|cpl|jar|sys|inf|scf|appref-ms)$/i;
function unpack(b) {
  const n = b.readUInt32BE(0); if (n > b.length - 4 || n > 5e6) throw new Error('This save is damaged.'); let head; try { head = JSON.parse(b.subarray(4, 4 + n).toString()); } catch { throw new Error('This save is damaged.'); } if (!Array.isArray(head) || head.length > FILES) throw new Error('This save is damaged.');
  let at = 4 + n; const out = [], seen = new Set(); for (const x of head) { const [p, len, when, sum] = Array.isArray(x) ? x : []; if (!fine(p) || RUNS.test(p) || seen.has(p.toLowerCase()) || !Number.isInteger(len) || len < 0 || at + len > b.length) throw new Error('This save holds something that does not belong there, so nothing was written.'); seen.add(p.toLowerCase()); const data = b.subarray(at, at + len); at += len; if (C.createHash('sha256').update(data).digest('base64').slice(0, 22) !== sum) throw new Error('This save is damaged.'); out.push({ path: p, data, at: +when || 0 }); } return out;
}
function lockSave(key, { owner, game, n }, files) { const raw = Z.gzipSync(pack(files), { level: 6 }), size = Math.ceil((raw.length + 4) / PAD) * PAD, b = Buffer.alloc(size); b.writeUInt32BE(raw.length); raw.copy(b, 4); return seal(sub(key, 'saves'), b, label(owner, game, n)); }
function openSave(key, { owner, game, n }, box) { let b; try { b = open(sub(key, 'saves'), box, label(owner, game, n)); } catch { throw new Error('This copy was changed or belongs to other saves, so it was not used.'); } const len = b.readUInt32BE(0); if (len > b.length - 4) throw new Error('This save is damaged.'); return unpack(Z.gunzipSync(b.subarray(4, 4 + len), { maxOutputLength: LIMIT + 6e6 })); }
// The name of a game in the cloud is a code too. RigWingman's server can count saves, but it cannot see which games they are from.
const alias = (key, game) => C.createHmac('sha256', sub(key, 'names')).update(game).digest('hex').slice(0, 24);
module.exports = { newKey, newCode, mark, weak, wrap, unwrap, split, join, read, card, lockSave, openSave, pack, unpack, alias, fine, RUNS, LIMIT };
