(() => { 'use strict';
const $ = (id) => document.getElementById(id), el = (t, c, ...k) => { const e = document.createElement(t); if (c) e.className = c; e.append(...k.filter((x) => x != null && x !== false && x !== '')); return e; }, btn = (t, c, f) => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
const money = (n) => '$' + n.toLocaleString('en-US'), plus = (n) => (n > 0 ? `+${n}%` : n < 0 ? `\u2212${-n}%` : 'Same');
for (const g of FIT.gpus) $('gpu').append(new Option(g.name, g.id)); for (const c of FIT.cpus) $('cpu').append(new Option(c, c));
const q = new URLSearchParams(location.search), pick = (id, v, d) => { const s = $(id); s.value = v && [...s.options].some((o) => o.value === v) ? v : d; }, see = { group: 'sets', sort: 'value', brand: 'all', slow: false, open: 24 };
pick('gpu', q.get('gpu'), 'rtx 3060'); pick('cpu', q.get('cpu'), 'Ryzen 5 5600X'); pick('ram', q.get('ram'), '16'); pick('res', q.get('res'), '1080p');
const seg = (name, list, now, f) => { const d = el('div', 'chips', ...list.map(([v, n]) => { const b = btn(n, '', () => f(v)); b.setAttribute('aria-pressed', String(v === now)); return b; })); d.setAttribute('role', 'group'); d.setAttribute('aria-label', name); return d; };
const SORTS = [['value', 'Best value'], ['cheap', 'Cheapest first'], ['dear', 'Most expensive first'], ['fast', 'Fastest first']];
const shop = (n) => { const a = el('a', 'small', 'Compare shops'); a.href = 'parts.html?q=' + encodeURIComponent(n); return a; };
function paint() {
  const res = $('res').value, budget = +$('money').value, rig = FIT.rig($('gpu').value, $('cpu').value, +$('ram').value), all = FIT.every(rig, res), sets = FIT.combos(rig, res, budget, see.sort), g = all.groups.find((x) => x.id === see.group); history.replaceState(null, '', '?' + new URLSearchParams({ gpu: $('gpu').value, cpu: $('cpu').value, ram: $('ram').value, res }));
  const set = (k) => (v) => { see[k] = v; see.open = 24; if (k === 'group') see.brand = 'all'; paint(); }, kinds = [['sets', 'Parts together'], ...all.groups.map((x) => [x.id, x.id === 'platform' ? 'New platform' : x.name])], out = [seg('Kind of part', kinds, see.group, set('group')), seg('Order', SORTS, see.sort, set('sort'))];
  if (!g) { out.push(el('p', 'soft', sets.list.length ? `We tried ${sets.tried} combinations. These ${sets.list.length} are worth your money: nothing else gives more for the same price.` : 'Nothing at this price makes a real difference. Raise the limit, or keep what you have.'));
    out.push(...sets.list.slice(0, see.open).map((c) => el('div', 'fitrow', el('div', '', el('h3', '', c.parts.map((p) => p.name).join(' + ')), el('p', 'small soft', `${c.parts.length > 1 ? c.parts.map((p) => money(p.usd)).join(' + ') + '. ' : ''}Works with a good ${c.psu} W power supply.`)), el('div', 'gain', plus(c.gain), el('small', '', `about ${c.fps} fps`)), el('b', 'usd', money(c.usd)))));
  } else {
    const brands = [...new Set(g.items.map((x) => x.brand).filter(Boolean))], fast = ['gpu', 'cpu', 'platform'].includes(g.id), list = g.items.filter((x) => (see.brand === 'all' || x.brand === see.brand) && (see.slow || !fast || x.gain >= 0)).sort(FIT.SORT[see.sort]), slow = g.items.filter((x) => x.gain < 0).length;
    if (brands.length > 1) out.push(seg('Brand', [['all', 'All brands'], ...brands.map((b) => [b, b])], see.brand, set('brand'))); out.push(el('p', 'task9', g.rule));
    out.push(...(list.length ? list.slice(0, see.open).map((x) => el('div', 'fitrow', el('div', '', el('h3', '', x.name), el('p', 'small soft', [x.socket && `Socket ${x.socket}.`, x.gb && `${x.gb} GB.`, x.psu && `Needs a ${x.psu} W power supply.`, x.held && 'Your processor would hold this card back.', x.note].filter(Boolean).join(' '))), el('div', 'gain' + (x.gain < 0 ? ' less' : ''), fast ? plus(x.gain) : '', x.fps ? el('small', '', `about ${x.fps} fps`) : ''), el('div', 'usd', el('b', '', x.usd ? money(x.usd) : 'Price varies'), shop(x.name)))) : [el('p', 'soft', g.items.length ? 'Nothing here is faster than what you have.' : 'Nothing to buy here.')]));
    if (list.length > see.open) out.push(btn(`Show ${list.length - see.open} more`, 'btn quiet', () => { see.open += 40; paint(); })); if (fast && slow) out.push(btn(see.slow ? 'Hide slower parts' : `Show ${slow} slower ones`, 'link', () => set('slow')(!see.slow)));
  }
  $('out').replaceChildren(...out); $('now').textContent = all.now ? `Your PC today: about ${all.now} fps in demanding games at ${res}` : '';
}
for (const id of ['gpu', 'cpu', 'ram', 'res', 'money']) $(id).addEventListener('change', paint); $('f').addEventListener('submit', (e) => e.preventDefault()); paint();
})();
