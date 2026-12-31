'use strict';
// Streams a game or screen straight from your PC to friends you pick. No server ever carries or stores the picture.
// The two PCs find each other through short messages locked with the same keys as private messages.
const { BrowserWindow, session, desktopCapturer, ipcMain } = require('electron'), path = require('path'), crypto = require('crypto'), { pathToFileURL } = require('url');
const HOME = pathToFileURL(path.join(__dirname, 'ui', 'stream.html')).href, MOST = 4, FRESH = 3 * 6e4, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
module.exports = function makeStream({ win, talk, send, notify, adult, contacts, DEMO }) {
  let w = null, mode = null, sid = null, host = null, picked = null, sound = false, guests = new Set(), ready = false; const invites = new Map();
  const tell = (v) => { if (w && !w.isDestroyed()) w.webContents.send('stage', v); }, friend = (id) => talk().friend(id), say = (to, m) => talk().signal(to, m);
  function bye() { const l = mode === 'host' ? [...guests] : host ? [host] : []; for (const id of l) say(id, { t: 'bye', sid }).catch(() => {}); guests = new Set(); mode = null; sid = null; host = null; picked = null; sound = false; }
  function safe() {
    const s = session.fromPartition('rigscout-stage'); if (ready) return s; ready = true;
    const mine = (wc, p) => !!(w && !w.isDestroyed() && wc === w.webContents && ['media', 'display-capture', 'fullscreen'].includes(p));
    s.setPermissionRequestHandler((wc, p, cb, d) => cb(mine(wc, p) && !(p === 'media' && ((d && d.mediaTypes) || []).includes('video')))); s.setPermissionCheckHandler((wc, p) => mine(wc, p));
    // Only the window or screen that was picked in this window can be shared, and only once per pick.
    s.setDisplayMediaRequestHandler((_r, cb) => { const v = mode === 'host' && picked; picked = null; if (!v) return cb({}); cb({ video: v, ...(sound && process.platform === 'win32' ? { audio: 'loopback' } : {}) }); });
    s.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|data|blob|devtools):/.test(d.url) })); return s;
  }
  function open(m) {
    if (!adult()) throw new Error('AGE'); if (w && !w.isDestroyed()) { if (mode === m && m === 'host') { w.show(); w.focus(); return true; } const old = w; w = null; bye(); old.destroy(); }
    mode = m; if (m === 'host') { sid = crypto.randomUUID(); guests = new Set(); } if (!DEMO) contacts.note('https://stun.cloudflare.com', 'Friend streams: finding a direct path');
    const o = w = new BrowserWindow({ width: 1080, height: 740, minWidth: 560, minHeight: 420, backgroundColor: '#1b1547', autoHideMenuBar: true, title: m === 'host' ? 'Stream to friends' : 'Watching a friend', icon: path.join(__dirname, 'ui', 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload-stream.js'), session: safe(), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    o.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); o.webContents.on('will-navigate', (e) => e.preventDefault()); o.on('closed', () => { if (w === o) { bye(); w = null; } }); o.loadFile(path.join(__dirname, 'ui', 'stream.html')); return true;
  }
  const on = (ch, fn) => ipcMain.handle('stage-' + ch, async (e, ...a) => { if (!w || w.isDestroyed() || e.sender !== w.webContents || !e.senderFrame || e.senderFrame.url.split(/[?#]/)[0] !== HOME) return { error: 'Not allowed' }; try { return { ok: await fn(...a) }; } catch (x) { return { error: x.message }; } });
  on('info', () => ({ mode, most: MOST, demo: DEMO, sid, friends: talk().status().graph.friends.map((f) => ({ id: f.id, name: f.name, handle: f.handle, status: f.status, avatar: f.avatar })), host: host && { id: host, name: (friend(host) || {}).name } }));
  on('sources', async () => { if (mode !== 'host') return []; if (DEMO) return [{ id: 'window:1', name: 'Sample game', kind: 'window', pic: null }, { id: 'screen:1', name: 'Whole screen', kind: 'screen', pic: null }]; const l = await desktopCapturer.getSources({ types: ['window', 'screen'], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: false }); const own = BrowserWindow.getAllWindows().map((x) => x.getMediaSourceId()); return l.filter((s) => !own.includes(s.id)).map((s) => ({ id: s.id, name: s.name.slice(0, 90), kind: s.id.startsWith('screen') ? 'screen' : 'window', pic: s.thumbnail.isEmpty() ? null : s.thumbnail.toDataURL() })); });
  on('choose', async (id, withSound) => { if (mode !== 'host') throw new Error('Not allowed'); if (DEMO) throw new Error('This is a sample PC, so streams do not start here.'); const s = (await desktopCapturer.getSources({ types: ['window', 'screen'], thumbnailSize: { width: 0, height: 0 } })).find((x) => x.id === id); if (!s) throw new Error('That window was closed. Pick another.'); picked = s; sound = !!withSound; return true; });
  on('invite', async (ids) => { if (mode !== 'host') throw new Error('Not allowed'); const l = [].concat(ids || []).filter((x) => UUID.test(x) && friend(x)).slice(0, MOST), failed = []; for (const id of l) { if (!guests.has(id) && guests.size >= MOST) break; guests.add(id); await say(id, { t: 'invite', sid }).catch((e) => { guests.delete(id); failed.push(`${friend(id).name}: ${e.message}`); }); } return { sent: guests.size, failed }; });
  on('join', () => { if (mode !== 'watch') throw new Error('Not allowed'); return say(host, { t: 'join', sid }); });
  on('send', async (to, m) => { if (!w || !m || !['offer', 'answer', 'full'].includes(m.t)) throw new Error('Not allowed'); if (mode === 'host' ? !guests.has(to) : to !== host) throw new Error('Not allowed'); return say(to, { t: m.t, sid, sdp: String(m.sdp || '').slice(0, 14000) }); });
  on('stop', () => { if (w) w.close(); return true; });
  return {
    host: () => open('host'), live: () => mode === 'host',
    watch(id) { const v = invites.get(id); if (!v || Date.now() - v.at > FRESH) throw new Error('That stream has ended.'); invites.delete(id); const s = v.sid; open('watch'); host = id; sid = s; return true; }, dismiss(id) { invites.delete(id); return true; },
    // Everything a friend's PC sends arrives here, already unlocked. Unknown or late messages are dropped.
    got(from, m) {
      const f = friend(from); if (!f || !m || !UUID.test(String(m.sid))) return;
      if (m.t === 'invite') { if (!adult()) return; if (invites.size > 20) invites.clear(); invites.set(from, { sid: m.sid, at: Date.now() }); send('stream-invite', { id: from, name: f.name, avatar: f.avatar }); notify(`${f.name} is streaming`, 'They invited you to watch in RigWingman.', 'friends'); return; }
      if (m.t === 'bye') { const v = invites.get(from); if (v && v.sid === m.sid) invites.delete(from); }
      if (m.sid !== sid || (mode === 'host' ? !guests.has(from) : from !== host)) return; const okay = mode === 'host' ? ['join', 'answer', 'bye'] : ['offer', 'full', 'bye']; if (okay.includes(m.t)) tell({ t: m.t, from, name: f.name, sdp: typeof m.sdp === 'string' ? m.sdp.slice(0, 14000) : null });
    },
    stop() { if (w && !w.isDestroyed()) w.close(); },
  };
};
