'use strict';
// Plays a shared video in a window of its own. That window has no link to the rest of RigWingman, keeps nothing when it closes,
// and may only show RigWingman's player page with YouTube's or Twitch's player inside it.
const { BrowserWindow, session } = require('electron'), path = require('path'), { good } = require('./lib/videolink');
const PAGE = 'https://anzalduajulian15-creator.github.io/RigScout/play.html';
module.exports = function makePlayer({ win, contacts, DEMO }) {
  let w = null, ready = false;
  function safe() { const s = session.fromPartition('rigscout-player'); if (ready) return s; ready = true; s.setPermissionRequestHandler((_w, p, cb) => cb(p === 'fullscreen')); s.setPermissionCheckHandler((_w, p) => p === 'fullscreen'); s.on('will-download', (e) => e.preventDefault()); s.webRequest.onBeforeRequest((d, cb) => { contacts.note(d.url, 'Video player'); cb({ cancel: !/^(https|wss|data|blob):/.test(d.url) }); }); return s; }
  return {
    play(site, vid, title) {
      if (!good(site, vid)) throw new Error('That video could not be opened.'); if (DEMO) throw new Error('This is a sample PC, so videos do not play here.');
      if (w && !w.isDestroyed()) w.close();
      const o = w = new BrowserWindow({ parent: win(), width: 1120, height: 690, minWidth: 420, minHeight: 280, backgroundColor: '#0c0728', autoHideMenuBar: true, title: String(title || 'Video').slice(0, 90), icon: path.join(__dirname, 'ui', 'icon.png'), webPreferences: { session: safe(), sandbox: true, contextIsolation: true, nodeIntegration: false } });
      o.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); o.webContents.on('will-navigate', (e) => e.preventDefault()); o.webContents.on('will-attach-webview', (e) => e.preventDefault()); o.on('page-title-updated', (e) => e.preventDefault()); o.on('closed', () => { if (w === o) w = null; });
      return o.loadURL(`${PAGE}#${site}/${vid}`).then(() => true).catch(() => { if (!o.isDestroyed()) o.close(); throw new Error('The video player could not be reached. Check your internet.'); });
    },
    close() { if (w && !w.isDestroyed()) w.close(); },
  };
};
