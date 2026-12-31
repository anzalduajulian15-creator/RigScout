// Opens the real app, visits every page and saves a picture of each. Usage: node test/smoke.js [--demo] [path to RigScout.exe]
const { _electron } = require('playwright-core'), path = require('path'), fs = require('fs');
const demo = process.argv.includes('--demo'), exe = process.argv.slice(2).find((x) => !x.startsWith('--')), out = path.join(__dirname, '..', 'shots');
(async () => {
  fs.mkdirSync(out, { recursive: true }); const bad = [];
  const args = [...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...(exe ? [] : [path.join(__dirname, '..')]), ...(demo ? ['--demo'] : [])];
  const app = await _electron.launch({ executablePath: exe || require('electron'), args, timeout: 60000 });
  const p = await app.firstWindow(); p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) bad.push(m.text()); });
  const until = async (test, ms) => { for (const end = Date.now() + ms; Date.now() < end; await p.waitForTimeout(300)) if (await p.evaluate(test).catch((e) => { if (/is not defined|context was destroyed/i.test(e.message)) return false; throw e; })) return; throw new Error('Waited too long for ' + test); }, ready = () => until('!!S.a && !!S.page', 150000), open = (id) => p.evaluate(`show('${id}')`); await ready(); await p.waitForTimeout(demo ? 3000 : 25000);
  const text = {};
  if (process.argv.includes('--parts')) {
    // Stand-in parts for a test machine that has no graphics card, so live Steam data gets real answers.
    await p.evaluate(() => window.rig.call('settings', { gpuAs: 'rtx 3060', cpuAs: 'Ryzen 5 5600X' })); await p.evaluate("S.a = null; boot('overview')"); await ready();
    await open('games'); await p.waitForTimeout(75000);
    text['Every game'] = (await p.evaluate(() => window.rig.call('games', '1080p'))).map((g) => [g.name, g.live ? 'live' : 'built-in', g.verdict.label, g.verdict.fps, g.price, g.off, JSON.stringify(g.asks), g.ram, g.gb].join(' | '));
    text.Search = await p.evaluate(() => window.rig.call('game-search', 'hades')); text.Price = await p.evaluate(() => window.rig.call('price', 'GeForce RTX 5070')); text.Share = await p.evaluate(() => window.rig.call('share', '1080p').then((u) => u.slice(0, 22) + ' ' + u.length)); text.Update = await p.evaluate(() => window.rig.call('update').catch((e) => e.message));
  }
  const said = await p.evaluate("document.querySelector('#toast').textContent"); if (/undefined|null|not a function/i.test(said)) bad.push('error at startup: ' + said);
  for (const [id, n] of await p.evaluate('PAGES')) {
    if (n === 'News' && !demo) continue;
    await open(id); await p.waitForTimeout(demo ? 900 : 5000);
    if (n === 'Planner') { await p.selectOption('#pg', 'rtx 5070'); await p.waitForTimeout(800); }
    if (n === 'Speed test' && !process.argv.includes('--quick')) { await p.click('text=Run speed test'); await p.waitForSelector('text=/^Finished|could not|cannot/', { timeout: 90000 }).catch(() => bad.push('speed test did not finish')); }
    if (n === 'VPN') { if (demo) { await p.click('.power'); await p.waitForSelector('text=Should you game with it on?'); await p.waitForTimeout(4500); } else await p.waitForTimeout(8000); }
    if (n === 'Library') { await p.waitForSelector('.blades', { timeout: 100000 }).catch(() => bad.push('library did not load')); if (process.argv.includes('--parts')) {
      // The stand-in game that test/windows.ps1 installed. Find it, dress it up, start it, and check that the session is saved.
      const see = () => p.evaluate(() => window.rig.call('library', '1080p')), one = async () => (await see()).games.find((g) => g.name === 'Hades'), g = await one(); text['Library data'] = await see();
      if (!g) bad.push('the stand-in game was not found'); else {
        await app.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }); }, path.join(__dirname, '..', 'docs', 'overview.png'));
        await p.waitForTimeout(4000); text['Cover art'] = await p.evaluate(() => [...document.querySelectorAll('.tile')].map((t) => { const i = t.querySelector('img'); return t.querySelector('.tname').textContent + ': ' + (i ? i.src.slice(0, 80) + ' ' + i.naturalWidth : 'none'); })); if (!text['Cover art'].some((x) => /Hades: https.* [1-9]/.test(x))) bad.push('no cover art from Steam: ' + text['Cover art']);
        await p.click('.tname:text-is("Hades")'); await p.click('text=Change background'); await p.waitForTimeout(3000);
        const art = await p.evaluate(() => { const i = document.querySelector('.hero img'); return i && [i.src.slice(0, 40), i.naturalWidth]; }); if (!art || !art[0].startsWith('rigart:') || !art[1]) bad.push('background did not show: ' + art);
        await p.click('.play'); await p.waitForSelector('text=Playing now', { timeout: 60000 }).catch(() => bad.push('the running game was not noticed')); await p.screenshot({ path: path.join(out, 'playing.png') });
        for (let i = 0; i < 30 && !(await one()).sessions.length; i++) await p.waitForTimeout(5000);
        const ses = (await one()).sessions[0]; text.Session = ses; if (!ses || ses.mins < 1 || ses.n < 10) bad.push('the session was not saved: ' + JSON.stringify(ses)); await p.waitForTimeout(1500);
        const card = await p.evaluate(() => window.rig.call('card-share', '1080p').then((u) => u.length)); text.Card = card; if (card < 50000) bad.push('gamer card picture is empty');
        const key = await p.evaluate(() => window.rig.call('card-xbox', 'not-a-real-key-000').then(() => 'accepted', (e) => e.message)); text['Wrong Xbox key'] = key;
        const X = require('../src/lib/xbox'); text['Microsoft sign-in with a made-up ID'] = await X.begin(async (u, o) => { const r = await fetch(u, o); return { status: r.status, json: await r.json() }; }, '11111111-2222-3333-4444-555555555555').catch((e) => e.message); text['Steam friend lookup'] = await p.evaluate(() => window.rig.call('friends-add', { store: 'Steam', name: 'https://steamcommunity.com/id/robinwalker' }).then((r) => r.people.map((x) => [x.name, x.state, x.game, !!x.pic]), (e) => e.message)); if (typeof text['Steam friend lookup'] === 'string') bad.push('Steam friend could not be read: ' + text['Steam friend lookup']); text['Steam level'] = await fetch('https://steamcommunity.com/miniprofile/22202/json').then((r) => r.json()).then((j) => j.level, (e) => e.message);
      } }
      if (demo) { await p.screenshot({ path: path.join(out, 'library-all.png') }); await p.click('.tname >> nth=0'); await p.waitForTimeout(500); } }
    if (n === 'Security') { await p.waitForSelector('.shield, #guard .notice', { timeout: 120000 }).catch(() => bad.push('security did not load')); await p.click('text=Check them'); await p.waitForSelector('text=/worth a look|come from makers/', { timeout: 180000 }).catch(() => bad.push('startup check did not finish')); if (demo) { await p.click('text=Quick scan'); await p.waitForSelector('text=No threats found', { timeout: 20000 }).catch(() => bad.push('demo scan did not finish')); } }
    if (n === 'Performance') { for (const [m, label] of [['economy', 'Economy'], ['performance', 'Performance']]) { await p.click(`.mode:has-text("${label}")`); await until(`mode === '${m}'`, 30000).catch(() => bad.push(label + ' mode did not turn on')); } if (demo) { await p.click('.big2'); await p.click('text=Turn on the boost >> nth=-1'); await p.waitForSelector('.boost.on'); } }
    if (demo && n === 'Chat') { await p.fill('.composer textarea', 'Hello <b>there</b> https://store.steampowered.com/app/620'); await p.press('.composer textarea', 'Enter'); await p.waitForTimeout(500); if (await p.$('.mbody b')) bad.push('chat text ran as code'); if (!(await p.$('.mbody .link'))) bad.push('a good link is not clickable'); await p.click('.mname >> nth=0'); await p.waitForSelector('.pcard'); await p.waitForTimeout(400); await p.screenshot({ path: path.join(out, 'player.png') }); await p.click('dialog >> text=Close'); }
    if (demo && n === 'Messages') { await p.click('.prmain >> nth=1'); await p.waitForSelector('.bub'); }
    if (n === 'Achievements') await p.waitForSelector('.aw, .awards', { timeout: 60000 }).catch(() => bad.push('achievements did not load'));
    if (n === 'Fix it') { await p.click('.ask button >> nth=0'); await p.waitForTimeout(500); }
    if (n === 'Internet') { await p.click('text=Test my internet'); await p.waitForSelector('text=Ping by game region', { timeout: 120000 }).catch(() => bad.push('internet test did not finish')); await p.waitForTimeout(3000); }
    if (n === 'Temps') { await p.click('button:text-is("Show")'); await p.waitForTimeout(2500); }
    if (n === 'Can I run it' && !demo) await p.waitForTimeout(12000);
    text[n] = await p.innerText('main'); const wide = await p.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth; }); if (wide > 0) bad.push(`${n} is ${wide}px too wide`);
    await p.screenshot({ path: path.join(out, n.toLowerCase().replace(/ /g, '-') + '.png') });
  }
  if (process.platform === 'win32' && !demo) {
    // Count real frames of this very window, the way the app counts a game's.
    const F = require('../src/lib/frames'), read = F.reader(), sum = F.tally(), native = path.join(__dirname, '..', 'native', 'PresentMon.exe'); await open('overview'); await p.bringToFront(); let head = '', err = '';
    await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:999;pointer-events:none'; document.body.append(d); let n = 0; const f = () => { d.style.background = `rgba(${n++ % 255},0,0,.05)`; if (n < 900) requestAnimationFrame(f); else d.remove(); }; f(); });
    const m = require('child_process').spawn(native, ['--process_name', path.basename(exe || require('electron')), '--output_stdout', '--no_console_stats', '--session_name', 'RigScoutSmoke', '--stop_existing_session', '--no_track_input', '--timed', '8', '--terminate_after_timed']); let buf = '';
    m.stderr.on('data', (d) => { err += d; }); m.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); if (!head) head = l; buf = buf.slice(i + 1); const f = read(l); if (f) sum.add(f); } }); await new Promise((r) => { m.on('close', r); setTimeout(() => { m.kill(); r(); }, 25000); });
    text['Frame counter'] = { head: head.slice(0, 300), said: err.slice(0, 300), got: sum.get() }; console.log('Frame counter: ' + JSON.stringify(text['Frame counter'])); if (!/MsBetweenPresents/.test(head)) bad.push('the frame counter gave no list of frames: ' + err.slice(0, 200));
    // How much of the PC RigScout uses while nobody looks at it.
    const all = () => { const o = require('child_process').execFileSync('powershell.exe', ['-NoProfile', '-Command', `$me = @(${process.pid}); $k = @(Get-CimInstance Win32_Process); $ids = @(${app.process().pid}); do { $n = $ids.Count; $ids = @($ids + @($k | Where-Object { $ids -contains $_.ParentProcessId } | ForEach-Object { $_.ProcessId }) | Select-Object -Unique) } while ($ids.Count -gt $n); $p = @(Get-Process -Id $ids -ErrorAction SilentlyContinue); @{ cpu = ($p | Measure-Object CPU -Sum).Sum; mb = [math]::Round(($p | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB); n = $p.Count; names = (($p | ForEach-Object { $_.ProcessName + ':' + [math]::Round($_.PrivateMemorySize64 / 1MB) }) -join ' ') } | ConvertTo-Json -Compress`]).toString(); return JSON.parse(o); };
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize()); await p.waitForTimeout(8000); const u1 = all(), t1 = Date.now(); await p.waitForTimeout(30000); const u2 = all(); text['Idle use'] = { percent: Math.round((u2.cpu - u1.cpu) / ((Date.now() - t1) / 1000) / require('os').cpus().length * 1000) / 10, mb: u2.mb, n: u2.n, names: u2.names, cores: require('os').cpus().length }; console.log('Idle use: ' + JSON.stringify(text['Idle use'])); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].restore());
    text['Services'] = await p.evaluate(() => window.rig.call('services')); text['Contacts'] = await p.evaluate(() => window.rig.call('contacts')); text['Every part'] = await p.evaluate(() => S.a.parts.list.map((x) => [x.name, x.have, x.word, x.why].join(' | '))); text['Driver'] = await p.evaluate(() => S.a.driver); text['Clips state'] = await p.evaluate(() => window.rig.call('clips')); console.log(JSON.stringify([text.Services, text.Contacts, text['Every part'], text.Driver, text['Clips state']])); if (!text.Contacts.length) bad.push('the contact list is empty');
  }
  fs.writeFileSync(path.join(out, 'text.json'), JSON.stringify(text, null, 1));
  await app.close(); if (bad.length) { console.error(bad.join('\n')); process.exit(1); } console.log('All pages opened: ' + Object.keys(text).join(', '));
})().catch((e) => { console.error(e); process.exit(1); });
