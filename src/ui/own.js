'use strict';
// Your RigWingman: keep the parts you use and switch the rest off. Off means gone from the menu and nothing running behind it.
const SECTS = [
  ['play', 'Games', 'Your library, clips, mods, game saves and news', ['library', 'homes', 'cloud', 'charts', 'mods', 'saves', 'clips', 'news', 'games']],
  ['wing', 'Wingman', 'Ask anything about your PC, and the character in the corner', ['ask']],
  ['people', 'Friends and community', 'Friends, chat, messages, videos and Discord', ['friends', 'town', 'chat', 'videos', 'dms', 'top', 'disc', 'help', 'me']],
  ['awards', 'Trophies and prizes', 'Achievements, trophies, coins and seasons', ['journey', 'quests', 'prizes']],
  ['gear', 'Gear', 'Controllers, mouse, keyboard, sound and devices', ['pads', 'kit', 'devices']],
  ['online', 'Internet', 'Connection test, VPN and privacy', ['net', 'vpn', 'tor']],
  ['shop', 'Upgrades', 'What to buy, the PC builder and deals', ['upgrades', 'build', 'fit', 'planner', 'deals']],
  ['learn', 'Learn', 'Coding lessons and Linux', ['code', 'linux']],
];
const SIZES = [['all', 'Everything', 'The whole hangar. Every section is on.', []], ['games', 'Games and my PC', 'No community, trophies or lessons.', ['people', 'awards', 'learn']], ['pc', 'Just my PC', 'Health, speed, gear, internet, upgrades and security.', ['play', 'wing', 'people', 'awards', 'learn']]];
const offList = () => [].concat(S.set.off || []), sectOf = (page) => SECTS.find((x) => x[3].includes(page)), isOff = (page) => { const x = sectOf(page); return !!x && offList().includes(x[0]); };
const sizeNow = () => { const o = [...offList()].sort().join(); return (SIZES.find((x) => [...x[3]].sort().join() === o) || ['own'])[0]; };
async function offSet(l) { const r = await attempt(() => call('settings', { off: l })); if (!r) return null; S.set = r; nav(); mateDraw(); return r; }
// Your profile belongs to the account that also locks your cloud saves, and the news page holds what is new in RigWingman, so both open at any time.
const shut9 = (page) => !['me', 'news'].includes(page) && isOff(page);
function offPage(page) { const x = sectOf(page); return [head(`${x[1]} is switched off`, 'You chose to leave this part out.'), h('div', { cls: 'notice' }, h('h3', null, x[2]), h('p', { cls: 'soft' }, 'Nothing was deleted. Turn it on and everything is where you left it.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: async () => { if (await offSet(offList().filter((k) => k !== x[0]))) render(); } }, 'Turn it on'), h('button', { cls: 'btn quiet', onclick: () => show('settings') }, 'See all sections')))]; }
const sizePick = (after) => h('div', { cls: 'sizes', role: 'group', 'aria-label': 'How much of RigWingman do you want?' }, SIZES.map(([k, n, t, l]) => h('button', { 'aria-pressed': String(sizeNow() === k), onclick: async () => { if (await offSet(l)) after(); } }, h('b', null, n), h('span', { cls: 'small' }, t))));
const sectRows = (after) => SECTS.map(([k, n, t]) => { const on = !offList().includes(k); return h('div', { cls: 'setrow' }, h('div', null, h('div', null, n), h('div', { cls: 'small soft' }, t)), h('button', { cls: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': n, onclick: async () => { if (await offSet(on ? [...offList(), k] : offList().filter((x) => x !== k))) after(); } }, on ? 'On' : 'Off')); });
// The first start asks once. Everything is on until someone picks something else.
function sizeHello() { const box = h('section', { cls: 'hlink' }), draw = () => box.replaceChildren(h('h2', null, 'How much do you want?'), h('p', { cls: 'soft' }, 'Pick a size. You can change it any time in Settings, and nothing you leave out runs in the background.'), sizePick(() => { draw(); const g = $('#hgames'); if (g) g.hidden = isOff('library'); })); draw(); return box; }

// ---- What it costs ----
let costNow = null, costBusy = false;
function costBox() {
  const c = costNow, go9 = async () => { costBusy = true; draw(); costNow = await attempt(() => call('cost')) || costNow; costBusy = false; draw(); }, box = h('div', { cls: 'cost9' });
  function draw() {
    const c = costNow; box.replaceChildren(...(c ? [h('div', { cls: 'mestats' }, [[c.mb >= 1024 ? `${(c.mb / 1024).toFixed(1)} GB` : `${c.mb} MB`, c.share == null ? 'of memory' : `of memory, ${c.share}% of yours`], [`${c.cpu}%`, 'of your processor']].map(([n, t]) => h('div', null, h('b', null, n), h('span', null, t)))), h('details', { cls: 'small' }, h('summary', null, 'What is that made of?'), h('ul', { cls: 'plainlist' }, c.list.map((x) => h('li', null, `${x.name}: ${x.mb} MB, ${x.cpu}%`))))] : [h('p', { cls: 'soft' }, 'RigWingman can measure itself and show you the real number.')]), h('div', { cls: 'row', style: 'margin-top:10px' }, h('button', { cls: 'btn quiet', disabled: costBusy, onclick: go9 }, costBusy ? 'Measuring' : c ? 'Measure again' : 'Measure it now')));
  }
  draw(); return box;
}
const ownGroup = (group) => [
  group('Your RigWingman', h('p', { cls: 'soft', style: 'margin:0 0 12px' }, 'Keep what you use. A section that is off leaves the menu, and nothing of it runs in the background. Your things stay saved.'), sizePick(render), ...sectRows(render)),
  group('What RigWingman costs your PC', costBox(), h('ul', { cls: 'plainlist', style: 'margin-top:14px' }, ['No ads, no tracking, and it installs nothing else.', S.set.autostart ? 'It starts with Windows, because you turned that on.' : 'It does not start with Windows unless you turn that on.', S.set.tray ? 'It keeps running when you close the window, because you turned that on.' : 'Close the window and it is gone. Nothing keeps running.', 'While you play, the full brain, downloads and price checks wait.'].map((t) => h('li', null, t)))),
];
