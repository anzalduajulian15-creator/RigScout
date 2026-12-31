// "Is it me or them?" Asks each service's own public status page.
const PAGES = [['Steam', 'https://api.steampowered.com/ISteamWebAPIUtil/GetServerInfo/v1/', 'https://store.steampowered.com/'], ['Epic Games', 'https://status.epicgames.com/api/v2/summary.json', 'https://status.epicgames.com/'], ['Discord', 'https://discordstatus.com/api/v2/summary.json', 'https://discordstatus.com/'], ['Cloudflare', 'https://www.cloudflarestatus.com/api/v2/summary.json', 'https://www.cloudflarestatus.com/']];
const WORDS = { none: ['up', 'Working'], minor: ['part', 'Small problems'], major: ['down', 'Big problems'], critical: ['down', 'Down'], maintenance: ['part', 'Maintenance'] };
function read(name, j) {
  if (name === 'Steam') return j && j.servertime ? { state: 'up', text: 'Working' } : { state: 'part', text: 'Answered oddly' };
  const w = WORDS[j && j.status && j.status.indicator]; if (!w) return { state: 'part', text: 'Answered oddly' };
  const news = [].concat((j && j.incidents) || []).slice(0, 2).map((x) => String((x && x.name) || '').slice(0, 140)).filter(Boolean); return { state: w[0], text: w[1], news };
}
async function look(get) { return Promise.all(PAGES.map(async ([name, api, page]) => { try { return { name, page, ...read(name, await get(api)) }; } catch { return { name, page, state: 'none', text: 'No answer' }; } })); }
module.exports = { look, read, PAGES };
