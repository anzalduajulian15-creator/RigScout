// Wingman's eyes. A picture the person gave him is checked, read by the text reader inside Windows, and deleted again. Nothing leaves the PC.
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { execFile } = require('child_process'), E = require('./lib/eyes');
const MAX = 12e6, SIDE = 2600;
// The window has already drawn the picture anew, so only a plain PNG of a sane size may come this way.
function check(b) {
  const buf = Buffer.isBuffer(b) ? b : b instanceof Uint8Array ? Buffer.from(b.buffer, b.byteOffset, b.byteLength) : null; if (!buf || buf.length < 60) throw new Error('That is not a picture.'); if (buf.length > MAX) throw new Error('That picture is too large. Cut out the part with the message and try again.');
  if (!buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) || buf.toString('latin1', 12, 16) !== 'IHDR') throw new Error('That is not a picture I can read.'); const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20); if (!w || !h || w > SIDE || h > SIDE) throw new Error('That picture has an odd size.'); return buf;
}
module.exports = ({ PS, psArgs, DEMO, run = execFile, platform = process.platform, tmp = os.tmpdir() }) => {
  let busy = false;
  async function words(bytes) {
    const buf = check(bytes); if (DEMO) return require('./lib/demo').seen; if (platform !== 'win32') throw new Error('Reading pictures needs Windows.'); if (busy) throw new Error('One picture at a time, please.'); busy = true; let dir = null;
    try {
      dir = await fs.promises.mkdtemp(path.join(tmp, 'rigwingman-eyes-')); const f = path.join(dir, crypto.randomBytes(8).toString('hex') + '.png'); await fs.promises.writeFile(f, buf, { flag: 'wx' });
      const out = await new Promise((ok, no) => run(PS, psArgs('eyes.ps1', '-File', f), { windowsHide: true, timeout: 45000, maxBuffer: 2e6 }, (e, o) => (e ? no(new Error('The text reader in Windows did not answer. Type the words instead, and I will help.')) : ok(o)))), r = JSON.parse(String(out).trim().split('\n').pop());
      if (!r.ok) throw new Error('This Windows has no text reader yet. Add it in Settings, Time and language, Language: open your language\u2019s options and install optical character recognition. Or type the words.'); return Array.isArray(r.lines) ? r.lines : [];
    } finally { busy = false; if (dir) await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {}); }
  }
  return { words, see: async (bytes) => E.read(await words(bytes)) };
};
Object.assign(module.exports, { check });
