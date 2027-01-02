// Everything outside the main window: tray, overlay, alerts, history and the Windows tools.
const { app, BrowserWindow, Menu, Tray, Notification, globalShortcut, screen, shell, nativeImage } = require('electron');
const { execFile } = require('child_process'), path = require('path');
const ICON = path.join(__dirname, 'ui', 'icon.png');
const DEFAULTS = { unit: 'C', theme: 'arcade', tray: false, autostart: false, alerts: true, motion: true, trackPlay: true, rival: true, fps: true, overlayPlay: false, autoPerf: true, coverPlays: true, home: 'library', picture: 'real', cpuMax: 90, gpuMax: 85, diskMax: 75, overlayCorner: 'top-left', gpuAs: '', cpuAs: '', welcomed: false, really: 'auto', shape: 'auto', shapeSeen: false, mate: 'bolt', manner: 'friend', mateMove: true, mateTips: true, speak: false, voice: '' };
const CHOICES = { really: ['auto', 'laptop', 'desktop'], shape: ['auto', 'laptop', 'desktop'], mate: ['bolt', 'ace', 'juno', 'miso', 'gus', 'ember', 'none'], manner: ['friend', 'coach', 'calm', 'pro'], unit: ['C', 'F'], theme: ['arcade', 'board', 'midnight', 'ember', 'daylight'], picture: ['real', 'blocks'], home: ['library', 'overview'], overlayCorner: ['top-left', 'top-right', 'bottom-left', 'bottom-right'] };
// Parts of RigWingman a person can do without. The PC checkup itself, security and the settings always stay.
const SECTIONS = ['play', 'people', 'awards', 'wing', 'gear', 'online', 'shop', 'learn'];
// Only these Windows screens can be opened, and only by name.
const SCREENS = { display: 'ms-settings:display-advanced', graphics: 'ms-settings:display-advancedgraphics', storage: 'ms-settings:storagesense', update: 'ms-settings:windowsupdate', gamemode: 'ms-settings:gaming-gamemode', captures: 'ms-settings:gaming-gamedvr', apps: 'ms-settings:appsfeatures', network: 'ms-settings:network-status', recovery: 'ms-settings:recovery', bluetooth: 'ms-settings:bluetooth', micprivacy: 'ms-settings:privacy-microphone', sound: 'ms-settings:sound', lighting: 'ms-settings:personalization-lighting', location: 'ms-settings:privacy-location', vpn: 'ms-settings:network-vpn', proxy: 'ms-settings:network-proxy', remote: 'ms-settings:remotedesktop', accounts: 'ms-settings:otherusers', security: 'windowsdefender:', threat: 'windowsdefender://threatsettings', firewall: 'windowsdefender://network', 'apps-browser': 'windowsdefender://smartscreen', device: 'windowsdefender://devicesecurity', history: 'windowsdefender://threat', datetime: 'ms-settings:dateandtime', printers: 'ms-settings:printers', keyboard: 'ms-settings:easeofaccess-keyboard', camera: 'ms-settings:privacy-webcam', screen: 'ms-settings:display' };
const PROGRAMS = { uac: 'UserAccountControlSettings.exe', devices: 'devmgmt.msc', memory: 'mdsched.exe', taskmgr: 'taskmgr.exe', cleanup: 'cleanmgr.exe', events: 'eventvwr.msc', disks: 'diskmgmt.msc', defrag: 'dfrgui.exe', info: 'msinfo32.exe' };

module.exports = function makeShell({ prefs, savePrefs, getWin, send, getLive, history, PS, onOverlay }) {
  // Version 3 has a new look. Move people who never picked a theme over to it once.
  if (!prefs.look3) { if (prefs.settings && prefs.settings.theme === 'board') prefs.settings.theme = 'arcade'; prefs.look3 = true; savePrefs(); }
  // People who already use RigWingman do not need the welcome screen.
  if (prefs.settings && prefs.settings.welcomed === undefined) prefs.settings.welcomed = true;
  let tray = null, overlay = null, minute = [];
  // Until someone picks a unit, it follows the country Windows is set to.
  const home = () => { try { return app.isReady() && app.getLocaleCountryCode() === 'US' ? 'F' : 'C'; } catch { return 'C'; } };
  const settings = () => ({ ...DEFAULTS, ...(prefs.settings || {}), ...(prefs.unitMine ? {} : { unit: home() }) });
  const heat = (c) => (settings().unit === 'F' ? `${Math.round(c * 1.8 + 32)}°F` : `${Math.round(c)}°C`);
  function showWindow(page) { const w = getWin(); if (!w) return; if (w.isMinimized()) w.restore(); w.show(); w.focus(); if (typeof page === 'string') send('goto', page); }
  function notify(title, body, page) {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title, body, icon: ICON }); n.on('click', () => showWindow(page)); n.show();
  }
  const hot = {};
  function watchHeat(v) {
    const s = settings(); if (!s.alerts) return;
    const drive = Math.max(0, ...(v.drives || []).map((d) => d.temp || 0));
    for (const [k, name, t, max] of [['cpu', 'Processor', v.cpuTemp, s.cpuMax], ['gpu', 'Graphics card', v.gpuTemp, s.gpuMax], ['disk', 'A drive', drive, s.diskMax]]) {
      const h = (hot[k] ||= { n: 0, at: 0 });
      h.n = t != null && t >= max ? h.n + 1 : 0;
      // Three readings in a row, so a brief spike stays quiet. Then at most one alert every ten minutes.
      if (h.n >= 3 && Date.now() - h.at > 6e5) { h.at = Date.now(); notify(`${name} is at ${heat(t)}`, `That is above your ${heat(max)} limit.`, 'temps'); }
    }
  }
  function remember(v) {
    minute.push([v.cpuTemp, v.gpuTemp, v.cpuLoad, v.gpuLoad]); if (minute.length < 30) return;
    const avg = [0, 1, 2, 3].map((i) => { const x = minute.map((m) => m[i]).filter((y) => y != null); return x.length ? Math.round(x.reduce((a, b) => a + b, 0) / x.length) : null; });
    minute = []; history.push([Date.now(), ...avg]);
    const old = Date.now() - 7 * 864e5; while (history.length && history[0][0] < old) history.shift();
  }
  function onLive(v) {
    watchHeat(v); remember(v);
    if (tray) tray.setToolTip(`RigWingman\nProcessor: ${v.cpuTemp == null ? 'no reading' : heat(v.cpuTemp)}\nGraphics: ${v.gpuTemp == null ? 'no reading' : heat(v.gpuTemp)}`);
    if (overlay) overlay.webContents.send('live', v);
  }
  function place() {
    const a = screen.getPrimaryDisplay().workArea, [w, h] = overlay.getSize(), c = settings().overlayCorner;
    overlay.setPosition(c.includes('right') ? a.x + a.width - w - 12 : a.x + 12, c.includes('bottom') ? a.y + a.height - h - 12 : a.y + 12);
  }
  function closeOverlay() { if (overlay) { const o = overlay; overlay = null; o.destroy(); } }
  function toggleOverlay() {
    if (overlay) { closeOverlay(); send('overlay', false); return false; }
    const o = overlay = new BrowserWindow({ width: 250, height: 152, frame: false, transparent: true, resizable: false, skipTaskbar: true, focusable: false, show: false, hasShadow: false, webPreferences: { preload: path.join(__dirname, 'preload-overlay.js'), contextIsolation: true, sandbox: true } });
    o.setAlwaysOnTop(true, 'screen-saver'); o.setIgnoreMouseEvents(true); place();
    o.once('ready-to-show', () => { if (overlay === o) { o.showInactive(); if (getLive()) o.webContents.send('live', getLive()); } });
    o.loadFile(path.join(__dirname, 'ui', 'overlay.html'), { query: { unit: settings().unit } });
    send('overlay', true); if (onOverlay) onOverlay(); return true;
  }
  function apply() {
    const s = settings();
    if (s.tray && !tray) {
      try {
        tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
        tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open RigWingman', click: () => showWindow() }, { label: 'Show or hide overlay', click: () => toggleOverlay() }, { type: 'separator' }, { label: 'Quit', click: () => app.quit() }]));
        tray.on('click', () => showWindow());
      } catch (e) { console.error(e.message); }
    } else if (!s.tray && tray) { tray.destroy(); tray = null; }
    if (app.isPackaged && !process.windowsStore && process.platform === 'win32') app.setLoginItemSettings({ openAtLogin: s.autostart, args: s.tray ? ['--hidden'] : [] });
    if (overlay) { place(); overlay.webContents.send('unit', s.unit); }
  }
  function change(c) {
    const out = {};
    for (const [k, v] of Object.entries(c || {})) {
      if (CHOICES[k]) { if (CHOICES[k].includes(v)) out[k] = v; } else if (typeof DEFAULTS[k] === 'boolean') out[k] = !!v;
      else if (typeof DEFAULTS[k] === 'number') { if (+v >= 40 && +v <= 110) out[k] = Math.round(+v); } else if (k === 'learned') out[k] = [].concat(v).map(String).filter((x) => /^[a-z]{2,12}$/.test(x)).slice(0, 60); else if (k === 'off') out[k] = [...new Set([].concat(v).map(String))].filter((x) => SECTIONS.includes(x)); else if (k === 'met') out[k] = [].concat(v).map(String).filter((x) => /^[a-z]{2,12}$/.test(x)).slice(0, 60); else if (k === 'voice') out[k] = String(v).replace(/[^\p{L}\p{N} ()\-.,]/gu, '').slice(0, 90); else if (k === 'gpuAs' || k === 'cpuAs') out[k] = String(v).slice(0, 60);
    }
    if (out.unit) prefs.unitMine = true;
    prefs.settings = { ...settings(), ...out }; savePrefs(); apply(); return settings();
  }
  function openScreen(id) {
    if (Object.hasOwn(SCREENS, id)) return shell.openExternal(SCREENS[id]);
    if (!Object.hasOwn(PROGRAMS, id)) throw new Error('Unknown screen');
    if (process.platform !== 'win32') throw new Error('Only available on Windows.');
    // Start-Process goes through the Windows shell, which shows the approval prompt some of these need.
    execFile(PS, ['-NoProfile', '-NonInteractive', '-Command', `Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\\${PROGRAMS[id]}')`], { windowsHide: true }, () => {});
  }
  return { fps: (v) => { if (overlay) overlay.webContents.send('fps', v); }, ping: (v) => { if (overlay) overlay.webContents.send('netping', v); }, settings, change, apply, onLive, notify, showWindow, toggleOverlay, closeOverlay, openScreen, overlayOn: () => !!overlay, hotkey: () => globalShortcut.register('Control+Shift+F10', toggleOverlay) };
};
