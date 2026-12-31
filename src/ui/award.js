'use strict';
async function fill(d) {
  const put = (id, t) => { document.getElementById(id).textContent = t || ''; }; document.body.className = ['bronze', 'silver', 'gold', 'platinum'].includes(d.tier) ? d.tier : 'bronze';
  put('tier', `${d.tier[0].toUpperCase() + d.tier.slice(1)} achievement, ${d.xp} points`); put('name', d.name); put('game', d.game); put('text', d.text); put('rare', d.world == null ? '' : `Only ${d.world < .1 ? 'under 0.1' : d.world < 10 ? d.world.toFixed(1) : Math.round(d.world)}% of players get this far`); if (d.world > 50) put('rare', '');
  put('who', d.who); put('lvl', `Level ${d.level} ${d.rank}`); put('url', d.url); const i = document.getElementById('pic'); i.src = ((a) => `avatars/${a}.${Number(a.slice(1)) > 106 ? 'webp' : 'svg'}`)(/^a\d{2,3}$/.test(d.avatar) ? d.avatar : 'a01'); if (d.name.length > 24) document.getElementById('name').style.fontSize = '60px';
  await Promise.all([document.fonts.ready, i.decode().catch(() => {})]); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return true;
}
