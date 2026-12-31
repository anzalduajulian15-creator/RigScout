'use strict';
// Controller maths, shared by the page and the main process: drift, circles, dead zones, and saved setups for each system.
const PadMath = (() => {
  const mag = (x, y) => Math.hypot(x, y), pct = (v) => Math.round(v * 100), mean = (a) => a.reduce((n, v) => n + v, 0) / (a.length || 1);
  // still: samples with hands off. back: where the stick settled each time it was let go.
  function drift(still, back = []) {
    if (still.length < 20) return null; const cx = mean(still.map((p) => p[0])), cy = mean(still.map((p) => p[1])), rest = mag(cx, cy), far = still.map((p) => mag(p[0], p[1])).sort((a, b) => a - b), top = far[Math.floor(far.length * .99)], shake = Math.sqrt(mean(still.map((p) => (p[0] - cx) ** 2 + (p[1] - cy) ** 2))), miss = back.length ? Math.max(...back.map((p) => mag(p[0], p[1]))) : 0, worst = Math.max(top, miss), need = Math.min(.5, Math.ceil((worst * 1.15 + .02) * 100) / 100);
    const grade = worst < .05 ? 'great' : worst < .1 ? 'ok' : worst < .2 ? 'light' : 'bad', way = rest < .03 ? null : Math.abs(cx) > Math.abs(cy) ? (cx > 0 ? 'right' : 'left') : cy > 0 ? 'down' : 'up';
    return { rest: pct(rest), top: pct(top), miss: pct(miss), shake: pct(shake * 3), worst: pct(worst), need: Math.max(5, pct(need)), grade, way, x: cx, y: cy };
  }
  // How round and how far the stick travels, from samples taken while it runs around the edge.
  function circle(samples) {
    const bins = Array(36).fill(0); for (const [x, y] of samples) { const r = mag(x, y); if (r < .5) continue; const i = Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 36) % 36; bins[i] = Math.max(bins[i], r); }
    const got = bins.filter(Boolean); if (got.length < 34) return { done: got.length / 36, bins }; const low = Math.min(...got), avg = mean(got), err = mean(got.map((r) => Math.abs(r - 1))), weak = bins.map((r, i) => [r, i]).filter(([r]) => r < .92).map(([, i]) => ((i + .5) / 36) * 360 - 180);
    return { done: 1, bins, low: pct(low), avg: pct(avg), error: Math.round(err * 1000) / 10, reach: low >= .92, weak };
  }
  // Two presses closer together than a finger can manage mean a worn switch.
  function bounce(times, gap = 45) { let n = 0; for (let i = 1; i < times.length; i++) if (times[i][0] - times[i - 1][1] < gap && times[i][0] >= times[i - 1][1]) n++; return n; }
  const BTN = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right'];
  const KIND = (id) => { const s = String(id).toLowerCase(), v = /vendor: ([0-9a-f]{4}) product: ([0-9a-f]{4})/.exec(s) || /^([0-9a-f]{4})-([0-9a-f]{4})/.exec(s), k = v ? v[1] + v[2] : ''; if (/^054c(0ce6)/.test(k)) return 'ps5'; if (k === '054c0df2') return 'edge'; if (/^054c(05c4|09cc|0ba0)/.test(k)) return 'ps4'; if (k.startsWith('054c')) return 'ps5'; if (k === '057e2009') return 'switch'; if (/^045e(02e3|0b00|0b05|0b22)/.test(k)) return 'elite'; if (/^045e(028e|028f|0719|02a1)/.test(k)) return 'x360'; if (k.startsWith('045e') || /xbox|xinput/.test(s)) return 'xbox'; return 'other'; };
  const FACE = { ps4: { a: 'Cross', b: 'Circle', x: 'Square', y: 'Triangle', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', view: 'Share', menu: 'Options', ls: 'L3', rs: 'R3' }, switch: { a: 'B', b: 'A', x: 'Y', y: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', view: 'Minus', menu: 'Plus' } }; FACE.ps5 = FACE.edge = { ...FACE.ps4, view: 'Create' };
  const PLAIN = { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'Left bumper', rb: 'Right bumper', lt: 'Left trigger', rt: 'Right trigger', view: 'View', menu: 'Menu', ls: 'Left stick press', rs: 'Right stick press', up: 'D-pad up', down: 'D-pad down', left: 'D-pad left', right: 'D-pad right' }, label = (kind, b) => (FACE[kind] || {})[b] || PLAIN[b];
  const fresh = (kind = 'xbox') => ({ name: 'My setup', kind, for: 'steam', map: Object.fromEntries(BTN.map((b) => [b, b])), dzL: 10, dzR: 10, swap: false, trig: 0 });
  const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);
  function tidy(p) { const f = fresh(), kinds = ['xbox', 'x360', 'elite', 'ps4', 'ps5', 'edge', 'switch', 'other'], m = {}; for (const b of BTN) m[b] = BTN.includes((p.map || {})[b]) || (p.map || {})[b] === 'none' ? p.map[b] : b; return { name: String(p.name || f.name).replace(/[^\p{L}\p{N} _.'()-]/gu, '').trim().slice(0, 40) || f.name, kind: kinds.includes(p.kind) ? p.kind : 'xbox', for: ['steam', 'xbox', 'ps5', 'switch', 'rig'].includes(p.for) ? p.for : 'steam', map: m, dzL: num(p.dzL, 0, 50, 10), dzR: num(p.dzR, 0, 50, 10), swap: !!p.swap, trig: num(p.trig, 0, 50, 0) }; }
  // A dead zone keeps small wobbles at zero and stretches the rest, so full tilt is still full tilt.
  function dead(x, y, dz) { const r = mag(x, y), d = dz / 100; if (r <= d) return [0, 0]; const k = Math.min(1, (r - d) / (1 - d)) / r; return [x * k, y * k]; }
  const changes = (p) => BTN.filter((b) => p.map[b] !== b);

  // ---- Steam's own file format, so the setup shows up under Templates for every game ----
  const XI = { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'shoulder_left', rb: 'shoulder_right', lt: 'TRIGGER_LEFT', rt: 'TRIGGER_RIGHT', view: 'select', menu: 'start', ls: 'JOYSTICK_LEFT', rs: 'JOYSTICK_RIGHT', up: 'dpad_up', down: 'dpad_down', left: 'dpad_left', right: 'dpad_right' }, TYPE = { xbox: 'controller_xboxone', x360: 'controller_xbox360', elite: 'controller_xboxelite', ps4: 'controller_ps4', ps5: 'controller_ps5', edge: 'controller_ps5_edge', switch: 'controller_switch_pro', other: 'controller_generic' };
  const vdf = (list, n = 0) => { const t = '\t'.repeat(n), q = (s) => '"' + String(s).replace(/["\\\r\n]/g, '') + '"'; return list.map(([k, v]) => (Array.isArray(v) ? `${t}${q(k)}\n${t}{\n${vdf(v, n + 1)}${t}}\n` : `${t}${q(k)}\t\t${q(v)}\n`)).join(''); };
  function steam(p, file) {
    const press = (b) => [['activators', p.map[b] === 'none' ? [] : [['Full_Press', [['bindings', [['binding', `xinput_button ${XI[p.map[b]]}, , `]]]]]]], ['disabled_activators', []]], group = (id, mode, inputs, set) => ['group', [['id', id], ['mode', mode], ['name', ''], ['description', ''], ['inputs', inputs], ...(set && set.length ? [['settings', set]] : [])]], raw = (d) => String(Math.round((d / 100) * 32767)), on = ' active';
    // An analog trigger stays analog when it keeps its job, or swaps with the other trigger.
    const trig = (b) => { const to = p.map[b]; return [[['click', press(b)]], to === 'lt' ? [['output_trigger', '1']] : to === 'rt' ? [['output_trigger', '2']] : [['output_trigger', '0']]]; }, stick = (click, dz, other) => [[['click', press(click)]], [['deadzone_inner_radius', raw(dz)], ...(other ? [['output_joystick', other]] : [])]];
    const L = stick('ls', p.dzL, p.swap ? '2' : null), R = stick('rs', p.dzR, p.swap ? null : '2'), T = trig('lt'), U = trig('rt');
    return vdf([['controller_mappings', [['version', '3'], ['revision', '1'], ['title', `RigWingman: ${p.name}`], ['description', 'Made with RigWingman'], ['creator', ''], ['progenitor', ''], ['url', `template://${file}`], ['export_type', 'template'], ['controller_type', TYPE[p.kind]], ['major_revision', '0'], ['minor_revision', '0'], ['Timestamp', '0'], ['actions', [['Default', [['title', 'Default'], ['legacy_set', '1']]]]], ['action_layers', []],
      group(0, 'four_buttons', [['button_a', press('a')], ['button_b', press('b')], ['button_x', press('x')], ['button_y', press('y')]]), group(1, 'dpad', [['dpad_north', press('up')], ['dpad_south', press('down')], ['dpad_east', press('right')], ['dpad_west', press('left')]], [['requires_click', '0']]), group(2, 'joystick_move', L[0], L[1]), group(3, 'joystick_move', R[0], R[1]), group(4, 'trigger', T[0], T[1]), group(5, 'trigger', U[0], U[1]),
      group(6, 'switches', [['button_escape', press('menu')], ['button_menu', press('view')], ['left_bumper', press('lb')], ['right_bumper', press('rb')]]),
      ['preset', [['id', '0'], ['name', 'Default'], ['group_source_bindings', [['6', 'switch' + on], ['0', 'button_diamond' + on], ['1', 'dpad' + on], ['2', 'joystick' + on], ['3', 'right_joystick' + on], ['4', 'left_trigger' + on], ['5', 'right_trigger' + on]]]]], ['settings', [['left_trackpad_mode', '0'], ['right_trackpad_mode', '0']]]]]]);
  }
  const steamName = (p) => `${TYPE[p.kind]}_rigscout_${p.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'setup'}.vdf`;
  // Consoles do not let a PC change their settings, so these are the exact things to enter there.
  function guide(p) {
    const l = (b) => (b === 'none' ? 'Nothing' : label(p.for === 'ps5' ? 'ps5' : p.for === 'switch' ? 'switch' : 'xbox', b)), maps = changes(p).map((b) => `${l(b)} does ${l(p.map[b])}`), dz = p.for === 'xbox' && p.kind !== 'elite' ? 'Dead zones can only be saved on an Elite controller. On others, set them inside each game:' : p.for === 'ps5' && p.kind !== 'edge' ? 'Dead zones can only be saved on a DualSense Edge. On others, set them inside each game:' : p.for === 'switch' ? 'Switch has no dead zone setting. Set it inside each game that offers it:' : 'Set the dead zones:';
    const go = { xbox: ['Open the Xbox Accessories app, on the console or on this PC. It is free in the Microsoft Store.', 'Connect the controller with a USB cable and choose it.', 'Choose Configure, then New profile. A basic controller shows Button mapping instead.'], ps5: ['On the PS5, open Settings, Accessibility, Controllers.', 'Choose Custom Button Assignments and turn it on.', 'Choose Customize Button Assignments. On a DualSense Edge, use Accessories, Controller, Custom Profiles instead.'], switch: ['On the Switch, open System Settings, Controllers and Sensors.', 'Choose Change Button Mapping, then your controller.', 'Pick Change, set the buttons, and save it as a preset.'] }[p.for] || [];
    return { steps: go, buttons: maps, zone: [dz, `Left stick ${p.dzL}%, right stick ${p.dzR}%`], swap: p.swap ? (p.for === 'xbox' ? 'Turn on Swap sticks.' : p.for === 'ps5' ? 'Swap the left and right stick in the same list.' : 'Swap the sticks inside your games. Switch cannot do it for every game.') : null };
  }
  return { drift, circle, bounce, BTN, KIND, label, fresh, tidy, dead, changes, steam, steamName, guide, mean, mag };
})();
if (typeof module !== 'undefined') module.exports = PadMath;
