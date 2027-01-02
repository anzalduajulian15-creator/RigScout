// Which problem does a sentence describe? Compares its meaning with the phrases in says.js and problems.js.
const fs = require('fs'), path = require('path'), FX = require('./fixer'), LIST = require('../data/problems'), SAYS = require('../data/says'), WANTS = require('../data/wants'), M = require('./meaning'), { phrasesOf } = require('./meaning-core'), { order } = require('./rank');
const phrases = () => [...LIST.flatMap((p) => [p.name, ...p.say.split('|'), ...(SAYS[p.id] || [])].map((t) => [p.id, t])), ...SAYS[''].map((t) => ['', t]), ...Object.entries(WANTS).flatMap(([id, l]) => l.map((t) => ['>' + id, t])), ...require('./talk').phrases()];
const stamp = () => require('crypto').createHash('sha256').update(JSON.stringify(phrases())).digest('hex').slice(0, 16);
function open() { return { model: M.load(), ...phrasesOf(fs.readFileSync(path.join(__dirname, '../data/says.bin'))) }; }
// [[problem, 0 to 1], ...], best first. '' stands for "not about a PC".
const rank = (s, text) => order(s, M.embed(s.model, text));
// The same answer as FX.match, found by meaning and nudged by matching words. An empty list means it does not know.
function choose(ranked, text, laptop) {
  const w = FX.match(text, laptop), plus = (id) => .05 * Math.min(1.5, (w.find((x) => x.id === id) || { score: 0 }).score), l = ranked.filter(([id]) => !/^[>?!]/.test(id)).map(([id, v]) => [id, v + plus(id)]).sort((a, b) => b[1] - a[1]);
  if (!l.length || l[0][0] === '' || l[0][1] < .6) return []; const top = l[0][1];
  return l.filter(([id, v]) => id && v > top - .13).map(([id, v]) => ({ p: LIST.find((p) => p.id === id), v })).filter((x) => x.p && (x.p.only !== 'laptop' || laptop)).slice(0, 5).map(({ p, v }) => ({ id: p.id, name: p.name, part: FX.PART_OF[p.part], score: Math.exp(3.5 * v) }));
}
// Where in the app does someone want to go? Up to three pages or problems, best first. Nothing when it is not sure.
function places(ranked) { const l = ranked.filter(([id, v]) => v >= .6 && !/^[?!]/.test(id)); if (!l.length || l[0][0] === '') return []; return l.filter(([id, v]) => id && v > l[0][1] - .07).slice(0, 3).map(([id]) => (id[0] === '>' ? { page: id.slice(1) } : { problem: id, name: LIST.find((p) => p.id === id).name })); }
async function go(text) { text = String(text || '').slice(0, 200); if (!/[a-z0-9]/i.test(text)) return []; try { return places(order(load(), await M.embedSoft(mind.model, text))); } catch { return []; } }
// How close a web page is to the question, judged by its title and its first lines. Above .755 it is about the same thing.
const near = async (q, pages) => { const m = load().model, v = await M.embedSoft(m, q), dot = (a) => a.reduce((n, x, i) => n + x * v[i], 0), out = []; for (const x of pages) { const n = (dot(await M.embedSoft(m, x.title)) + dot(await M.embedSoft(m, x.text.slice(0, 300)))) / 2; if (n >= .755) out.push({ ...x, near: n }); } return out.sort((a, b) => b.near - a.near).slice(0, 4); };
const ranked = async (text) => order(load(), await M.embedSoft(load().model, text), true);
const load = () => { mind ||= open(); clearTimeout(idle); idle = setTimeout(() => { mind = null; }, 5 * 6e4); idle.unref?.(); return mind; };
let mind = null, idle = null;
async function find(text, laptop) {
  text = String(text || '').slice(0, 400); if (!/[a-z0-9]/i.test(text)) return [];
  try { const m = load(); return choose(order(m, await M.embedSoft(m.model, text)), text, laptop); }
  catch { return FX.match(text, laptop); } // if the model cannot be read, the word matcher still works
}
module.exports = { rest: () => { clearTimeout(idle); mind = null; }, near, open, order, rank, choose, find, go, ranked, places, phrases, stamp };
