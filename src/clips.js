// The Clips page: list, play, show, copy and throw away. The window only ever sees a clip's number, never a path it can change.
const { protocol, shell, dialog } = require('electron'), { execFile } = require('child_process'), path = require('path'), C = require('./lib/clips');
module.exports = function makeClips({ app, prefs, savePrefs, win, PS, psArgs, DEMO }) {
  let map = new Map(); const file = (id) => { const f = map.get(String(id)); if (!f) throw new Error('That clip is gone. Open the page again.'); return f; }, isWin = process.platform === 'win32';
  protocol.handle('rigclip', (req) => { try { return C.serve(file(new URL(req.url).pathname.slice(1)), req.headers.get('range')); } catch { return new Response(null, { status: 404 }); } });
  const recorder = () => new Promise((ok) => { if (!isWin) return ok(null); execFile(PS, psArgs('clips.ps1', '-Action', 'state'), { windowsHide: true, timeout: 20000 }, (e, out) => { try { ok(JSON.parse(out.trim().split('\n').pop())); } catch { ok(null); } }); });
  return {
    async list() {
      if (DEMO) return { clips: [['Halo Infinite', 2, 41.2, 'Windows'], ['Elden Ring', 26, 88.5, 'NVIDIA'], ['Rocket League', 50, 22.1, 'Windows']].map(([name, h, mb, from], i) => ({ id: 'demo' + i, name, at: Date.now() - h * 36e5, mb, from })), state: { back: false }, folder: null };
      const r = await recorder(), list = C.find([app.getPath('videos'), r && r.folder, prefs.clipDir]); map = new Map(list.map((x) => [x.id, x.file])); return { clips: list.map(({ file: _f, ...x }) => x), state: r, folder: prefs.clipDir ? path.basename(prefs.clipDir) : null };
    },
    show: (id) => { shell.showItemInFolder(file(id)); return true; },
    async remove(id) { await shell.trashItem(file(id)); map.delete(String(id)); return true; },
    copy: (id) => new Promise((ok, no) => execFile(PS, psArgs('clips.ps1', '-Action', 'copy', '-Data', Buffer.from(file(id)).toString('base64')), { windowsHide: true, timeout: 20000 }, (e) => (e ? no(new Error('Windows could not copy the clip.')) : ok(true)))),
    async folder(clear) { if (clear) delete prefs.clipDir; else { const r = await dialog.showOpenDialog(win(), { title: 'Choose a folder with clips', properties: ['openDirectory'] }); if (r.canceled || !r.filePaths[0]) return false; prefs.clipDir = r.filePaths[0]; } savePrefs(); return true; },
  };
};
