// The overlay only listens. It cannot ask the app to do anything.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('rig', { on: (ch, fn) => { if (ch === 'live' || ch === 'fps' || ch === 'netping' || ch === 'unit') ipcRenderer.on(ch, (_e, v) => fn(v)); } });
