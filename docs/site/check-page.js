(() => { 'use strict';
const $ = (id) => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
const LV = [['max', 'Maximum settings'], ['high', 'High settings'], ['med', 'Medium settings'], ['low', 'Low settings'], ['no', 'Below minimum']], gpus = RS.plan.gpuList(), cpus = RS.plan.CPU_NAMES;
for (const g of gpus) $('gpu').append(new Option(g.name, g.id)); for (const c of cpus) $('cpu').append(new Option(c, c));
const q = new URLSearchParams(location.search), pick = (id, v, d) => { const s = $(id); s.value = v && [...s.options].some((o) => o.value === v) ? v : d; };
pick('gpu', q.get('gpu'), 'rtx 3060'); pick('cpu', q.get('cpu'), 'Ryzen 5 5600X'); pick('ram', q.get('ram'), '16'); pick('res', q.get('res'), '1080p');
const link = () => location.origin + location.pathname + '?' + new URLSearchParams({ gpu: $('gpu').value, cpu: $('cpu').value, ram: $('ram').value, res: $('res').value });
function paint(save) {
  const rig = RS.plan.withParts({ cpu: {}, gpu: null, ram: {}, volumes: [], system: {} }, { gpu: $('gpu').value, cpu: $('cpu').value, ram: $('ram').value }), res = $('res').value;
  const list = RS.games.map((g) => ({ g, v: RS.judge(g, rig, res) })), at = (k) => LV.findIndex((x) => x[0] === k), can = list.filter((x) => !['no', 'unknown'].includes(x.v.level)).length, s = RS.score(rig);
  list.sort((a, b) => at(a.v.level) - at(b.v.level) || a.g.name.localeCompare(b.g.name));
  $('sum').textContent = `This PC can run ${can} of ${list.length} games at ${res}`; $('score').textContent = s ? `RigWingman score: ${s.points} out of 1,000. ${s.tier}.` : '';
  $('list').replaceChildren(...list.map(({ g, v }) => { const r = el('div', 'game ' + v.level), d = el('div'); d.append(el('h3', '', g.name), el('p', '', v.notes[0] || (v.level === 'max' ? 'Plenty of room to spare.' : `The ${v.limiter} sets the limit.`))); const n = el('div', 'n'); n.append(el('b', '', v.label), el('span', '', v.fps ? `about ${v.fps} fps` : '')); r.append(d, n); return r; }));
  if (save) history.replaceState(null, '', link());
}
for (const id of ['gpu', 'cpu', 'ram', 'res']) $(id).addEventListener('change', () => paint(true)); $('f').addEventListener('submit', (e) => e.preventDefault());
$('share').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link()); $('said').textContent = 'Link copied'; } catch { $('said').textContent = link(); } });
paint(false);
})();
