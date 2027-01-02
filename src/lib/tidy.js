// Cleans up memory the background part no longer needs. Node does this by itself sooner or later; after a pile of pictures, sooner is better.
let gc = null, timer = null;
function now() { try { if (!gc) { require('v8').setFlagsFromString('--expose-gc'); gc = require('vm').runInNewContext('gc'); } gc(); return true; } catch { return false; } }
// Waits until things are quiet, so a hundred pictures cause one cleanup and not a hundred.
function soon(ms = 1500) { clearTimeout(timer); timer = setTimeout(now, ms); if (timer.unref) timer.unref(); }
module.exports = { now, soon };
