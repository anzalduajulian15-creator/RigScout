// "Look it up": asks Microsoft's public help search and Wikipedia, and only when a person presses the button for that question.
// What comes back is words from the internet. It is cut to size, kept as plain text, and never followed as an instruction.
const { readCapped } = require('./lib/guard'), { clean } = require('./lib/slips');
const HELP = 'https://learn.microsoft.com/api/mcp?maxTokenBudget=3000', WIKI = 'https://en.wikipedia.org/w/api.php', MAX = 600000;
const STOP = new Set('a an the and or but if so of to in on at for from with by as is are was were be been am do does did can could will would should shall may might must i me my mine you your he she it its we they them this that these those there here what which who whom whose when where why how any some not no yes just also very really please help hi hey hello thanks thank need want get got have has had im ive dont doesnt didnt cant wont isnt anyone anybody someone know think like about into out up down over than then too much many more most'.split(' '));
// "Free up space" is not "free space".
const PAIR = /^(free|clean|speed|set|back|boot|start|wake|tidy)$/i;
// Pages for programmers and for companies that run servers use the same words and help nobody here.
const WORK = /^\/(?:[a-z]{2}-[a-z]{2}\/)?(office\/vba|windows\/(win32|uwp|apps|iot|client-management|deployment)|sharepoint|power-[a-z]+|azure|sql|dynamics365|windows-hardware\/drivers|powershell|dotnet|graph|intune|mem|exchange|windows-server|system-center|microsoft-365|entra|purview|visualstudio|cpp|javascript|typescript)(\/|$)/i, TECH = /\b(powershell|cmd|command|server|sql|azure|vba|excel|registry|dism|sfc|chkdsk|visual c|runtime|driver kit|debug\w*)\b/i, MS = /\b(windows|win ?1[01]|xbox|surface|edge|office|outlook|onedrive|teams|minecraft|defender|microsoft)\b/i;
const forUs = (q, u) => TECH.test(q) || !WORK.test(new URL(u).pathname);
const WHAT = /^\W*(what(?:'s|\u2019s|s| is| are| was| does)\b(?! (?:wrong|going on|causing|happening|the (?:best|fix|problem|issue)))|who\b|when (?:did|was|is)\b|explain\b|tell me about\b|define\b)/i;
// The fewest words that still say what it is about. Names, addresses and folders are gone before this.
const words = (q, n = 9) => { const l = clean(q).replace(/(\w)['\u2019](\w)/g, '$1$2').replace(/\((?:name|a file|email|address|id|number)\)/g, ' ').replace(/[^\p{L}\p{N}.+#-]+/gu, ' ').split(' ').map((w) => w.replace(/^[.-]+|[.-]+$/g, '')).filter((w, i, a) => w && (!STOP.has(w.toLowerCase().replace(/'/g, '')) || (/^up$/i.test(w) && PAIR.test(a[i - 1] || '')))); return [...new Set(l)].slice(0, n).join(' ').slice(0, 120); };
const text = (t, n) => { t = String(t || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/&(?:amp;)?(gt|lt|quot|#39|nbsp|amp);/g, (_m, x) => ({ gt: '>', lt: '<', quot: '"', '#39': "'", nbsp: ' ', amp: '&' })[x]).replace(/<\/?[|]?[\w ]{0,30}[|]?>/g, ' ').replace(/https?:\/\/\S+/g, '').replace(/[*_`#|]+/g, ' ').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f]+/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + ' ...' : t; };
// On the help forum only the part that was marked as the answer counts.
const solved = (t) => { const i = String(t).search(/##\s*Accepted Answers?:/i); return i < 0 ? t : String(t).slice(i).replace(/^##\s*Accepted Answers?:/i, ''); };
// A page counts only if it is about the same thing: the exact numbers and names that were asked for, and enough of the other words.
const about = (q, x) => { const l = q.toLowerCase().split(' '), t = ` ${x.title} ${x.text} `.toLowerCase(), key = l.filter((w) => /\d/.test(w) && w.length > 2), hit = l.filter((w) => t.includes(w.length > 5 ? w.slice(0, -1) : w)).length; return (!key.length || key.some((w) => t.includes(w))) && hit >= Math.max(1, Math.ceil(l.length * .5)); };
const site = (u, host) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === host && !x.username && !x.port ? x.href : null; } catch { return null; } };
module.exports = ({ fetch, note = () => {}, wait = 9000 }) => {
  const get = async (u, o) => { const r = await fetch(u, { redirect: 'error', credentials: 'omit', ...o, signal: AbortSignal.timeout(wait) }); if (!r.ok) throw new Error('status ' + r.status); return { r, body: await readCapped(r, MAX) }; };
  // One short talk with Microsoft's server, the way its makers describe it: hello, which tools are there, and one search.
  async function help(q) {
    note(HELP, 'Look up an answer at Microsoft'); const asked = MS.test(q) ? q : `${q} Windows 11 PC`; let out; try { out = await (await meet())(asked); } catch { met = null; out = await (await meet())(asked); }
    let d = out.structuredContent; if (!d) { const t = (out.content || []).find((c) => c.type === 'text'); d = JSON.parse(t.text); } const l = Array.isArray(d) ? d : d.results || [], seen = new Set();
    return l.map((x) => ({ from: 'Microsoft', title: text(x.title, 120).replace(/ - Microsoft Q&A$/, ''), text: text(solved(x.content), 900), url: site(x.contentUrl, 'learn.microsoft.com') })).filter((x) => x.url && forUs(q, x.url) && x.text.length > 60 && !seen.has(x.url.split('#')[0]) && seen.add(x.url.split('#')[0])).filter((x) => about(q, x)).slice(0, 4);
  }
  // The hello is said once and used for ten minutes, so a question costs one trip and not four.
  let met = null, metAt = 0; const meet = () => { if (!met || Date.now() - metAt > 6e5) { metAt = Date.now(); met = greet(); met.catch(() => { met = null; }); } return met; };
  async function greet() {
    let session = null, id = 0;
    const say = async (method, params) => { const quiet = /^notifications\//.test(method), { r, body } = await get(HELP, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(session ? { 'Mcp-Session-Id': session } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', ...(quiet ? {} : { id: ++id }), method, ...(params ? { params } : {}) }) }); session = r.headers.get('mcp-session-id') || session; if (quiet) return null; const m = (/^\s*\{/.test(body) ? [body] : body.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5))).map((l) => { try { return JSON.parse(l); } catch { return null; } }).find((x) => x && x.id === id); if (!m || m.error) throw new Error('no answer'); return m.result; };
    await say('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'RigWingman', version: '10' } }); await say('notifications/initialized').catch(() => {});
    const tool = ((await say('tools/list')).tools || []).find((t) => t && t.name === 'microsoft_docs_search'); if (!tool) throw new Error('no search'); const key = Object.keys((tool.inputSchema && tool.inputSchema.properties) || {}).find((k) => /^(query|question)$/.test(k)) || 'query';
    return (q) => say('tools/call', { name: tool.name, arguments: { [key]: q } });
  }
  async function wiki(q) {
    note(WIKI, 'Look up an answer at Wikipedia'); const u = new URL(WIKI); for (const [k, v] of Object.entries({ action: 'query', format: 'json', formatversion: 2, generator: 'search', gsrsearch: q, gsrlimit: 3, prop: 'extracts|info', exintro: 1, explaintext: 1, exlimit: 3, inprop: 'url' })) u.searchParams.set(k, v);
    const d = JSON.parse((await get(u.href, { headers: { 'Api-User-Agent': 'RigWingman/10 (https://rigwingman.com)' } })).body); return ((d.query && d.query.pages) || []).sort((a, b) => a.index - b.index).map((x) => ({ from: 'Wikipedia', title: text(x.title, 120), text: text(x.extract, 700), url: site(x.fullurl, 'en.wikipedia.org') })).filter((x) => x.url && x.text.length > 60 && about(q, x)).slice(0, 2);
  }
  // Both are asked at once. One of them being down does not stop the other.
  async function find(question, query) {
    // The person's own words and the words Wingman would search for find different pages, so both are asked.
    const own = words(question), q = words(query || question); if (q.length < 3) throw new Error('Ask a longer question first.'); const what = WHAT.test(String(question)), [a, c, b0] = await Promise.allSettled([help(q), own !== q && own.length > 2 ? help(own) : [], what ? wiki(q) : []]);
    // An encyclopedia explains what something is. It has nothing for a repair, so there it is only asked if Microsoft has no page.
    const b = what || (a.value || []).length || (c.value || []).length ? b0 : (await Promise.allSettled([wiki(q)]))[0]; if (a.status === 'rejected' && b.status === 'rejected') throw new Error('The internet did not answer. Check your connection and try again.'); const seen = new Set(), list = []; for (let i = 0; i < 4; i++) for (const x of [(a.value || [])[i], (c.value || [])[i]]) if (x && !seen.has(x.url.split('#')[0]) && seen.add(x.url.split('#')[0])) list.push(x); return { q, list: [...list.slice(0, 5), ...(b.value || []).slice(0, 2)] };
  }
  return { find };
};
Object.assign(module.exports, { words, text, solved, about, forUs, WHAT });
