// The website and the app must open each other's private messages, and refuse anything that was changed.
const a = require('assert/strict'), { test: t } = require('node:test'), K = require('../src/lib/locker'); globalThis.self = globalThis; require('../docs/site/scrypt.js'); const V = require('../docs/site/vault.js');
t('the website locks and opens private messages like the app', async () => {
  const from = '00000000-0000-4000-8000-000000000001', to = '00000000-0000-4000-8000-000000000002', uid = '00000000-0000-4000-8000-000000000003', A = K.newKeys(), B = K.newKeys(), code = K.newCode();
  const web = (await V.unpack(K.pack([A], code), ' ' + code.toLowerCase().replace(/0/g, 'o')))[0]; a.equal(web.pub, A.pub); a.equal(web.mine.extractable, false); await a.rejects(V.unpack(K.pack([A], code), K.newCode()));
  const one = await V.lock('hello from the web \u{1F44B}', { from, to, uid, mine: web.mine, theirs: B.pub }); a.equal(K.unlock(one, { from, to, uid, myPriv: B.priv, theirPub: A.pub }).text, 'hello from the web \u{1F44B}');
  const two = K.lock('hello from the app', { from: to, to: from, uid, myPriv: B.priv, theirPub: A.pub }), o = { from: to, to: from, uid, mine: web.mine, theirs: B.pub }; a.equal((await V.unlock(two, o)).text, 'hello from the app');
  const bad = Buffer.from(two, 'base64'); bad[60] ^= 1; await a.rejects(V.unlock(bad.toString('base64'), o)); await a.rejects(V.unlock(two, { ...o, uid: to })); await a.rejects(V.lock('x', { from, to, uid, mine: web.mine, theirs: Buffer.alloc(32).toString('base64') }));
  const made = await V.create(), back = K.unpack(made.backup, made.code); a.equal(back[0].pub, made.pub); a.equal(K.unlock(await V.lock('hi', { from, to, uid, mine: made.keys[0].mine, theirs: B.pub }), { from, to, uid, myPriv: B.priv, theirPub: back[0].pub }).text, 'hi');
  a.equal(await V.safety({ id: from, pub: A.pub }, { id: to, pub: B.pub }), K.safety({ id: from, pub: A.pub }, { id: to, pub: B.pub }));
});
