// What to buy if a part breaks, and what is faster and still fits this PC. Shown inside each part on Upgrades.
let spareOpen = null;
function spareBlock(x) {
  const s = S.a.spares && S.a.spares[x.id]; if (!s) return null; const row = (b) => h('div', { cls: 'up', style: '--c:var(--edge)' }, h('div', null, h('h3', null, b.name), h('p', { cls: 'small' }, b.note)), h('div', null, b.usd && h('div', { cls: 'small soft' }, `About ${money(b.usd)}`)), priceBox(b.name));
  return h('div', { cls: 'spare' }, s.same.length > 0 && [h('h4', null, 'If it breaks, this one fits'), s.same.map(row)], s.faster.length > 0 && [h('h4', null, 'Better, and still fits'), s.faster.map(row)], s.check.length > 0 && [h('h4', null, s.same.length ? 'Before you buy' : 'Good to know'), h('ul', null, s.check.map((t) => h('li', null, t)))]);
}
