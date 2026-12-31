'use strict';
// Use RigWingman with a controller: the stick or D-pad moves, A presses, B goes back, the bumpers switch tabs, Y searches, and Menu opens TV mode.
let bigOn = false, padSeen = false;
const inView = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; };
const padSpots = () => [...(([...document.querySelectorAll('dialog[open]')].pop()) || document).querySelectorAll('button:not([disabled]), a[href], input, select, textarea, summary')].filter((e) => e.tabIndex >= 0 && inView(e));
function padMove(dx, dy) {
  const all = padSpots(), now = all.includes(document.activeElement) ? document.activeElement : null; if (!now) { const first = all.find((e) => main.contains(e) && !e.closest('.tabs')) || all[0]; if (first) first.focus(); return first; }
  const a = now.getBoundingClientRect(), cx = a.left + a.width / 2, cy = a.top + a.height / 2; let best = null, score = Infinity;
  for (const e of all) { if (e === now) continue; const b = e.getBoundingClientRect(), x = b.left + b.width / 2 - cx, y = b.top + b.height / 2 - cy, fwd = dx ? (dx > 0 ? b.left - a.left : a.right - b.right) : (dy > 0 ? b.top - a.top : a.bottom - b.bottom); if (fwd < 3) continue;
    const gap = dx ? Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) : Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right)), s = Math.abs(dx ? x : y) + gap * 3 + Math.abs(dx ? y : x) * .3 + (dy && main.contains(now) !== main.contains(e) ? 5000 : 0); if (s < score) { score = s; best = e; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } else if (dy) main.scrollBy({ top: dy * 260, behavior: 'smooth' }); return best;
}
function padBack() { const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) return d.close(); if (S.page === 'library' && libOpen) { libOpen = null; return render(); } if (S.page === 'clips' && clipOpen) { clipOpen = null; return paintClips(); } $('#nav button[aria-current=page]')?.focus(); }
function padTab(d) { if (!S.a || document.querySelector('dialog[open]')) return; const x = hubOf(S.page)[3]; show(x[(x.indexOf(S.page) + d + x.length) % x.length]); }
async function bigScreen(on) { const want = on === undefined ? !bigOn : on, r = await attempt(() => call(want ? 'tv-on' : 'tv-off')); if (r) { tvApply(r); if (r.on) toast('Press F11 or the Menu button to leave TV mode'); } }
const PAD = { 0: () => { const e = document.activeElement; if (e && e !== document.body && e !== main) { if (e.tagName === 'SELECT') e.showPicker?.(); else if (textBox(e)) screenKeys(e); else e.click(); } else padMove(0, 1); }, 1: padBack, 3: () => openFind(), 4: () => padTab(-1), 5: () => padTab(1), 9: () => bigScreen(), 12: () => padMove(0, -1), 13: () => padMove(0, 1), 14: () => padMove(-1, 0), 15: () => padMove(1, 0) };
const held = {};
function padLook() {
  if (document.hasFocus()) for (const g of navigator.getGamepads()) { if (!g) continue; const now = Date.now(), job = (i) => (padUsing && PadMath.BTN[i] ? PadMath.BTN.indexOf(padUsing.map[PadMath.BTN[i]]) : i), down = new Set(g.buttons.map((b, i) => (b.pressed ? job(i) : -1)).filter((i) => PAD[i])), k = padUsing && padUsing.swap ? 2 : 0, [x, y] = padUsing ? PadMath.dead(g.axes[k] || 0, g.axes[k + 1] || 0, k ? padUsing.dzR : padUsing.dzL) : g.axes; if (S.page === 'pads' && !document.querySelector('dialog[open]')) { if (g.buttons[1] && g.buttons[1].pressed) { if (!held.out) held.out = now; else if (now - held.out > 1000) { held.out = 0; show('library'); held[1] = { at: now }; } } else held.out = 0; break; } if (Math.abs(x) > .6) down.add(x > 0 ? 15 : 14); else if (Math.abs(y) > .6) down.add(y > 0 ? 13 : 12);
    for (const i of Object.keys(held)) if (i !== 'out' && !down.has(+i)) delete held[i];
    // A press acts once. Holding a direction repeats, slowly at first.
    for (const i of down) { const h2 = held[i]; if (!h2) held[i] = { at: now + 420 }; else if (i >= 12 && now >= h2.at) h2.at = now + 130; else continue; document.body.classList.add('pad'); PAD[i](); }
    break; }
}
let padTimer = null; const padWatch = () => { const any = [...navigator.getGamepads()].some(Boolean); if (any && !padTimer) { padTimer = setInterval(padLook, 40); if (!padSeen) { padSeen = true; toast('Controller ready. A selects, B goes back, Menu opens TV mode'); } } else if (!any && padTimer) { clearInterval(padTimer); padTimer = null; } };
window.addEventListener('gamepadconnected', padWatch); window.addEventListener('gamepaddisconnected', padWatch); window.addEventListener('mousemove', () => document.body.classList.remove('pad'));
window.addEventListener('keydown', (e) => { if (e.key === 'F11') { e.preventDefault(); bigScreen(); } });

// ---- Tell us what broke ----
let lastSlip = ''; const slip = (m) => { m = String(m || '').slice(0, 300); if (!m || m === lastSlip) return; lastSlip = m; toast('Something went wrong here. "Tell us what broke" sends us the details.'); };
window.addEventListener('error', (e) => slip(`${e.message} (${String(e.filename || '').split('/').pop()}:${e.lineno})`)); window.addEventListener('unhandledrejection', (e) => slip(e.reason && e.reason.message));
function feedback() {
  const t = h('textarea', { rows: 5, maxlength: 1500, placeholder: 'What did you do, and what happened?', 'aria-label': 'What happened', style: 'width:100%;margin-top:12px' }), box = h('input', { type: 'checkbox', checked: true, id: 'fbp' });
  const words = () => [t.value.trim() || '(nothing written)', '', `RigWingman ${S.version}, page: ${(PAGES.find((x) => x[0] === S.page) || [0, ''])[1]}`, ...(lastSlip ? [`Last error: ${lastSlip}`] : []), ...(box.checked && S.rig ? [`${short(S.rig.gpu && S.rig.gpu.name)}, ${short(S.rig.cpu.name)}, ${S.rig.ram.totalGB} GB, ${S.rig.system.os || ''}`] : [])].join('\n');
  const need = () => { if (t.value.trim().length < 5) { toast('Write a few words first'); t.focus(); return false; } return true; };
  const d = dialogOf('Tell us what broke', h('p', { cls: 'soft', style: 'margin-top:6px' }, 'Or what you wish RigWingman did. Every message is read.'), t, h('label', { cls: 'small', style: 'display:flex;gap:9px;align-items:center;margin:10px 0 16px' }, box, 'Include my graphics card, processor, memory and Windows version'), h('div', { cls: 'row' },
    h('button', { cls: 'btn', onclick: async () => { if (!need()) return; await call('copy', words()); toast('Copied. Paste it in Discord'); go('https://discord.gg/umsQYypSBA'); d.close(); } }, 'Copy and open Discord'), h('button', { cls: 'btn quiet', onclick: () => { if (!need()) return; go('https://github.com/anzalduajulian15-creator/RigScout/issues/new?' + new URLSearchParams({ title: t.value.trim().split('\n')[0].slice(0, 80), body: words() })); d.close(); } }, 'Post it on GitHub')), h('p', { cls: 'small soft', style: 'margin-top:12px' }, 'Both are public, so leave out anything private.')); t.focus();
}
