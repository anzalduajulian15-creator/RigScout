// Everything that RigWingman opens on the PC, such as your browser, Steam or Tor, starts with ordinary rights, also when RigWingman itself runs as administrator.
// The way there is the Explorer that is already running: what it starts gets Explorer's rights and not ours.
const { spawn } = require('child_process'), fs = require('fs'), path = require('path').win32;
// Only an administrator may look into this folder, so trying it tells which one we are.
const elevated = (root, look = fs.readdirSync) => { try { look(path.join(root, 'System32', 'config')); return true; } catch { return false; } };
function guard(shell, { root, admin, start = spawn }) {
  if (!admin) return false;
  const through = (x) => new Promise((ok, no) => {
    if (/["\u0000-\u001f]/.test(x)) return no(new Error('That address does not look right.'));
    const p = start(path.join(root, 'explorer.exe'), [`"${x}"`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }); p.on('error', no); p.on('spawn', () => { p.unref(); ok(); });
  });
  // Explorer reads a comma as the end of an address.
  shell.openExternal = async (u) => through(new URL(u).href.replace(/,/g, '%2C')); shell.openPath = (p) => through(path.resolve(String(p))).then(() => '', (e) => e.message); return true;
}
module.exports = { elevated, guard };
