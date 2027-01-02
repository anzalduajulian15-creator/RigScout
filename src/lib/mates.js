// The characters Wingman can be. Our own drawings, made of plain shapes. draw(h, id, mood) returns one picture; CSS in mate.css moves it.
(function (root) {
  const K = '#1b1433';
  const MATES = {
    bolt: { name: 'Bolt', about: 'A pocket-size repair robot', bg: ['#1c5d80', '#4fe0ff'], pitch: 1.18, rate: 1.03 },
    ace: { name: 'Ace', about: 'A flight engineer who has seen it all', bg: ['#7a3a1d', '#ffb25c'], pitch: .8, rate: .97 },
    juno: { name: 'Juno', about: 'Builds PCs for fun on weekends', bg: ['#4b2a86', '#c6a4ff'], pitch: 1.08, rate: 1 },
    miso: { name: 'Miso', about: 'A cat who sleeps on warm laptops', bg: ['#1d6b57', '#7df0c0'], pitch: 1.35, rate: 1.04 },
    gus: { name: 'Gus', about: 'A walrus with forty years of toolboxes', bg: ['#27487d', '#9cc4ff'], pitch: .6, rate: .9 },
    ember: { name: 'Ember', about: 'A small dragon who keeps things cool', bg: ['#8a2450', '#ff9ab8'], pitch: 1.45, rate: 1.06 },
  };
  const MOODS = ['calm', 'talk', 'happy', 'think', 'worry'];
  function draw(h, id, mood = 'calm') {
    const m = MATES[id] ? id : 'bolt', b = MATES[m].bg;
    const p = (d, fill, o = {}) => h('path', { d, fill, ...o }), c = (cx, cy, r, fill, o = {}) => h('circle', { cx, cy, r, fill, ...o }), e = (cx, cy, rx, ry, fill, o = {}) => h('ellipse', { cx, cy, rx, ry, fill, ...o }), r = (x, y, width, height, rx, fill, o = {}) => h('rect', { x, y, width, height, rx, fill, ...o }), g = (cls, ...k) => h('g', { class: cls }, k);
    const ln = (d, w = 5, s = K, o = {}) => p(d, 'none', { stroke: s, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...o }), O = { stroke: K, 'stroke-width': 5, 'stroke-linejoin': 'round' };
    // Eyes and a mouth that all the living ones share. Moods swap the shapes, and the blink is a squeeze in CSS.
    const eyes = (x1, x2, y, s, iris) => g('m-eyes', mood === 'happy' ? [x1, x2].map((x) => ln(`M${x - s} ${y + 2}Q${x} ${y - s * 1.3} ${x + s} ${y + 2}`, 5.5)) : [x1, x2].map((x) => [e(x, y, s, s * 1.12, '#fff', { stroke: K, 'stroke-width': 3.5 }), g('m-look', c(x + (mood === 'think' ? s * .3 : 0), y + (mood === 'think' ? -s * .38 : s * .08), s * .62, iris), c(x + (mood === 'think' ? s * .3 : 0), y + (mood === 'think' ? -s * .38 : s * .08), s * .34, K), c(x + s * .28, y - s * .3, s * .2, '#fff'))]));
    const brows = (x1, x2, y, w, col) => g('m-brows', [[x1, 1], [x2, -1]].map(([x, k]) => { const a = mood === 'worry' ? -7 * k : mood === 'think' ? (k > 0 ? 0 : 6) : mood === 'happy' ? 0 : -2 * k, up = mood === 'happy' ? 5 : mood === 'think' && k < 0 ? 5 : 0; return ln(`M${x - w} ${y - a - up}Q${x} ${y - 6 - up} ${x + w} ${y + a - up}`, 6, col); }));
    const mouth = (x, y, w, tongue = '#ff7d8d') => g('m-mouth', mood === 'talk' ? g('m-say', p(`M${x - w} ${y - 3}Q${x} ${y} ${x + w} ${y - 3}Q${x + w * .8} ${y + w * 1.05} ${x} ${y + w * 1.05}Q${x - w * .8} ${y + w * 1.05} ${x - w} ${y - 3}Z`, '#5a1533', { ...O, 'stroke-width': 4 }), e(x, y + w * .72, w * .5, w * .24, tongue)) : mood === 'happy' ? [p(`M${x - w * 1.15} ${y - 4}Q${x} ${y + 1} ${x + w * 1.15} ${y - 4}Q${x + w * .8} ${y + w} ${x} ${y + w}Q${x - w * .8} ${y + w} ${x - w * 1.15} ${y - 4}Z`, '#5a1533', { ...O, 'stroke-width': 4 }), e(x, y + w * .7, w * .55, w * .22, tongue)] : mood === 'worry' ? ln(`M${x - w * .8} ${y + 5}Q${x} ${y - 5} ${x + w * .8} ${y + 5}`) : mood === 'think' ? ln(`M${x - w * .5} ${y + 2}L${x + w * .6} ${y - 2}`) : ln(`M${x - w} ${y - 2}Q${x} ${y + w * .7} ${x + w} ${y - 2}`));
    const mic = (x, y, tx, ty, col = '#2c2450') => [ln(`M${x} ${y}Q${x + (tx - x) * .05} ${ty + 6} ${tx} ${ty}`, 5), e(tx, ty, 8, 6, col, O)];
    const A = {
      bolt: () => [
        p('M46 200Q48 158 78 152H122Q152 158 154 200Z', '#ffd23f', O), p('M78 152H122L116 168H84Z', '#e0a91e', O), c(100, 186, 15, '#1d2b4a', O), g('m-spin', [0, 72, 144, 216, 288].map((a) => h('path', { d: 'M100 186Q104 176 111 177Q109 184 100 186Z', fill: '#4fe0ff', transform: `rotate(${a} 100 186)` }))),
        r(86, 138, 28, 16, 4, '#8fa4c4', O), ln('M92 146H108', 3),
        g('m-bob', ln('M100 46V28', 5), g('m-lamp', p('M104 6L90 24H99L95 38L111 19H102Z', '#ffe14d', { ...O, 'stroke-width': 4 })),
          [[30, 1], [170, -1]].map(([x]) => [p(`M${x - 13} 84L${x - 6} 72H${x + 6}L${x + 13} 84V104L${x + 6} 116H${x - 6}L${x - 13} 104Z`, '#8fa4c4', O), c(x, 94, 5, K)]),
          p('M58 44H142Q164 44 164 66V122Q164 144 142 144H58Q36 144 36 122V66Q36 44 58 44Z', '#f4f8ff', O), p('M36 110V122Q36 144 58 144H142Q164 144 164 122V110Q150 130 100 130T36 110Z', '#c4d4ee'), p('M58 44H142Q164 44 164 66V122Q164 144 142 144H58Q36 144 36 122V66Q36 44 58 44Z', 'none', O),
          r(50, 60, 100, 64, 20, '#152040', O), p('M58 72Q62 66 74 66H96L78 92H58Z', '#2b3c6e'),
          g('m-eyes', mood === 'happy' ? [78, 122].map((x) => ln(`M${x - 11} 92Q${x} 74 ${x + 11} 92`, 7, '#4fe0ff')) : mood === 'worry' ? [ln('M67 90L88 80', 7, '#ffc83d'), ln('M133 90L112 80', 7, '#ffc83d')] : [78, 122].map((x) => g('m-look', r(x - 8 + (mood === 'think' ? 4 : 0), mood === 'think' ? 72 : 76, 16, mood === 'think' ? 15 : 21, 8, '#4fe0ff'), c(x - 3 + (mood === 'think' ? 4 : 0), mood === 'think' ? 77 : 82, 3, '#e9fbff')))),
          g('m-mouth', mood === 'talk' ? g('m-say', r(88, 103, 24, 13, 6, '#4fe0ff')) : mood === 'worry' ? ln('M90 113Q100 104 110 113', 5, '#ffc83d') : mood === 'think' ? [86, 100, 114].map((x) => c(x, 110, 3.5, '#4fe0ff')) : ln('M88 106Q100 117 112 106', 5, '#4fe0ff')))],
      ace: () => [
        p('M22 200Q26 164 66 154H134Q174 164 178 200Z', '#4c5b3a', O), ln('M100 172V200', 4), p('M58 160Q50 178 72 186Q92 184 100 172Q108 184 128 186Q150 178 142 160Q128 146 100 148T58 160Z', '#f0dcb8', O), ln('M70 172Q78 176 84 170M116 170Q124 176 130 172', 3), p('M30 178L52 174L50 190L32 194Z', '#ffb25c', { ...O, 'stroke-width': 4 }),
        p('M82 130H118V156Q100 172 82 156Z', '#7c4a2d', O),
        g('m-bob', p('M54 82Q52 40 100 38T146 82L142 112Q134 150 100 152Q66 150 58 112Z', '#9a5f3b', O), p('M57 104Q62 122 78 118Q90 112 100 112T122 118Q138 122 143 104L141 118Q132 152 100 153Q68 152 59 118Z', '#2e1c1a'), e(100, 128, 17, 8, '#9a5f3b'), p('M52 84Q44 30 100 28T148 84Q140 78 138 64Q118 70 100 62Q80 70 62 64Q60 78 52 84Z', '#2e1c1a', O), ln('M112 38Q126 42 132 52', 3, '#8a7f8c'),
          ln('M48 84Q42 20 100 18T152 84', 8, '#1f2a44'), ln('M50 78Q46 24 100 22T150 78', 2.5, '#6d7fa8'), r(36, 76, 20, 36, 9, '#ffb25c', O), r(144, 76, 20, 36, 9, '#ffb25c', O),
          eyes(80, 120, 92, 10, '#5b3a1e'), brows(80, 120, 76, 12, '#2e1c1a'), ln('M100 92Q94 106 101 108', 4, '#6b3c22'), mouth(100, 127, 12), mic(46, 110, 74, 140))],
      juno: () => [
        p('M24 200Q28 164 68 156H132Q172 164 176 200Z', '#ff6fa8', O), p('M70 158Q76 184 100 186T130 158L118 150H82Z', '#d94a86', O), ln('M86 180V198M114 180V198', 4, '#fff'), c(86, 198, 3, '#ffe14d'), c(114, 198, 3, '#ffe14d'),
        g('m-bob', [[46, 74, 26], [60, 44, 26], [90, 28, 26], [120, 32, 26], [146, 54, 26], [156, 86, 24], [154, 118, 22], [44, 106, 24], [48, 132, 19], [150, 142, 16]].map(([x, y, q]) => c(x, y, q, '#5c2b6b', O)), [[46, 74, 24], [60, 44, 24], [90, 30, 24], [120, 34, 24], [146, 54, 24], [154, 86, 22], [152, 118, 20], [46, 106, 22], [50, 130, 17], [100, 60, 50]].map(([x, y, q]) => c(x, y, q, '#5c2b6b')),
          p('M84 130H116V158Q100 170 84 158Z', '#d08a62', O), p('M58 84Q58 50 100 50T142 84Q143 116 128 134Q114 148 100 148T72 134Q57 116 58 84Z', '#eeae84', O), p('M56 88Q52 46 100 44T144 88Q138 66 118 62Q104 76 76 72Q62 76 56 88Z', '#5c2b6b'), ln('M76 54Q92 46 106 52M58 40Q70 28 84 30M132 44Q146 50 150 62', 4, '#9455a8'), e(72, 114, 9, 5.5, '#f28b82', { opacity: .7 }), e(128, 114, 9, 5.5, '#f28b82', { opacity: .7 }),
          eyes(80, 120, 96, 10.5, '#2f8f6b'), brows(80, 120, 76, 10, '#45204f'), c(80, 96, 18, 'none', { stroke: '#ffe14d', 'stroke-width': 4.5 }), c(120, 96, 18, 'none', { stroke: '#ffe14d', 'stroke-width': 4.5 }), ln('M98 95Q100 92 102 95', 4.5, '#ffe14d'), ln('M97 110Q100 114 104 110', 3.5, '#b56a44'), mouth(100, 125, 11),
          r(44, 82, 16, 32, 8, '#4fe0ff', O), r(140, 82, 16, 32, 8, '#4fe0ff', O))],
      miso: () => [
        p('M44 200Q42 160 74 152H126Q158 160 156 200Z', '#ffe9cf', O), p('M88 168Q100 182 112 168L108 200H92Z', '#fff8ec'), p('M68 154Q100 176 132 154L130 166Q100 186 70 166Z', '#4f8cff', O), c(100, 176, 8, '#ffe14d', { ...O, 'stroke-width': 4 }), ln('M100 177V181', 3),
        g('m-bob', g('m-ear', p('M42 82L36 22Q40 16 48 20L88 48Z', '#ffe9cf', O), p('M48 66L45 34L68 50Z', '#ff9db0')), g('m-ear2', p('M158 82L164 22Q160 16 152 20L112 48Z', '#f09a4a', O), p('M152 66L155 34L132 50Z', '#ffb7c5')),
          p('M30 100Q30 46 100 44T170 100Q170 150 100 152T30 100Z', '#ffe9cf', O), p('M112 45Q168 52 169 100Q168 116 158 128Q132 112 128 84Q112 66 112 45Z', '#f09a4a'), p('M30 100Q30 46 100 44T170 100Q170 150 100 152T30 100Z', 'none', O), ln('M90 52V66M100 50V70M110 52V66', 5, '#d77d2c'),
          eyes(70, 130, 96, 15, '#4bbd6a'), e(100, 128, 26, 17, '#fff8ec'), p('M93 113H107Q106 121 100 122Q94 121 93 113Z', '#ff7d95', { ...O, 'stroke-width': 3.5 }), mood === 'talk' || mood === 'happy' ? mouth(100, 130, 10) : mood === 'worry' ? ln('M90 133Q100 125 110 133', 4) : ln('M86 126Q93 134 100 126Q107 134 114 126', 4), ln('M50 118L22 112M50 126L24 130M150 118L178 112M150 126L176 130', 3.5),
          ln('M32 86Q36 30 100 30T168 86', 7, '#2b2450'), r(20, 80, 20, 32, 9, '#45c9a0', O), r(160, 80, 20, 32, 9, '#45c9a0', O))],
      gus: () => [
        p('M14 200Q20 158 62 150H138Q180 158 186 200Z', '#3a6ab0', O), p('M62 152L72 200H128L138 152Q100 172 62 152Z', '#f0e6d2', O), ln('M72 176H128M74 188H126', 4, '#d9573f'), c(66, 180, 5, '#ffe14d', { ...O, 'stroke-width': 3.5 }), c(134, 180, 5, '#ffe14d', { ...O, 'stroke-width': 3.5 }),
        g('m-bob', p('M34 104Q32 48 100 46T166 104Q170 152 100 158T34 104Z', '#a9785f', O), p('M38 120Q52 154 100 156T162 120Q166 150 100 158T38 120Z', '#8a5c49'), p('M34 104Q32 48 100 46T166 104Q170 152 100 158T34 104Z', 'none', O),
          p('M82 130L78 170Q84 180 90 170L94 132Z', '#fffbea', { ...O, 'stroke-width': 4.5 }), p('M118 130L122 170Q116 180 110 170L106 132Z', '#fffbea', { ...O, 'stroke-width': 4.5 }), mood === 'talk' || mood === 'happy' ? mouth(100, 140, 9) : null,
          e(78, 122, 28, 19, '#d3a88c', O), e(122, 122, 28, 19, '#d3a88c', O), [[66, 118], [76, 126], [64, 128], [134, 118], [124, 126], [136, 128]].map(([x, y]) => c(x, y, 2.5, K)), ln('M52 126L30 130M54 134L36 144M148 126L170 130M146 134L164 144', 3.5), e(100, 106, 15, 10, '#3a2530', O), e(95, 102, 4, 2.5, '#8d7480'),
          eyes(72, 128, 88, 9.5, '#3a2530'), brows(72, 128, 72, 12, '#6b4436'),
          p('M40 66Q44 20 100 18T160 66Q130 52 100 54T40 66Z', '#ffc83d', O), p('M34 66Q66 44 100 46T166 66Q170 74 160 74Q130 60 100 60T40 74Q30 74 34 66Z', '#e39d14', O), p('M90 30H110V44H90Z', '#fff', { ...O, 'stroke-width': 3.5 }), ln('M96 41L104 33', 4, '#d9573f'))],
      ember: () => [
        g('m-wing', p('M52 176L14 142Q10 166 20 176Q14 184 22 196H56Z', '#ffb25c', O)), g('m-wing2', p('M148 176L186 142Q190 166 180 176Q186 184 178 196H144Z', '#ffb25c', O)), p('M54 200Q52 160 80 150H120Q148 160 146 200Z', '#ff6b7f', O), p('M78 200Q76 170 100 164T122 200Z', '#ffe0b0'), ln('M82 182H118M80 194H120', 3.5, '#e8b377'),
        g('m-bob', p('M62 54Q40 42 44 10Q66 16 82 44Z', '#fff0cf', O), p('M138 54Q160 42 156 10Q134 16 118 44Z', '#fff0cf', O), ln('M52 24L62 22M54 36L70 32M148 24L138 22M146 36L130 32', 3, '#d9b98a'), p('M100 24Q112 34 106 48H94Q88 36 100 24Z', '#ffe14d', { ...O, 'stroke-width': 4 }), p('M36 92L14 78Q16 104 36 112Z', '#ffb25c', O), p('M164 92L186 78Q184 104 164 112Z', '#ffb25c', O),
          p('M34 94Q34 44 100 42T166 94Q166 120 142 138Q124 152 100 152T58 138Q34 120 34 94Z', '#ff6b7f', O), p('M62 126Q64 106 100 106T138 126Q136 148 100 150T62 126Z', '#ffe0b0'), c(91, 115, 2.8, K), c(109, 115, 2.8, K), e(48, 112, 9, 6, '#ffe14d', { opacity: .75 }), e(152, 112, 9, 6, '#ffe14d', { opacity: .75 }), e(66, 58, 12, 6, '#ffa3ae', { transform: 'rotate(-24 66 58)' }),
          eyes(70, 130, 88, 15, '#7a3cff'), mouth(100, 130, 11), mood === 'calm' || mood === 'talk' ? p('M109 129L113 137L117 127Z', '#fff', { stroke: K, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }) : null)],
    };
    return h('svg', { viewBox: '0 0 200 200', class: `mate m-${m} is-${MOODS.includes(mood) ? mood : 'calm'}`, 'aria-hidden': 'true', focusable: 'false' }, h('rect', { width: 200, height: 200, fill: b[0] }), h('circle', { cx: 100, cy: 104, r: 92, fill: b[1], opacity: .34 }), h('circle', { cx: 100, cy: 104, r: 66, fill: b[1], opacity: .4 }), A[m]());
  }
  const api = { MATES, MOODS, draw }; if (typeof module === 'object' && module.exports) module.exports = api; else root.Mates = api;
})(typeof window === 'object' ? window : globalThis);
