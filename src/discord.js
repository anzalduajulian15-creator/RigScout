// Discord: proves who you are on Discord's own page, shows what you play if you ask for it, and opens Discord to talk.
// RigWingman never sees a Discord password, and it throws the pass away as soon as your account is linked.
const http = require('http'), net = require('net'), crypto = require('crypto');
const PORT = 47831, BACK = `http://127.0.0.1:${PORT}/callback`, isId = (v) => /^\d{15,22}$/.test(String(v || '')), b64 = (b) => b.toString('base64url');
const page = (t) => `<!doctype html><meta charset="utf-8"><title>RigWingman</title><body style="font:600 22px system-ui;background:#1b1547;color:#fff;display:grid;place-content:center;height:95vh;text-align:center">${t}</body>`;
module.exports = function makeDiscord({ fetch: ask, open, cfg, playing, enabled }) {
  let busy = null, pipe = null, ready = false, last = '', timer = null;
  async function pass() {
    const c = await cfg(); if (!c || !isId(c.client)) throw new Error('Discord linking is not switched on yet.'); if (busy) busy.close();
    const verifier = b64(crypto.randomBytes(48)), state = b64(crypto.randomBytes(24)), code = await new Promise((ok, no) => {
      const srv = http.createServer((q, r) => {
        const u = new URL(q.url, BACK); r.setHeader('Connection', 'close'); r.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'"); r.setHeader('Content-Type', 'text/html; charset=utf-8');
        // Only the browser tab RigWingman opened knows this value. Anything else is ignored.
        const s = Buffer.from(u.searchParams.get('state') || ''), w = Buffer.from(state); if (q.method !== 'GET' || q.headers.host !== `127.0.0.1:${PORT}` || u.pathname !== '/callback' || s.length !== w.length || !crypto.timingSafeEqual(s, w)) { r.statusCode = 404; return r.end(); }
        const got = u.searchParams.get('code'); r.end(page(got ? 'Done. You can close this tab and go back to RigWingman.' : 'Nothing was linked. You can close this tab.')); done(); return got ? ok(got) : no(new Error('You said no on Discord\u2019s page, so nothing was linked.'));
      }), t = setTimeout(() => { done(); no(new Error('The Discord sign-in ran out of time. Try again.')); }, 180000), done = () => { clearTimeout(t); srv.close(); busy = null; };
      srv.on('error', () => { done(); no(new Error('Another program is using the address RigWingman needs. Restart your PC and try again.')); }); srv.listen(PORT, '127.0.0.1', () => open('https://discord.com/oauth2/authorize?' + new URLSearchParams({ client_id: c.client, response_type: 'code', redirect_uri: BACK, scope: 'identify', state, code_challenge: b64(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256' }))); busy = { close: () => { done(); no(new Error('Cancelled.')); } };
    });
    const r = await ask('https://discord.com/api/v10/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: c.client, grant_type: 'authorization_code', code, redirect_uri: BACK, code_verifier: verifier }).toString() }), j = await r.json().catch(() => ({}));
    if (!j.access_token) throw new Error('Discord did not finish the sign-in. Try again.'); return j.access_token;
  }
  async function forget(token) { const c = await cfg(); await ask('https://discord.com/api/v10/oauth2/token/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: c.client, token, token_type_hint: 'access_token' }).toString() }).catch(() => {}); }
  // The RigWingman server on Discord, from the public widget its owner switches on.
  async function server() {
    const c = await cfg(); if (!c || !isId(c.server)) return null; const r = await ask(`https://discord.com/api/guilds/${c.server}/widget.json`, {}); if (!r.ok) return null; const j = JSON.parse((await r.text()).slice(0, 400000)), t = (v, n) => String(v || '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n);
    return { name: t(j.name, 60), online: Math.max(0, +j.presence_count || 0), people: [].concat(j.members || []).slice(0, 24).map((m) => ({ name: t(m.username, 32), status: ['online', 'idle', 'dnd'].includes(m.status) ? m.status : 'online', game: t(m.game && m.game.name, 60), room: t(m.channel_id, 24) })), rooms: [].concat(j.channels || []).slice(0, 12).map((x) => ({ id: t(x.id, 24), name: t(x.name, 60) })) };
  }
  // ---- "Playing X" on your Discord profile, through the Discord app on this PC ----
  const frame = (op, o) => { const b = Buffer.from(JSON.stringify(o)), h = Buffer.alloc(8); h.writeInt32LE(op, 0); h.writeInt32LE(b.length, 4); return Buffer.concat([h, b]); };
  function activity(g) { return g ? { details: `Playing ${g.name}`.slice(0, 128), state: 'Earning achievements in RigWingman', timestamps: { start: g.at || Date.now() }, buttons: [{ label: 'Get RigWingman', url: 'https://github.com/anzalduajulian15-creator/RigScout' }] } : null; }
  const drop = () => { if (pipe) pipe.destroy(); pipe = null; ready = false; last = ''; };
  async function tick() {
    const on = enabled(), g = on ? playing() : null, c = on ? await cfg().catch(() => null) : null; if (!on || !c || !isId(c.client)) { if (pipe) drop(); return; }
    if (!pipe) { if (!g) return; const p = pipe = net.connect(process.platform === 'win32' ? '\\\\?\\pipe\\discord-ipc-0' : `${process.env.XDG_RUNTIME_DIR || '/tmp'}/discord-ipc-0`); p.on('error', () => { if (pipe === p) drop(); }); p.on('close', () => { if (pipe === p) drop(); }); p.on('data', (d) => { if (!ready && d.includes('"READY"')) { ready = true; tick(); } }); p.on('connect', () => p.write(frame(0, { v: 1, client_id: c.client }))); return; }
    const sig = g ? g.name : ''; if (!ready || sig === last) return; last = sig; pipe.write(frame(1, { cmd: 'SET_ACTIVITY', nonce: crypto.randomUUID(), args: { pid: process.pid, activity: activity(g) } }));
  }
  return { pass, forget, server, activity, frame, isId, cancel() { if (busy) busy.close(); }, start() { timer = setInterval(() => tick().catch(() => {}), 15000); }, stop() { clearInterval(timer); drop(); if (busy) busy.close(); }, tick };
};
module.exports.BACK = BACK;
