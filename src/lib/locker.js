// Locks private messages on this PC before they leave it. Uses only Node's built-in crypto: X25519 to agree on a key,
// HKDF to make a fresh one for every message, and AES-256-GCM to lock it and detect any change.
const C = require('crypto');
const P8 = Buffer.from('302e020100300506032b656e04220420', 'hex'), SPKI = Buffer.from('302a300506032b656e032100', 'hex');
const priv = (b) => C.createPrivateKey({ key: Buffer.concat([P8, Buffer.from(b, 'base64')]), format: 'der', type: 'pkcs8' }), pub = (b) => { const k = Buffer.from(b, 'base64'); if (k.length !== 32) throw new Error('Bad key'); return C.createPublicKey({ key: Buffer.concat([SPKI, k]), format: 'der', type: 'spki' }); };
function newKeys() { const k = C.generateKeyPairSync('x25519'); return { pub: k.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64'), priv: k.privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32).toString('base64') }; }
// Who sent it, who it is for and its number are all part of the lock, so the server cannot shuffle messages around.
const label = (from, to, uid) => Buffer.from(`rigscout-dm-1|${from}|${to}|${uid}`);
const keyFor = (myPriv, theirPub, salt, info) => { const s = C.diffieHellman({ privateKey: priv(myPriv), publicKey: pub(theirPub) }); if (s.every((x) => x === 0)) throw new Error('Bad key'); return Buffer.from(C.hkdfSync('sha256', s, salt, info, 32)); };
function lock(text, { from, to, uid, myPriv, theirPub }) {
  const body = Buffer.from(JSON.stringify({ t: text, at: Date.now() })), size = Math.ceil((body.length + 4) / 128) * 128, plain = Buffer.alloc(size); plain.writeUInt32BE(body.length, 0); body.copy(plain, 4); // padded, so length gives little away
  const salt = C.randomBytes(16), iv = C.randomBytes(12), info = label(from, to, uid), c = C.createCipheriv('aes-256-gcm', keyFor(myPriv, theirPub, salt, info), iv); c.setAAD(info);
  const ct = Buffer.concat([c.update(plain), c.final()]); return Buffer.concat([Buffer.from([1]), salt, iv, c.getAuthTag(), ct]).toString('base64');
}
function unlock(box, { from, to, uid, myPriv, theirPub }) {
  const b = Buffer.from(box, 'base64'); if (b[0] !== 1 || b.length < 45 + 128) throw new Error('Unreadable');
  const salt = b.subarray(1, 17), iv = b.subarray(17, 29), info = label(from, to, uid), d = C.createDecipheriv('aes-256-gcm', keyFor(myPriv, theirPub, salt, info), iv, { authTagLength: 16 }); d.setAAD(info); d.setAuthTag(b.subarray(29, 45));
  const plain = Buffer.concat([d.update(b.subarray(45)), d.final()]), n = plain.readUInt32BE(0); if (n > plain.length - 4) throw new Error('Unreadable'); const j = JSON.parse(plain.subarray(4, 4 + n).toString()); return { text: String(j.t), at: +j.at || 0 };
}
// Two people who see the same number know nobody swapped a key between them.
function safety(a, b) { const h = C.createHash('sha256').update('rigscout-safety-1').update([a.id + a.pub, b.id + b.pub].sort().join('|')).digest(); let s = ''; for (let i = 0; i < 6; i++) s += String(h.readUInt32BE(i * 4) % 100000).padStart(5, '0') + ' '; return s.trim(); }
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const newCode = () => { const b = C.randomBytes(24); return [...b].map((x) => ABC[x & 31]).join('').replace(/(.{4})(?=.)/g, '$1-'); }, tidy = (c) => String(c || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
const stretch = (code, salt) => C.scryptSync(tidy(code), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
function pack(keys, code) { const salt = C.randomBytes(16), iv = C.randomBytes(12), c = C.createCipheriv('aes-256-gcm', stretch(code, salt), iv), ct = Buffer.concat([c.update(JSON.stringify(keys)), c.final()]); return Buffer.concat([salt, iv, c.getAuthTag(), ct]).toString('base64'); }
function unpack(box, code) { const b = Buffer.from(box, 'base64'), d = C.createDecipheriv('aes-256-gcm', stretch(code, b.subarray(0, 16)), b.subarray(16, 28), { authTagLength: 16 }); d.setAuthTag(b.subarray(28, 44)); return JSON.parse(Buffer.concat([d.update(b.subarray(44)), d.final()]).toString()); }
module.exports = { newKeys, lock, unlock, safety, newCode, tidy, pack, unpack };
