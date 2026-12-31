const { contextBridge, ipcRenderer } = require('electron');
const calls = ['info', 'sources', 'choose', 'invite', 'join', 'send', 'stop'];
contextBridge.exposeInMainWorld('stage', {
  ask: async (ch, ...a) => { if (!calls.includes(ch)) throw new Error('Unknown call'); const r = await ipcRenderer.invoke('stage-' + ch, ...a); if (r.error) throw new Error(r.error); return r.ok; },
  on: (fn) => ipcRenderer.on('stage', (_e, v) => fn(v)),
});
