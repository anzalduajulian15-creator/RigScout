'use strict';
// A graphics card in a box outside the PC, for laptops and handhelds. It needs the right port, costs more than people expect, and loses speed in the cable, so all three are said first.
const M = require('./match'), MARKET = require('../data/market'), { GPUS } = require('../data/gpus'), { wattsFor } = require('./parts');
const HANDS = [[/rog (xbox )?ally x|rc72l|rc73x/i, 'ROG Ally X', true], [/rog (xbox )?ally|rc71l|rc73y/i, 'ROG Ally', null], [/legion go s|83l3|83n6|83q2|83q3/i, 'Legion Go S', true], [/legion go|83e1|83n0|83n1/i, 'Legion Go', true], [/claw/i, 'MSI Claw', true], [/^(jupiter|galileo)$|steam deck/i, 'Steam Deck', false], [/ayaneo/i, 'AYANEO', null], [/onexplayer|onex/i, 'ONEXPLAYER', null], [/gpd|win (mini|max|4|5)\b/i, 'GPD', null], [/zotac.*zone|^zone$/i, 'ZOTAC Zone', true]];
// Which handheld this is, if it is one. The last value: whether its maker fitted a USB4 port.
const hand = (y) => { const t = `${(y && y.maker) || ''} ${(y && y.model) || ''}`.trim(), m = String((y && y.model) || '').trim(), h = HANDS.find(([r]) => r.test(m) || r.test(t)); return h ? { name: h[1], port: h[2] } : null; };
const BOX = [95, 250], KEEP = .8; // What boxes sold for in December 2026, and the share of its speed a card usually keeps over Thunderbolt or USB4.
function outside(s, res) {
  if (!s.system || !s.system.laptop || !s.cpu || !s.cpu.match || !s.gpu || !s.gpu.match) return null;
  const h = hand(s.system), port = s.fastPort === true ? true : h && h.port !== null ? h.port : s.fastPort === false ? false : null, now = Math.round(M.systemFps(s.gpu.match, s.cpu.match, res));
  const list = MARKET.GPU.filter((x) => x.usd && x.usd <= 700 && GPUS[x.key]).map((x) => { const g = GPUS[x.key], fps = Math.round(M.systemFps(g, s.cpu.match, res) * KEEP); return { name: x.name, usd: x.usd, fps, gain: Math.round((fps / Math.max(1, now) - 1) * 100), watts: wattsFor(g) }; }).filter((x) => x.gain >= 40).sort((a, b) => b.fps / (b.usd + 200) - a.fps / (a.usd + 200));
  const pick = list[0] || null, cheap = pick && [...list].filter((x) => x.usd < pick.usd * .85).sort((a, b) => b.fps / b.usd - a.fps / a.usd)[0];
  return { port, hand: h ? h.name : null, now, res, when: MARKET.WHEN, list: [pick, cheap].filter(Boolean), box: BOX, total: pick ? [pick.usd + BOX[0] + 60, pick.usd + BOX[1]] : null, lose: [10, 30] };
}
module.exports = { outside, hand };
