// Locks and opens private messages in this browser, in exactly the same way as the app. Uses the browser's own crypto.
// The key is opened with the recovery code, stays in memory, and is gone when the page closes.
self.rwVault = (() => { 'use strict';
const S = crypto.subtle, te = new TextEncoder(), td = new TextDecoder(), un64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)), to64 = (b) => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
const join = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; }, rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const P8 = Uint8Array.from([48, 46, 2, 1, 0, 48, 5, 6, 3, 43, 101, 110, 4, 34, 4, 32]), X = { name: 'X25519' };
const priv = (k) => S.importKey('pkcs8', join(P8, un64(k)), X, false, ['deriveBits']), pub = (k) => { const b = un64(k); if (b.length !== 32) throw new Error('Bad key'); return S.importKey('raw', b, X, false, []); };
const label = (from, to, uid) => te.encode(`rigscout-dm-1|${from}|${to}|${uid}`);
async function keyFor(mine, theirs, salt, info, use) {
  const s = new Uint8Array(await S.deriveBits({ name: 'X25519', public: await pub(theirs) }, mine, 256)); if (s.every((x) => x === 0)) throw new Error('Bad key');
  return S.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info }, await S.importKey('raw', s, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, [use]);
}
async function lock(text, { from, to, uid, mine, theirs }) {
  const body = te.encode(JSON.stringify({ t: text, at: Date.now() })), plain = new Uint8Array(Math.ceil((body.length + 4) / 128) * 128); new DataView(plain.buffer).setUint32(0, body.length); plain.set(body, 4);
  const salt = rnd(16), iv = rnd(12), info = label(from, to, uid), c = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv, additionalData: info }, await keyFor(mine, theirs, salt, info, 'encrypt'), plain)), n = c.length - 16;
  return to64(join(Uint8Array.of(1), salt, iv, c.subarray(n), c.subarray(0, n)));
}
async function unlock(box, { from, to, uid, mine, theirs }) {
  const b = un64(box); if (b[0] !== 1 || b.length < 173) throw new Error('Unreadable'); const info = label(from, to, uid);
  const p = new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: b.subarray(17, 29), additionalData: info }, await keyFor(mine, theirs, b.subarray(1, 17), info, 'decrypt'), join(b.subarray(45), b.subarray(29, 45)))), n = new DataView(p.buffer).getUint32(0);
  if (n > p.length - 4) throw new Error('Unreadable'); const j = JSON.parse(td.decode(p.subarray(4, 4 + n))); return { text: String(j.t), at: +j.at || 0 };
}
const tidy = (c) => String(c || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, ''), stretch = (code, salt, use) => S.importKey('raw', self.rwScrypt(te.encode(tidy(code)), salt), 'AES-GCM', false, [use]);
async function unpack(box, code) { const b = un64(box), k = JSON.parse(td.decode(await S.decrypt({ name: 'AES-GCM', iv: b.subarray(16, 28) }, await stretch(code, b.subarray(0, 16), 'decrypt'), join(b.subarray(44), b.subarray(28, 44))))); return Promise.all(k.map(async (x) => ({ pub: x.pub, mine: await priv(x.priv) }))); }
async function create() {
  const k = await S.generateKey(X, true, ['deriveBits']), raw = { pub: to64(await S.exportKey('raw', k.publicKey)), priv: to64(new Uint8Array(await S.exportKey('pkcs8', k.privateKey)).subarray(-32)) }, ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', code = [...rnd(24)].map((x) => ABC[x & 31]).join('').replace(/(.{4})(?=.)/g, '$1-');
  const salt = rnd(16), iv = rnd(12), c = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await stretch(code, salt, 'encrypt'), te.encode(JSON.stringify([raw])))), n = c.length - 16;
  return { code, pub: raw.pub, backup: to64(join(salt, iv, c.subarray(n), c.subarray(0, n))), keys: [{ pub: raw.pub, mine: await priv(raw.priv) }] };
}
async function safety(a, b) { const h = new DataView(await S.digest('SHA-256', te.encode('rigscout-safety-1' + [a.id + a.pub, b.id + b.pub].sort().join('|')))); let s = ''; for (let i = 0; i < 6; i++) s += String(h.getUint32(i * 4) % 100000).padStart(5, '0') + ' '; return s.trim(); }
const works = async () => { try { await S.generateKey(X, false, ['deriveBits']); return true; } catch { return false; } };
return { lock, unlock, unpack, create, safety, works };
})();
if (typeof module !== 'undefined') module.exports = self.rwVault;
