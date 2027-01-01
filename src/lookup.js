// "Look it up": asks Microsoft's public help search and Wikipedia, and only when a person presses the button for that question.
// What comes back is words from the internet. It is cut to size, kept as plain text, and never followed as an instruction.
const { readCapped } = require('./lib/guard'), { clean } = require('./lib/slips');
const HELP = 'https://learn.microsoft.com/api/mcp?maxTokenBudget=3000', WIKI = 'https://en.wikipedia.org/w/api.php', MAX = 600000;
const STOP = new Set('a an the and or but if so of to in on at for from with by as is are was were be been am do does did can could will would should shall may might must i me my mine you your he she it its we they them this that these those there here what which who whom whose when where why how any some not no yes just also very really please help hi hey hello thanks thank need want get got have has had im ive dont doesnt didnt cant wont isnt anyone anybody someone know think like about into out up down over than then too much many more most'.split(' '));
// The fewest words that still say what it is about. Names, addresses and folders are gone before this.
const words = (q, n = 9) => { const l = clean(q).replace(/\((?:name|a file|email|address|id|number)\)/g, ' ').replace(/[^\p{L}\p{N}.+#-]+/gu, ' ').split(' ').map((w) => w.replace(/^[.-]+|[.-]+$/g, '')).filter((w) => w && !STOP.has(w.toLowerCase().replace(/'/g, ''))); return [...new Set(l)].slice(0, n).join(' ').slice(0, 120); };
const text = (t, n) => { t = String(t || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/&(?:amp;)?(gt|lt|quot|#39|nbsp|amp);/g, (_m, x) => ({ gt: '>', lt: '<', quot: '"', '#39': "'", nbsp: ' ', amp: '&' })[x]).replace(/<\/?[|]?[\w ]{0,30}[|]?>/g, ' ').replace(/https?:\/\/\S+/g, '').replace(/[*_`#|]+/g, ' ').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f]+/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + ' ...' : t; };
// On the help forum only the part that was marked as the answer counts.
const solved = (t) => { const i = String(t).search(/##\s*Accepted Answers?:/i); return i < 0 ? t : String(t).slice(i).replace(/^##\s*Accepted Answers?:/i, ''); };
const site = (u, host) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === host && !x.username && !x.port ? x.href : null; } catch { return null; } };
module.exports = ({ fetch, note = () => {}, wait = 9000 }) => {
  const get = async (u, o) => { const r = await fetch(u, { redirect: 'error', credentials: 'omit', ...o, signal: AbortSignal.timeout(wait) }); if (!r.ok) throw new Error('status ' + r.status); return { r, body: await readCapped(r, MAX) }; };
  // One short talk with Microsoft's server, the way its makers describe it: hello, which tools are there, and one search.
  async function help(q) {
    note(HELP, 'Look up an answer at Microsoft'); let session = null, id = 0;
    const say = async (method, params) => { const quiet = /^notifications\//.test(method), { r, body } = await get(HELP, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(session ? { 'Mcp-Session-Id': session } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', ...(quiet ? {} : { id: ++id }), method, ...(params ? { params } : {}) }) }); session = r.headers.get('mcp-session-id') || session; if (quiet) return null; const m = (/^\s*\{/.test(body) ? [body] : body.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5))).map((l) => { try { return JSON.parse(l); } catch { return null; } }).find((x) => x && x.id === id); if (!m || m.error) throw new Error('no answer'); return m.result; };
    await say('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'RigWingman', version: '10' } }); await say('notifications/initialized').catch(() => {});
    const tool = ((await say('tools/list')).tools || []).find((t) => t && t.name === 'microsoft_docs_search'); if (!tool) throw new Error('no search'); const key = Object.keys((tool.inputSchema && tool.inputSchema.properties) || {}).find((k) => /^(query|question)$/.test(k)) || 'query';
    const out = await say('tools/call', { name: tool.name, arguments: { [key]: q } }); let d = out.structuredContent; if (!d) { const t = (out.content || []).find((c) => c.type === 'text'); d = JSON.parse(t.text); } const l = Array.isArray(d) ? d : d.results || [], seen = new Set();
    return l.map((x) => ({ from: 'Microsoft', title: text(x.title, 120).replace(/ - Microsoft Q&A$/, ''), text: text(solved(x.content), 900), url: site(x.contentUrl, 'learn.microsoft.com') })).filter((x) => x.url && x.text.length > 60 && !seen.has(x.url.split('#')[0]) && seen.add(x.url.split('#')[0])).slice(0, 4);
  }
  async function wiki(q) {
    note(WIKI, 'Look up an answer at Wikipedia'); const u = new URL(WIKI); for (const [k, v] of Object.entries({ action: 'query', format: 'json', formatversion: 2, generator: 'search', gsrsearch: q, gsrlimit: 3, prop: 'extracts|info', exintro: 1, explaintext: 1, exlimit: 3, inprop: 'url' })) u.searchParams.set(k, v);
    const d = JSON.parse((await get(u.href)).body); return ((d.query && d.query.pages) || []).sort((a, b) => a.index - b.index).map((x) => ({ from: 'Wikipedia', title: text(x.title, 120), text: text(x.extract, 700), url: site(x.fullurl, 'en.wikipedia.org') })).filter((x) => x.url && x.text.length > 60).slice(0, 2);
  }
  // Both are asked at once. One of them being down does not stop the other.
  async function find(question, query) { const q = words(query || question); if (q.length < 3) throw new Error('Ask a longer question first.'); const [a, b] = await Promise.allSettled([help(q), wiki(q)]); if (a.status === 'rejected' && b.status === 'rejected') throw new Error('The internet did not answer. Check your connection and try again.'); return { q, list: [...(a.value || []), ...(b.value || [])] }; }
  return { find };
};
Object.assign(module.exports, { words, text, solved });
