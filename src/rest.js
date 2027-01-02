// Puts the big window to sleep when nobody can see it, and wakes it where it was. A page full of pictures is the largest thing RigWingman keeps in memory, and a game can use that room better.
const QUIET = 'data:text/html,' + encodeURIComponent('<!doctype html><title>RigWingman</title><body style="background:#1b1547">');
module.exports = function makeRest({ win, file, playing, hush = () => {}, soon = 20000, later = 10 * 6e4, busy = () => false }) {
  let asleep = null, timer = null, moving = false;
  const gone = () => { const w = win(); return !w || w.isDestroyed(); }, away = () => { const w = win(); return !w.isVisible() || w.isMinimized(); };
  const page = (code) => win().webContents.executeJavaScript(code).catch(() => null);
  // Behind a game in full screen the window still counts as open, but the page itself knows that nobody can see it.
  const unseen = async () => away() || (playing() && !win().isFocused() && (await page('document.hidden')) === true);
  const plan = () => { clearTimeout(timer); if (gone() || asleep) return; timer = setTimeout(() => look().catch(() => {}), playing() ? soon : later); if (timer.unref) timer.unref(); };
  async function look() {
    if (gone() || asleep || moving) return false; if (busy() || !(await unseen())) { if (playing()) plan(); return false; } return sleep();
  }
  async function sleep() {
    if (gone() || asleep || moving) return false; moving = true;
    try { const kept = await page('goRest()'); if (!kept || typeof kept !== 'object') { plan(); return false; } asleep = { page: String(kept.page || ''), log: Array.isArray(kept.log) ? kept.log.slice(-60) : [] }; await win().loadURL(QUIET); win().webContents.navigationHistory.clear(); hush(); return true; }
    catch { asleep = null; return false; } finally { moving = false; if (asleep && !gone() && !away() && win().isFocused()) wake(); }
  }
  let back = null; function wake() { clearTimeout(timer); if (gone() || !asleep || moving) return false; back = asleep; asleep = null; win().loadFile(file).catch(() => {}); return true; }
  return { plan, wake, sleep, look, asleep: () => !!asleep, took: () => { const b = back; back = null; return b; } };
};
