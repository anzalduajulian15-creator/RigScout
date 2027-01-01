// Turns every phrase in says.js and problems.js into numbers once, so the app does not have to. Run: node tools/meaning.js
const fs = require('fs'), path = require('path'), M = require('../src/lib/meaning'), { phrases, stamp } = require('../src/lib/sense'), m = M.load(), P = phrases();
const head = Buffer.from(JSON.stringify({ stamp: stamp(), ids: P.map(([i]) => i) })), b = Buffer.alloc(4 + head.length + P.length * M.D); b.writeUInt32LE(head.length, 0); head.copy(b, 4);
P.forEach(([, t], n) => M.embed(m, t).forEach((x, i) => b.writeInt8(Math.max(-127, Math.min(127, Math.round(x * 400))), 4 + head.length + n * M.D + i))); fs.writeFileSync(path.join(__dirname, '../src/data/says.bin'), b); console.log(P.length, 'phrases,', Math.round(b.length / 1024), 'KB');
