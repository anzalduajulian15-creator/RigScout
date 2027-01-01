'use strict';
// The stream window. One PC shows a picture, up to four friends watch, and the picture goes straight between them.
const root = document.querySelector('#stage'), el = (t, p, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p || {})) { if (v == null || v === false) continue; if (n.startsWith('on')) e.addEventListener(n.slice(2), v); else if (n === 'cls') e.className = v; else e.setAttribute(n, v === true ? '' : v); } e.append(...k.flat(9).filter((x) => x != null && x !== false)); return e; };
const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }], iceCandidatePoolSize: 2 }, SIZES = { smooth: ['Smooth, 720p at 60', 1280, 720, 60, 4e6], sharp: ['Sharp, 1080p at 60', 1920, 1080, 60, 8e6], light: ['Slow internet, 720p at 30', 1280, 720, 30, 18e5] };
let info = null, picture = null, mic = null, size = 'smooth', withSound = true, note = null; const peers = new Map(), chosen = new Set();
const say = (t) => { if (note) note.textContent = t; };
const gathered = (pc) => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 4000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); return undefined; });

// ---- Streaming ----
async function setup() {
  const list = el('div', { cls: 'srcs' }, el('p', { cls: 'soft' }, 'Looking for windows')), start = el('button', { cls: 'btn', disabled: true, onclick: go }, 'Start streaming'); let pick = null, sources = [], kind = 'window'; note = el('p', { cls: 'soft', role: 'status' });
  const load = async () => { try { sources = await window.stage.ask('sources'); } catch (e) { say(e.message); } paint(); };
  const paint = () => { const l = sources.filter((s) => s.kind === kind); list.replaceChildren(...(l.length ? l.map((s) => el('button', { cls: 'src', 'aria-pressed': String(pick === s.id), onclick: () => { pick = s.id; ready(); paint(); } }, s.pic ? el('img', { src: s.pic, alt: '' }) : el('span', { cls: 'nopic' }), el('span', null, s.name))) : [el('p', { cls: 'soft' }, kind === 'window' ? 'Open your game first, then press Look again.' : 'No screen was found.')])); };
  const ready = () => { start.disabled = !(pick && chosen.size); };
  const seg = (label, opts, now, set) => { const b = el('div', { cls: 'seg', role: 'group', 'aria-label': label }, opts.map(([v, n]) => el('button', { 'aria-pressed': String(v === now), onclick: (e) => { set(v); for (const x of b.children) x.setAttribute('aria-pressed', String(x === e.currentTarget)); } }, n))); return b; };
  const people = el('div', { cls: 'who' }, info.friends.length ? info.friends.map((f) => el('label', null, el('input', { type: 'checkbox', onchange: (e) => { if (e.target.checked && chosen.size >= info.most) { e.target.checked = false; say(`Up to ${info.most} friends can watch at once.`); return; } if (e.target.checked) chosen.add(f.id); else chosen.delete(f.id); ready(); } }), el('b', null, f.name), el('span', { cls: 'soft small' }, f.status === 'offline' ? 'Offline' : 'Online'))) : el('p', { cls: 'soft' }, 'Add friends in RigWingman first. Only friends can watch.'));
  async function go() {
    start.disabled = true; say('Starting');
    try {
      await window.stage.ask('choose', pick, withSound); const [, w, hgt, fps] = SIZES[size];
      picture = await navigator.mediaDevices.getDisplayMedia({ video: { width: { max: w }, height: { max: hgt }, frameRate: { ideal: fps, max: fps } }, audio: withSound }); picture.getVideoTracks()[0].contentHint = 'motion';
      picture.getVideoTracks()[0].addEventListener('ended', () => window.stage.ask('stop')); const r = await window.stage.ask('invite', [...chosen]); live(r);
    } catch (e) { start.disabled = false; say(/NotAllowed|Could not start/.test(e.name + e.message) ? 'That window could not be captured. Pick the whole screen, or set the game to borderless.' : e.message); }
  }
  root.replaceChildren(el('div', { cls: 'head' }, el('div', null, el('h1', null, 'Stream to friends'), el('p', { cls: 'soft' }, 'Only the friends you tick can watch. Nothing is recorded or stored.'))),
    el('div', { cls: 'gauge-top' }, el('h2', null, 'What to share'), el('div', { cls: 'row' }, seg('Kind', [['window', 'One window'], ['screen', 'Whole screen']], kind, (v) => { kind = v; pick = null; ready(); paint(); warn.hidden = v !== 'screen'; }), el('button', { cls: 'btn quiet', onclick: load }, 'Look again'))));
  const warn = el('p', { cls: 't-warn small', hidden: true }, 'Your whole screen includes messages, notifications and anything else you open. Sharing one window is safer.');
  root.append(warn, list, el('h2', { style: 'margin-top:24px' }, 'Who can watch'), people, el('div', { cls: 'row', style: 'margin:22px 0' }, seg('Quality', Object.entries(SIZES).map(([k, v]) => [k, v[0]]), size, (v) => { size = v; }), seg('Sound', [[true, 'With PC sound'], [false, 'No sound']], withSound, (v) => { withSound = v; })), note, el('div', { cls: 'row', style: 'margin-top:12px' }, start, el('button', { cls: 'btn quiet', onclick: () => window.stage.ask('stop') }, 'Cancel')),
    el('p', { cls: 'small soft', style: 'margin-top:18px' }, 'The picture goes straight from your PC to theirs, so you and the people watching can see each other\u2019s internet address. Only stream to people you trust, and make sure you may show what is on screen. Films and TV are not allowed.')); load();
}
function live(r) {
  const v = el('video', { cls: 'preview', autoplay: true, muted: true, playsinline: true }); v.muted = true; v.srcObject = picture; const count = el('div', { id: 'watchers' }); note = el('p', { cls: 'soft', role: 'status' }, r.failed.length ? r.failed.join(' ') : 'Invitations sent. They have three minutes to join.');
  const micb = el('button', { cls: 'btn quiet', 'aria-pressed': 'false', onclick: async () => { try { if (mic) { for (const t of mic.getTracks()) t.stop(); mic = null; for (const p of peers.values()) await p.voice.replaceTrack(null); } else { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false }); for (const p of peers.values()) await p.voice.replaceTrack(mic.getAudioTracks()[0]); } } catch { say('Your microphone could not be opened. Check Windows privacy settings.'); } micb.textContent = mic ? 'Turn microphone off' : 'Turn microphone on'; micb.setAttribute('aria-pressed', String(!!mic)); } }, 'Turn microphone on');
  root.replaceChildren(el('div', { cls: 'livebar' }, el('span', { cls: 'livedot' }, 'Live'), el('h1', null, 'You are streaming'), el('div', { cls: 'row' }, micb, el('button', { cls: 'btn', onclick: () => window.stage.ask('stop') }, 'Stop streaming'))), v, note, count); watchers();
}
function watchers() { const b = document.querySelector('#watchers'); if (!b) return; const on = [...peers.values()].filter((p) => p.on); b.replaceChildren(el('h2', null, `Watching (${on.length})`), ...(on.length ? on.map((p) => el('div', { cls: 'setrow' }, el('b', null, p.name), el('button', { cls: 'btn quiet', onclick: () => { p.pc.close(); peers.delete(p.id); watchers(); } }, 'Remove'))) : [el('p', { cls: 'soft' }, 'Nobody yet.')])); }
async function offer(id, name) {
  if (peers.has(id)) peers.get(id).pc.close(); if ([...peers.values()].filter((p) => p.id !== id).length >= info.most) return window.stage.ask('send', id, { t: 'full' });
  const pc = new RTCPeerConnection(ICE), p = { id, name, pc, on: false }; peers.set(id, p); for (const t of picture.getTracks()) pc.addTrack(t, picture);
  p.voice = pc.addTransceiver('audio', { direction: 'sendonly', streams: [picture] }).sender; if (mic) await p.voice.replaceTrack(mic.getAudioTracks()[0]);
  pc.addEventListener('connectionstatechange', () => { if (peers.get(id) !== p) return; p.on = pc.connectionState === 'connected'; if (['failed', 'closed'].includes(pc.connectionState)) { peers.delete(id); if (pc.connectionState === 'failed') say(`${name} could not connect. Some networks block direct connections.`); } watchers(); });
  const s = pc.getSenders().find((x) => x.track && x.track.kind === 'video'), q = s.getParameters(); q.encodings = [{ ...(q.encodings && q.encodings[0]), maxBitrate: SIZES[size][4], maxFramerate: SIZES[size][3] }]; q.degradationPreference = 'maintain-framerate'; await s.setParameters(q).catch(() => {});
  await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); return window.stage.ask('send', id, { t: 'offer', sdp: pc.localDescription.sdp });
}

// ---- Watching ----
let mine = null;
function watch() {
  const v = el('video', { cls: 'full', autoplay: true, playsinline: true, controls: true }); note = el('p', { cls: 'soft', role: 'status' }, `Asking ${info.host.name || 'your friend'} for the picture`);
  root.classList.add('watching'); root.replaceChildren(v, el('div', { cls: 'livebar' }, el('h1', null, `${info.host.name || 'Friend'}\u2019s stream`), note, el('button', { cls: 'btn', onclick: () => window.stage.ask('stop') }, 'Leave'))); mine = v; window.stage.ask('join').catch((e) => say(e.message));
}
async function answer(m) {
  for (const p of peers.values()) p.pc.close(); peers.clear(); const pc = new RTCPeerConnection(ICE), s = new MediaStream(); peers.set(m.from, { pc }); mine.srcObject = s; pc.addEventListener('track', (e) => { s.addTrack(e.track); });
  pc.addEventListener('connectionstatechange', () => { const c = pc.connectionState; say(c === 'connected' ? 'Connected' : c === 'connecting' ? 'Connecting' : c === 'failed' ? 'The two PCs could not reach each other. Some networks block direct connections. Try another network, or watch on Twitch or YouTube.' : c === 'disconnected' ? 'The connection dropped. Trying again' : ''); });
  await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); await window.stage.ask('send', m.from, { t: 'answer', sdp: pc.localDescription.sdp });
}
window.stage.on((m) => {
  const fail = () => say('Something went wrong with the connection. Try again.');
  if (m.t === 'join' && picture) { say(`${m.name} is joining`); offer(m.from, m.name).catch(fail); } else if (m.t === 'answer') { const p = peers.get(m.from); if (p && p.pc.signalingState === 'have-local-offer') p.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(fail); }
  else if (m.t === 'offer') answer(m).catch(fail); else if (m.t === 'full') say('This stream is full.'); else if (m.t === 'bye') { const p = peers.get(m.from); if (p) p.pc.close(); peers.delete(m.from); if (info.mode === 'watch') { mine.srcObject = null; say('The stream has ended.'); } else watchers(); }
});
window.stage.ask('info').then((i) => { info = i; if (i.mode === 'host') setup(); else watch(); }).catch((e) => { root.append(el('p', null, e.message)); });
