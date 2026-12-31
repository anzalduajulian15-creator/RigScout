'use strict';
// Your backgrounds. Pictures you pick are copied onto this PC and are never sent anywhere.
const { SCENES, VEIL } = require('./lib/scenes');
module.exports = function makeLooks({ prefs, savePrefs, pick, drop }) {
  const o = () => (prefs.looks ||= {}), SLOTS = { head: 2560, page: 2560, card: 1600 };
  const now = () => ({ head: o().head || 'mix', page: o().page || 'none', veil: o().veil || 'medium', own: Object.fromEntries(Object.keys(SLOTS).filter((s) => (o().own || {})[s]).map((s) => [s, `rigart://a/look/${s}?${o().own[s]}`])) });
  const fits = (slot, v) => v === 'none' || v === 'mix' || !!SCENES[v] || (v === 'own' && !!(o().own || {})[slot]);
  return {
    now,
    set(c) { c = c || {}; for (const s of ['head', 'page']) if (c[s] !== undefined && fits(s, c[s])) o()[s] = c[s]; if (VEIL.includes(c.veil)) o().veil = c.veil; savePrefs(); return now(); },
    async own(slot, clear) {
      if (!SLOTS[slot]) throw new Error('Unknown picture'); const w = (o().own ||= {});
      if (clear) { drop('look:' + slot); delete w[slot]; if (o()[slot] === 'own') o()[slot] = slot === 'head' ? 'mix' : 'none'; }
      else { if (!(await pick('look:' + slot, SLOTS[slot]))) return now(); w[slot] = Date.now(); if (slot !== 'card') o()[slot] = 'own'; }
      savePrefs(); return now();
    },
  };
};
