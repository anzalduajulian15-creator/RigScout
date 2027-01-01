'use strict';
// Your backgrounds. Pictures you pick are copied onto this PC and are never sent anywhere.
const { SCENES, NIGHT, VEIL, PRIZE, MADE, madeTidy, levelOf } = require('./lib/scenes');
const STYLE = { depth: ['flat', 'soft', 'deep'], corner: ['sharp', 'normal', 'round'], paint: ['parts', 'cpu', 'gpu', 'ram', 'disk', 'board', 'cool', 'sun', 'good', 'bad'], size: ['normal', 'large'] }, NORMAL = { depth: 'soft', corner: 'normal', paint: 'parts', size: 'normal' };
module.exports = function makeLooks({ prefs, savePrefs, pick, drop, level = () => 1, grown = () => false, owns = () => false }) {
  const o = () => (prefs.looks ||= {}), SLOTS = { head: 2560, page: 2560, card: 1600 };
  // A scene that is no longer allowed falls back by itself, for example when the 18+ switch is turned off.
  const may = (v) => (!PRIZE[v] || owns('sc-' + v)) && (SCENES[v] || (NIGHT[v] && grown())) && level() >= levelOf(v), held = (s, d) => { const v = o()[s]; return !v ? d : SCENES[v] || NIGHT[v] ? (may(v) ? v : d) : v; };
  const now = () => ({ head: held('head', 'mix'), page: held('page', 'none'), style: { ...NORMAL, ...(o().style || {}) }, grown: grown(), level: level(), bought: Object.keys(PRIZE).filter((v) => owns('sc-' + v)), veil: o().veil || 'medium', made: madeTidy(o().made || MADE), own: Object.fromEntries(Object.keys(SLOTS).filter((s) => (o().own || {})[s]).map((s) => [s, `rigart://a/look/${s}?${o().own[s]}`])) });
  const fits = (slot, v) => v === 'none' || v === 'mix' || v === 'made' || !!may(v) || (v === 'own' && !!(o().own || {})[slot]);
  return {
    now,
    set(c) { c = c || {}; for (const s of ['head', 'page']) if (c[s] !== undefined && fits(s, c[s])) o()[s] = c[s]; if (c.made) o().made = madeTidy(c.made); if (VEIL.includes(c.veil)) o().veil = c.veil; for (const [k, l] of Object.entries(STYLE)) if (l.includes(c[k])) (o().style ||= {})[k] = c[k]; savePrefs(); return now(); },
    async own(slot, clear) {
      if (!SLOTS[slot]) throw new Error('Unknown picture'); const w = (o().own ||= {});
      if (clear) { drop('look:' + slot); delete w[slot]; if (o()[slot] === 'own') o()[slot] = slot === 'head' ? 'mix' : 'none'; }
      else { if (!(await pick('look:' + slot, SLOTS[slot]))) return now(); w[slot] = Date.now(); if (slot !== 'card') o()[slot] = 'own'; }
      savePrefs(); return now();
    },
  };
};
