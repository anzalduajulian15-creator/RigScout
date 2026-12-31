const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function html(rig, a, when = new Date()) {
  const row = (k, v) => (v ? `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>` : '');
  return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>PC report</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;color:#142}h1{margin-bottom:0}table{border-collapse:collapse;width:100%}th{text-align:left;width:170px;font-weight:600}td,th{border-top:1px solid #cdd;padding:6px 8px 6px 0;vertical-align:top}</style>
<h1>${esc(a.health.verdict)}</h1><p>PC report from RigWingman, ${esc(when.toLocaleString('en-US'))}</p><h2>Parts</h2><table>${row('Processor', rig.cpu.name)}${rig.gpus.map((g) => row('Graphics', `${g.name}${g.vramGB ? `, ${g.vramGB} GB` : ''}, driver ${g.driver || 'unknown'}`)).join('')}${row('Memory', `${rig.ram.totalGB} GB ${rig.ram.kind || ''}`)}${row('Motherboard', [rig.board.maker, rig.board.model].filter(Boolean).join(' '))}${rig.disks.map((d) => row('Drive', `${d.name}, ${d.sizeGB} GB, ${d.health}`)).join('')}${row('Windows', rig.system.os)}</table>
<h2>Bottleneck at ${esc(a.res)}</h2><p><b>${esc(a.balance.title)}.</b> ${esc(a.balance.text)}</p><h2>What to fix</h2>${a.health.issues.length ? a.health.issues.map((i) => `<h3>${esc(i.title)}</h3><p>${esc(i.why)} ${esc(i.fix)}</p>`).join('') : '<p>Nothing found.</p>'}</html>`;
}
const csv = (rows) => 'time,cpu_temp_c,gpu_temp_c,cpu_load,gpu_load\r\n' + rows.map((r) => [new Date(r[0]).toISOString(), ...r.slice(1)].map((v) => v ?? '').join(',')).join('\r\n');
module.exports = { html, csv };
