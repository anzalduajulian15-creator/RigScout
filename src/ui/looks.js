'use strict';
// Backgrounds for the header and the page. Drawn scenes, or a picture from this PC.
let look = null;
const needLooks = async () => { if (!look) look = await call('look-get').catch(() => ({ head: 'mix', page: 'none', veil: 'medium', own: {} })); return look; };
const sceneUrl = (id, slot) => (id === 'own' ? look.own[slot] : Scenes.SCENES[id] ? new URL(`scenes/${id}.svg`, location.href).href : null);
const sceneFor = (slot) => { const v = look ? look[slot] : 'none'; return sceneUrl(v === 'mix' ? Scenes.MIX[hubOf(S.page)[0]] || 'skyline' : v, slot); };
function dressPage() {
  if (!look || !S.page) return; const b = document.body;
  for (const slot of ['head', 'page']) { const u = sceneFor(slot); if (u) { b.style.setProperty(`--${slot}pic`, `url("${u}")`); b.dataset[slot + 'pic'] = look.veil; } else { b.style.removeProperty(`--${slot}pic`); delete b.dataset[slot + 'pic']; } }
}
function looksBox(slot = 'head') {
  const box = h('div'), put = async (c) => { const r = await attempt(() => call('look-set', c)); if (r) { look = r; dressPage(); paint(); } }, mine = async (clear) => { const r = await attempt(() => call('look-own', slot, clear)); if (r) { look = r; dressPage(); paint(); } };
  const pick = (id, name, u) => h('button', { type: 'button', cls: 'scenepick', 'aria-pressed': String(look[slot] === id), onclick: () => put({ [slot]: id }) }, h('span', { cls: 'sceneimg' + (id === 'mix' ? ' mixed' : ''), 'aria-hidden': 'true' }, id === 'mix' ? ['skyline', 'forest', 'sunset', 'orbit'].map((x) => h('img', { src: sceneUrl(x), alt: '' })) : u && h('img', { src: u, alt: '' })), h('span', null, name));
  function paint() {
    const own = look.own[slot], key = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
    box.replaceChildren(h('div', { cls: 'gauge-top' }, h('div', { cls: 'seg', role: 'group', 'aria-label': 'What to change' }, [['head', 'Header'], ['page', 'Page background']].map(([v, n]) => h('button', { type: 'button', 'data-k': v, 'aria-pressed': String(slot === v), onclick: () => { slot = v; paint(); } }, n))),
      h('div', { cls: 'row' }, h('span', { cls: 'soft small', id: 'veil' }, 'How much of it shows'), h('div', { cls: 'seg', role: 'group', 'aria-labelledby': 'veil' }, [['light', 'A little'], ['medium', 'Some'], ['strong', 'More']].map(([v, n]) => h('button', { type: 'button', 'data-k': v, 'aria-pressed': String(look.veil === v), onclick: () => put({ veil: v }) }, n))))),
    h('div', { cls: 'scenes' }, pick('mix', 'One for each section'), pick('none', 'Plain color'), own && pick('own', 'My picture', own), Object.entries(Scenes.SCENES).map(([id, n]) => pick(id, n, sceneUrl(id)))),
    h('div', { cls: 'row', style: 'margin-top:16px' }, h('button', { type: 'button', cls: 'btn', onclick: () => mine(false) }, own ? 'Choose another picture' : 'Use my own picture'), own && h('button', { type: 'button', cls: 'btn quiet', onclick: () => mine(true) }, 'Remove my picture'), h('button', { type: 'button', cls: 'btn quiet', onclick: () => d.close() }, 'Done')),
    h('p', { cls: 'small soft', style: 'margin-top:12px' }, 'Your picture stays on this PC and only you see it. Use one you made or are allowed to use.'));
    if (key) box.querySelector(`[data-k="${key}"]`)?.focus();
  }
  const d = dialogOf('Change background', box); d.classList.add('wide'); paint();
}
