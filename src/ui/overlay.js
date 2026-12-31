'use strict';
let unit = new URLSearchParams(location.search).get('unit') || 'C', last = null, ping, fps = null;
const temp = (v) => (v == null ? '--' : unit === 'F' ? Math.round(v * 1.8 + 32) + '°F' : Math.round(v) + '°C');
function draw(v) {
  last = v; const box = document.getElementById('box'); box.textContent = '';
  if (fps) { const r = document.createElement('div'); r.className = 'r f'; for (const t of ['Frames', String(Math.round(fps.fps)), 'low ' + Math.round(fps.low)]) { const e = document.createElement('span'); e.textContent = t; r.append(e); } box.append(r); }
  for (const [n, t, l, warn, bad] of [['Graphics', v.gpuTemp, v.gpuLoad, 80, 88], ['Processor', v.cpuTemp, v.cpuLoad, 80, 92], ['Memory', null, v.ramLoad], ['Ping']]) {
    const r = document.createElement('div'); r.className = 'r';
    for (const [text, cls] of n === 'Ping' ? [[n], [''], [ping === undefined ? '--' : ping === null ? 'Lost' : Math.round(ping) + ' ms', ping === null || ping > 100 ? 'bad' : ping > 60 ? 'warn' : '']] : [[n], [n === 'Memory' ? '' : temp(t), t >= bad ? 'bad' : t >= warn ? 'warn' : ''], [l == null ? '--' : Math.round(l) + '%']]) { const s = document.createElement('span'); s.textContent = text; if (cls) s.className = cls; r.append(s); }
    box.append(r);
  }
}
window.rig.on('fps', (x) => { fps = x; if (last) draw(last); });
window.rig.on('netping', (x) => { ping = x; if (last) draw(last); });
draw({}); window.rig.on('live', draw); window.rig.on('unit', (u) => { unit = u; if (last) draw(last); });
