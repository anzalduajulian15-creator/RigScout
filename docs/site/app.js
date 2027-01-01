'use strict';
// Keeps the website working on a phone without internet, and offers to put it on the Home Screen.
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
(() => { const b = document.getElementById('addapp'), how = document.getElementById('addhow'); if (!b) return; let ask = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; b.hidden = false; }); addEventListener('appinstalled', () => { b.hidden = true; how.textContent = 'RigWingman is on your Home Screen.'; });
  b.addEventListener('click', async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; b.hidden = true; });
})();
