// Opens every page of the real app while Windows blocks its internet, and checks that the offline tools still answer.
const { _electron } = require('playwright-core'), path = require('path');
(async () => {
  const demo = process.argv.includes('--demo'), app = await _electron.launch({ executablePath: require('electron'), args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), path.join(__dirname, '..'), ...(demo ? ['--demo'] : [])], env: { ...process.env, RIGSCOUT_TEST: '' } }), p = await app.firstWindow(), bad = [];
  p.on('pageerror', (e) => bad.push(e.message)); for (let i = 0; i < 120 && !(await p.evaluate('!!S.a').catch(() => false)); i++) await p.waitForTimeout(1000); await p.evaluate("document.querySelector('dialog[open]')?.close(); S.hello = false; render()");
  for (const [id, n] of await p.evaluate('PAGES')) { await p.evaluate((x) => show(x), id); await p.waitForTimeout(demo ? 250 : 1500); const t = await p.innerText('main'); if (t.trim().length < 30) bad.push(`${n} is empty`); if (/undefined|\[object|NaN/.test(t)) bad.push(`${n} shows broken text`); }
  const call = (...a) => p.evaluate((x) => window.rig.call(...x), a), code = await call('gear-code', '0x80070005'); if (code[0].name !== 'Access is denied') bad.push('error codes do not work offline');
  const games = await call('games', '1080p'); if (games.length < 20) bad.push('Can I run it does not work offline'); const list = await call('gear-list').catch((e) => ({ error: e.message })); if (list.error) bad.push('devices: ' + list.error);
  if (!demo) { const net = await call('game-check', '1145360', '1080p').then(() => 'reached the internet', (e) => e.message); console.log('a new game says:', net); if (!/could not be reached|details|ERR/i.test(net)) bad.push('the block did not work: ' + net); }
  console.log(bad.length ? 'PROBLEMS ' + bad.join(' | ') : 'every page and tool works offline'); await app.close().catch(() => {}); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
