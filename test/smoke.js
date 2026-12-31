// Opens the real app, visits every page and saves a picture of each. Usage: node test/smoke.js [--demo] [path to RigScout.exe]
const { _electron } = require('playwright-core'), path = require('path'), fs = require('fs');
const demo = process.argv.includes('--demo'), exe = process.argv.slice(2).find((x) => !x.startsWith('--')), out = path.join(__dirname, '..', 'shots');
(async () => {
  fs.mkdirSync(out, { recursive: true }); const bad = [];
  const args = [...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...(exe ? [] : [path.join(__dirname, '..')]), ...(demo ? ['--demo'] : [])];
  const app = await _electron.launch({ executablePath: exe || require('electron'), args, timeout: 60000 });
  const p = await app.firstWindow(); p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) bad.push(m.text()); });
  await p.waitForSelector('.map', { timeout: 150000 }); await p.waitForTimeout(demo ? 3000 : 25000);
  const text = {};
  if (process.argv.includes('--parts')) {
    // Stand-in parts for a test machine that has no graphics card, so live Steam data gets real answers.
    await p.evaluate(() => window.rig.call('settings', { gpuAs: 'rtx 3060', cpuAs: 'Ryzen 5 5600X' })); await p.click('text=Scan again'); await p.waitForSelector('.map', { timeout: 150000 });
    await p.click('nav > button:text-is("Games")'); await p.waitForTimeout(75000);
    text['Every game'] = (await p.evaluate(() => window.rig.call('games', '1080p'))).map((g) => [g.name, g.live ? 'live' : 'built-in', g.verdict.label, g.verdict.fps, g.price, g.off, JSON.stringify(g.asks), g.ram, g.gb].join(' | '));
    text.Search = await p.evaluate(() => window.rig.call('game-search', 'hades')); text.Price = await p.evaluate(() => window.rig.call('price', 'GeForce RTX 5070')); text.Share = await p.evaluate(() => window.rig.call('share', '1080p').then((u) => u.slice(0, 22) + ' ' + u.length)); text.Update = await p.evaluate(() => window.rig.call('update').catch((e) => e.message));
  }
  for (const n of await p.$$eval('nav button[class=""], nav > button', (b) => b.map((x) => x.textContent))) {
    await p.click(`nav > button:text-is("${n}")`); await p.waitForTimeout(demo ? 900 : 5000);
    if (n === 'Planner') { await p.selectOption('#pg', 'rtx 5070'); await p.waitForTimeout(800); }
    if (n === 'Speed test' && !process.argv.includes('--quick')) { await p.click('text=Run speed test'); await p.waitForSelector('text=/^Finished|could not|cannot/', { timeout: 90000 }).catch(() => bad.push('speed test did not finish')); }
    if (n === 'Fix it') { await p.click('.ask button >> nth=0'); await p.waitForTimeout(500); }
    if (n === 'Internet') { await p.click('text=Test my internet'); await p.waitForSelector('text=Ping by game region', { timeout: 120000 }).catch(() => bad.push('internet test did not finish')); await p.waitForTimeout(3000); }
    if (n === 'Temps') { await p.click('button:text-is("Show")'); await p.waitForTimeout(2500); }
    if (n === 'Games' && !demo) await p.waitForTimeout(12000);
    text[n] = await p.innerText('main'); const wide = await p.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth; }); if (wide > 0) bad.push(`${n} is ${wide}px too wide`);
    await p.screenshot({ path: path.join(out, n.toLowerCase().replace(/ /g, '-') + '.png') });
  }
  fs.writeFileSync(path.join(out, 'text.json'), JSON.stringify(text, null, 1));
  await app.close(); if (bad.length) { console.error(bad.join('\n')); process.exit(1); } console.log('All pages opened: ' + Object.keys(text).join(', '));
})().catch((e) => { console.error(e); process.exit(1); });
