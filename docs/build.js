// Makes the website's game checker from the app's own code and data, and the privacy page from COMMUNITY.md. Run: node docs/build.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const mods = ['src/data/gpus.js', 'src/data/cpus.js', 'src/data/games.js', 'src/lib/match.js', 'src/lib/fixes.js', 'src/lib/shape.js', 'src/lib/score.js', 'src/lib/analyze.js', 'src/lib/plan.js'], id = (f) => path.basename(f, '.js');
fs.writeFileSync(path.join(__dirname, 'site', 'check.js'), `// Made by docs/build.js from RigWingman's own code. Do not edit by hand.\n(() => { 'use strict';\nconst defs = {}, done = {}, need = (n) => { n = n.split('/').pop(); if (!done[n]) { done[n] = { exports: {} }; defs[n](done[n], need); } return done[n].exports; };\n${mods.map((f) => `defs[${JSON.stringify(id(f))}] = (module, require) => {\n${read(f)}\n};`).join('\n')}\nwindow.RS = { games: need('games'), plan: need('plan'), judge: need('analyze').gameVerdict, score: need('score').score };\n})();\n${read('docs/site/check-page.js')}`);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), line = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[(.+?)\]\((https:[^)\s]+)\)/g, '<a href="$2">$1</a>');
const html = read('COMMUNITY.md').trim().split(/\n\n+/).map((b) => { const l = b.split('\n'); let out = ''; if (/^#/.test(l[0])) { const n = l[0].match(/^#+/)[0].length; out = n === 1 ? '' : `<h2>${line(l[0].slice(n + 1))}</h2>`; l.shift(); if (!l.length) return out; }
  if (/^- /.test(l[0])) return out + `<ul>${l.map((x) => `<li>${line(x.slice(2))}</li>`).join('')}</ul>`;
  if (/^\|/.test(l[0])) { const c = (x) => x.split('|').slice(1, -1).map((y) => line(y.trim())); return out + `<div class="t"><table><tr>${c(l[0]).map((x) => `<th>${x}</th>`).join('')}</tr>${l.slice(2).map((x) => `<tr>${c(x).map((y) => `<td>${y}</td>`).join('')}</tr>`).join('')}</table></div>`; }
  return out + `<p>${line(l.join(' '))}</p>`; }).join('\n');
fs.writeFileSync(path.join(__dirname, 'privacy.html'), read('docs/site/privacy-shell.html').replace('<!--COMMUNITY-->', () => html));

// The account pages use the same avatars and profile scenes as the app.
for (const d of ['avatars', 'scenes']) fs.cpSync(path.join(root, 'src/ui', d), path.join(__dirname, 'site', d), { recursive: true });

// Top games: the app and the website read the same list.
fs.copyFileSync(path.join(root, 'src/data/charts.json'), path.join(__dirname, 'charts.json'));
