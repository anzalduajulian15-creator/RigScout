// The best settings for one game on this PC. Uses the frame rate RigWingman measured, if there is one, or its estimate.
const FAST = /counter-strike|valorant|fortnite|apex legends|overwatch|marvel rivals|rocket league|league of legends|dota|rainbow six|call of duty|warzone|pubg|the finals|splitgate|halo|street fighter|tekken|2xko|deadlock|battlefield|smite|xdefiant|roblox/i;
const RAYS = /cyberpunk|alan wake|control|metro exodus|spider-man|ratchet|portal|minecraft|fortnite|black myth|indiana jones|hogwarts|star wars outlaws|avatar|witcher 3|dying light|f1|resident evil|silent hill/i;
function family(g) {
  const k = (g && g.key) || ''; if (/^rtx (50|40)/.test(k)) return { up: 'DLSS', gen: true, rays: true, lag: 'NVIDIA Reflex' }; if (/^rtx/.test(k)) return { up: 'DLSS', gen: false, rays: true, lag: 'NVIDIA Reflex' }; if (/^gtx/.test(k)) return { up: 'FSR', rays: false, lag: 'NVIDIA Reflex' };
  if (/^rx 90/.test(k)) return { up: 'FSR', gen: true, rays: true, lag: 'AMD Anti-Lag' }; if (/^rx [67]\d{3}/.test(k)) return { up: 'FSR', gen: false, rays: false, lag: 'AMD Anti-Lag' }; if (/^arc/.test(k)) return { up: 'XeSS', gen: false, rays: true, lag: 'Intel XeLL' }; return { up: 'FSR', rays: false, lag: 'the low latency option' };
}
function best(game, s, res, measured) {
  const g = s.gpu && s.gpu.match, v = game.verdict; if (!g || !v || v.level === 'unknown') return null;
  const f = family(g), fast = FAST.test(game.name), hz = (s.screen && s.screen.hz) || 60, vram = s.gpu.vramGB || g.vram || 0, fps = (measured && measured.fps) || Math.min(v.card, v.chip, 300) || 0, real = !!(measured && measured.fps);
  const goal = fast ? Math.max(60, Math.min(hz, 240)) : Math.min(Math.max(60, hz >= 90 ? 90 : 60), hz < 60 ? 60 : hz), cpu = measured && measured.limit ? measured.limit === 'cpu' : v.limiter === 'processor', card = measured && measured.fps ? (cpu ? Math.max(v.card || 0, fps * 1.2) : fps) : v.card || fps, short = card < goal * .92, slow = fps < goal * .92, rich = card > goal * 1.35, L = [], add = (name, set, why) => L.push({ name, set, why });
  const step = ['no', 'try'].includes(v.level) ? 'Low' : fast ? (card >= goal * 1.6 ? 'High' : !short ? 'Medium' : 'Low') : rich ? 'Ultra' : !short ? 'High' : card >= goal * .65 ? 'Medium' : 'Low';
  add('Overall quality', step, fast ? 'Start here. In a fast game, smooth beats pretty, and simple scenes make enemies easier to see.' : 'Start with this preset, then change the ones below.');
  const tex = vram >= 12 ? 'Ultra' : vram >= 8 ? (res === '4K' ? 'Medium' : 'High') : vram >= 6 ? 'Medium' : vram >= 4 ? 'Low to Medium' : 'Low'; if (vram) add('Textures', tex, `Your card has ${Math.round(vram)} GB of memory. Textures cost almost no speed until that runs out, then the game stutters.`);
  if (f.up && (short || (res === '4K' && !rich))) add(f.up, res === '4K' ? (short ? 'Performance' : 'Quality') : short && card < goal * .6 ? 'Balanced' : 'Quality', `Draws fewer pixels and fills in the rest. The biggest free boost if the game offers it.${f.up === 'FSR' && /^rx/.test(g.key) ? ' Update AMD Software to get the newest version.' : ''}`);
  if (f.gen && !fast && fps >= 55 && fps < goal * 1.6 && hz > 90) add('Frame generation', 'On', 'Looks smoother on your fast monitor. It works best when you already get 60, and it does not make the controls feel quicker.');
  if (!fast && RAYS.test(game.name)) add('Ray tracing', f.rays && rich ? 'On, low to start' : 'Off', f.rays && rich ? 'Your graphics card has room to spare for better light and reflections.' : 'It costs a third of your frames or more. Turn it on only after everything else is smooth.');
  if (cpu && slow) { add('Crowds, traffic and physics', 'Low to Medium', 'Your processor sets the pace in this game, and these load it the most.'); add('View distance', 'Medium', 'Another one your processor pays for.'); }
  if (short || (!cpu && step !== 'Ultra')) { add('Shadows', step === 'High' ? 'Medium' : 'Low', 'The most expensive setting that you notice the least.'); if (!fast) add('Fog, clouds and reflections', step === 'High' ? 'Medium' : 'Low', 'Heavy on the graphics card for a small change.'); }
  if (fast) add(f.lag, 'On', 'Makes the mouse and controls feel quicker. It costs nothing.');
  add('Motion blur and film grain', 'Off', 'A clearer picture for free.');
  if (hz <= 60) add('V-Sync', fast ? 'Off' : 'On', fast ? 'It adds delay. A little tearing is worth it here.' : 'Stops the picture tearing, and your screen shows 60 at most.'); else if (!fps || fps >= 45) add('Frame limit', fps > hz ? `${hz - 3}` : `${Math.max(30, Math.round(Math.min(fps || goal, hz - 3) / 5) * 5)}`, `Your screen shows ${hz} a second. A limit just under what you get keeps the game even and your PC cooler.`);
  return { goal, fps: Math.round(fps) || null, real, fast, limit: cpu ? 'processor' : 'graphics card', list: L };
}
const text = (name, b) => [`${name}: best settings for my PC, from RigWingman`, ...b.list.map((x) => `${x.name}: ${x.set}`)].join('\n');
module.exports = { best, family, text };
