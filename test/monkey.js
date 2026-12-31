// Presses every button on every page of the sample PC and fails if anything breaks. Usage: node test/monkey.js
const { _electron } = require('playwright-core'), path = require('path');
(async () => {
  const app = await _electron.launch({ executablePath: require('electron'), args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), path.join(__dirname, '..'), '--demo'] }), p = await app.firstWindow(), bad = new Map(), note = (w, m) => { if (!/net::|Failed to load|Only available on Windows|sample PC/.test(m)) bad.set(m.slice(0, 160), w); }; let at = '';
  p.on('pageerror', (e) => note(at, e.message)); p.on('console', (m) => { if (m.type() === 'error') note(at, m.text()); });
  await app.evaluate(({ shell, dialog, app: a, BrowserWindow }) => { shell.openExternal = async () => {}; shell.openPath = async () => ''; dialog.showOpenDialog = async () => ({ canceled: true, filePaths: [] }); dialog.showSaveDialog = async () => ({ canceled: true }); a.quit = () => {}; BrowserWindow.prototype.setFullScreen = () => {}; });
  await p.waitForSelector('.ways', { timeout: 60000 }); let pressed = 0; const open = (id) => p.evaluate((i) => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); show(i); }, id);
  for (const [id, name] of (await p.evaluate('PAGES')).filter((x) => !process.env.ONLY || process.env.ONLY.split(',').includes(x[0]))) {
    await open(id); await p.waitForTimeout(500); if (process.env.LOUD) console.log(name, pressed, bad.size); const seen = new Set();
    for (let round = 0; round < 70; round++) {
      const label = await p.evaluate((done) => { const root = [...document.querySelectorAll('dialog[open]')].pop() || document.querySelector('main'), b = [...root.querySelectorAll('button:not([disabled]), summary')].filter((x) => x.offsetParent).find((x) => !done.includes((x.getAttribute('aria-label') || x.textContent).trim().slice(0, 60)) && !x.closest('.tabs')); if (!b) return null; const l = (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 60); b.click(); return l; }, [...seen]);
      if (label === null) { if (await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) d.close(); return !!d; })) continue; break; }
      seen.add(label); pressed++; if (process.env.ONLY) console.log('  ' + label); at = `${name} > ${label}`; await p.waitForTimeout(45);
      const said = await p.evaluate("document.querySelector('#toast').className ? document.querySelector('#toast').textContent : ''"); if (/undefined|null|not a function|\[object|NaN|Unknown call|Something went wrong/.test(said)) note(at, 'said: ' + said);
      const text = await p.evaluate("document.querySelector('main').innerText"); const odd = /\bundefined\b|\bNaN\b|\[object Object\]/.exec(text); if (odd) note(at, `shows ${odd[0]}: ${text.slice(Math.max(0, odd.index - 40), odd.index + 30).replace(/\s+/g, ' ')}`);
      if (await p.evaluate('S.page') !== id) { await open(id); await p.waitForTimeout(250); }
    }
  }
  await Promise.race([app.close(), new Promise((r) => setTimeout(r, 4000))]); app.process().kill(); console.log(`Pressed ${pressed} buttons`); if (bad.size) { for (const [m, w] of bad) console.error(`${w}: ${m}`); process.exit(1); } process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
