const { contextBridge, ipcRenderer } = require('electron');
const calls = ['scan', 'analyze', 'games', 'game-search', 'game-check', 'deals', 'price', 'save-key', 'session', 'open', 'copy', 'restart-admin', 'settings', 'parts-list', 'plan', 'add-game', 'remove-game', 'sensors', 'reset-extremes', 'history', 'save-report', 'save-history', 'overlay', 'tools', 'tool-startup', 'tool-power', 'tool-clean', 'tool-close', 'screen', 'bench', 'bench-save', 'bench-list', 'watch', 'update', 'hide-issue', 'show-hidden', 'symptoms', 'diagnose', 'retry-sensors', 'support', 'net-test', 'net-last', 'net-live', 'share', 'share-copy', 'share-save'];
const events = ['live', 'live-error', 'games-changed', 'goto', 'overlay', 'unit', 'netping', 'netstep'];
contextBridge.exposeInMainWorld('rig', {
  call: async (ch, ...a) => { if (!calls.includes(ch)) throw new Error('Unknown call'); const r = await ipcRenderer.invoke(ch, ...a); if (r.error) throw new Error(r.error); return r.ok; },
  on: (ch, fn) => { if (events.includes(ch)) ipcRenderer.on(ch, (_e, v) => fn(v)); },
});
