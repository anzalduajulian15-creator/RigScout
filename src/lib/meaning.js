// The model file on this PC, and a way to think without holding up the app. The model itself is in meaning-core.js.
const fs = require('fs'), path = require('path'), C = require('./meaning-core'), BIN = path.join(__dirname, '../data/meaning.bin');
const load = (file = BIN) => C.parse(fs.readFileSync(file));
// The same as embed, with a pause after each step so the app never stops moving while it thinks.
const embedSoft = async (m, text) => { const g = C.layers(m, text); let r = g.next(); while (!r.done) { await new Promise((ok) => setImmediate(ok)); r = g.next(); } return r.value; };
module.exports = { load, embed: C.embed, embedSoft, tokens: C.tokens, D: C.D };
