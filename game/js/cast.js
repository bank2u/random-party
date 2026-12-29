/* The gang: one character for every guest. Outline, print dots, eyes, mouth and limbs are shared,
   so every character belongs together. A character only brings its body: see `add` below. Canvas 240 x 260. */
(function (root) {
  'use strict';
  const INK = '#1c1230', C = { white: '#ffffff', cream: '#fff1cc', gold: '#ffc53d', orange: '#ff9838', coral: '#ff6b4a', red: '#e23b3b', pink: '#ff9ec4', lilac: '#a98be0', sky: '#79b8ff', mint: '#58cfae', leaf: '#3f9b5f', brown: '#a8643c', bark: '#6b3d2a' };
  const MOODS = ['idle', 'happy', 'nervous', 'out'], cast = [];

  const line = (d, w, c) => `<path d="${d}" fill="none" stroke="${c || INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dot = (x, y, r, f, w) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${w ? ` stroke="${INK}" stroke-width="${w}"` : ''}/>`;

  const MOUTH = {
    idle: line('M-13 28 Q1 40 15 27', 6), nervous: line('M-16 35 q5 -9 10 0 t10 0 t10 0', 6), out: line('M-12 38 Q0 26 14 37', 6),
    happy: `<path d="M-17 25 Q0 29 18 24 Q16 50 0 50 Q-15 50 -17 25Z" fill="${INK}"/><path d="M-9 42 Q1 35 11 41 Q7 49 0 49 Q-6 49 -9 42Z" fill="${C.coral}"/>`,
  };
  /* googly eyes, one always bigger than the other */
  function face(mood, mouthless) {
    if (mouthless) return face(mood).replace(MOUTH[mood], '');
    const eye = (x, r, px, py, pr) => dot(x, 0, r, C.white, 6) + dot(x + px, py, pr, INK) + dot(x + px - pr * 0.35, py - pr * 0.4, pr * 0.3, C.white);
    const cheeks = `<ellipse cx="-46" cy="22" rx="10" ry="7" fill="${C.coral}" opacity=".75"/><ellipse cx="44" cy="22" rx="10" ry="7" fill="${C.coral}" opacity=".75"/>`;
    if (mood === 'happy') return cheeks + eye(-22, 21, 3, -6, 12) + eye(23, 17, 1, -5, 10) + MOUTH.happy;
    if (mood === 'nervous') return cheeks + eye(-22, 22, 6, 2, 6) + eye(23, 19, -4, 3, 5) + MOUTH.nervous + `<path d="M58 -34 q12 15 0 21 q-12 -6 0 -21Z" fill="${C.sky}" stroke="${INK}" stroke-width="5"/>`;
    if (mood === 'out') return eye(-22, 20, 3, 9, 8) + eye(23, 17, -1, 7, 7) + `<path d="M-43 -1 A21 21 0 0 1 -1 -1Z M5 0 A18 18 0 0 1 41 0Z" fill="${C.lilac}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` + MOUTH.out;
    return cheeks + eye(-22, 21, 5, -4, 10) + eye(23, 17, 4, -3, 8.5) + MOUTH.idle;
  }
  /* Nobody stands to attention: bodies lean, squash and stretch, limbs are noodles, and left never mirrors right.
     Hands and knees are offsets from where the limb leaves the body: [bend x, bend y, hand x, hand y]. */
  const POSE = {
    idle: { body: 'rotate(-4 120 215)', arms: [[-34, 14, -8, 40], [30, 22, 34, -12]], legs: [[-10, 238, -16], [4, 238, 14]] },
    happy: { body: 'translate(0 -10) rotate(6 120 215) translate(120 215) scale(.96 1.06) translate(-120 -215)', arms: [[-40, 8, -24, -48], [36, 16, 30, -34]], legs: [[-20, 226, -30], [16, 240, 18]] },
    nervous: { body: 'translate(120 215) scale(1.06 .93) translate(-120 -215) rotate(2 120 215)', arms: [[-40, 26, -2, -14], [38, 30, 4, -20]], legs: [[12, 238, -4], [-12, 239, 6]] },
    out: { body: 'translate(120 215) skewX(5) scale(1.09 .87) translate(-120 -215) rotate(-5 120 215)', arms: [[-20, 10, -14, 46], [24, 6, 12, 50]], legs: [[-4, 240, -26], [6, 239, 28]] },
  };
  function draw(c, mood) {
    const P = POSE[mood], f = c.face, border = 20;
    const A = c.arms.map(([x, y], i) => { const [bx, by, hx, hy] = P.arms[i]; return { d: `M${x} ${y} Q${x + bx} ${y + by} ${x + hx} ${y + hy}`, hx: x + hx, hy: y + hy, t: i ? -1 : 1 }; });
    const L = c.legs.map(([x, y], i) => { const [k, fy, fx] = P.legs[i]; return { d: `M${x} ${y} Q${x + k} ${(y + fy) / 2 + 4} ${x + fx * 0.6} ${fy - 3}`, foot: `M${x + fx * 0.6 - (i ? 9 : 20)} ${fy + 5} q-1 -15 ${i ? 13 : 17} -14 q16 1 13 14 q-14 5 -30 0Z` }; });
    const hand = (a, w) => `<path transform="translate(${a.hx} ${a.hy}) scale(${a.t} 1)" d="M-13 2 Q-15 -13 0 -13 Q6 -22 13 -15 Q12 -9 13 -2 Q14 13 0 13 Q-12 13 -13 2Z" fill="${C.white}" stroke="${w ? C.white : INK}" stroke-width="${w || 6}" stroke-linejoin="round"/>`;
    const G = (x) => `<g transform="${P.body}">${x}</g>`;
    return [
      // the white edge of a cut-out sticker, so the ink line shows in a dark hall
      G(A.map((a) => line(a.d, 9 + border, C.white) + hand(a, border + 6)).join('') + c.parts.map((p) => line(p.d, 8 + border, C.white)).join('')),
      ...L.map((l) => line(l.d, 9 + border, C.white) + line(l.foot, border + 4, C.white)),
      ...L.map((l) => line(l.d, 9) + `<path d="${l.foot}" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`),
      G([...A.map((a) => line(a.d, 9)),
        ...c.parts.map((p, i) => `<path d="${p.d}" fill="${p.fill}"/><g clip-path="url(#k-${c.id}-${i})"><path d="${p.d}" fill="url(#dots)" transform="translate(${p.dots === false ? 999 : 0} 0)"/></g><path d="${p.d}" fill="none" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>` + (i === (c.detailAfter ?? c.parts.length - 1) ? c.detail || '' : '')),
        ...A.map((a) => hand(a)),
        `<g transform="translate(${f.x} ${f.y}) scale(${f.s || 1})">${face(mood, c.mouth === false)}</g>`, c.front || ''].join('')),
    ].join('');
  }

  /* add({ id, name: [en, th], parts: [{ d, fill, dots }], detail, detailAfter, face: { x, y, s }, arms: [[x,y],[x,y]], legs: [[x,y],[x,y]], front, mouth })
     parts are closed outlines, back to front. detail is drawn right after the part numbered detailAfter (default: the last).
     front is drawn over the face, for a trunk or a beak; mouth: false leaves the shared mouth out. */
  function add(c) { cast.push(c); }

  /* Print dots sit in the lower right of every shape. */
  function sheet() {
    const clips = cast.flatMap((c) => c.parts.map((p, i) => `<clipPath id="k-${c.id}-${i}"><path d="M240 30 L240 260 L30 260 Q168 214 176 30Z"/></clipPath>`)).join('');
    return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><pattern id="dots" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="5.5" cy="5.5" r="3.3" fill="${INK}" opacity=".34"/></pattern>${clips}</defs>${cast.map((c) => MOODS.map((m) => `<symbol id="c-${c.id}-${m}" viewBox="-28 -30 300 296">${draw(c, m)}</symbol>`).join('')).join('')}</svg>`;
  }
  const svg = (id, mood) => `<svg viewBox="0 0 300 296" aria-hidden="true"><use href="#c-${id}-${mood || 'idle'}"/></svg>`;
  root.Cast = { add, svg, sheet, list: cast, C, INK, MOODS };

  add({
    id: 'durian', name: ['Durian', 'ทุเรียน'],
    parts: [
      { d: 'M106 48 Q110 28 98 15 Q112 3 128 10 Q124 28 135 48Z', fill: C.brown },
      { d: 'M108 52 Q116 47 122 30 Q126 47 133 52 Q141 50 149 40 Q150 54 156 62 Q167 65 183 56 Q174 73 175 81 Q183 84 194 83 Q188 94 187 106 Q194 115 210 120 Q195 126 190 133 Q194 141 206 150 Q191 151 184 157 Q184 165 191 175 Q178 173 168 177 Q163 187 167 204 Q154 192 146 190 Q140 197 138 210 Q130 199 121 195 Q110 199 101 213 Q100 197 95 190 Q87 192 78 198 Q78 187 73 177 Q63 174 47 178 Q57 166 57 157 Q50 150 33 149 Q47 140 51 133 Q46 126 35 120 Q47 115 54 106 Q53 94 41 79 Q58 84 66 81 Q67 72 63 61 Q75 65 85 62 Q90 54 90 37 Q100 50 108 52Z', fill: '#b9cf4a' },
    ],
    detail: line('M80 82 l7 -17 l8 16 M112 70 l7 -16 l8 16 M146 80 l8 -16 l7 17 M62 146 l7 -16 l7 16 M70 176 l8 -17 l8 16 M108 188 l8 -17 l8 17 M146 178 l8 -17 l8 16 M166 146 l7 -16 l7 16', 6),
    face: { x: 121, y: 116, s: 1.05 }, arms: [[52, 142], [192, 140]], legs: [[100, 196], [144, 196]],
  });
  add({
    id: 'boba', name: ['Bubble tea', 'ชานมไข่มุก'],
    parts: [
      { d: 'M124 62 Q140 40 138 18 Q148 5 161 13 Q162 42 146 66Z', fill: C.mint, dots: false },
      { d: 'M58 76 Q56 30 114 31 Q180 28 183 72Z', fill: C.cream, dots: false },
      { d: 'M57 80 Q120 70 186 76 Q190 142 172 194 Q166 215 142 214 Q112 218 90 212 Q71 208 68 190 Q50 130 57 80Z', fill: '#e2a46b' },
      { d: 'M54 70 Q120 56 188 65 Q202 74 189 86 Q120 80 55 92 Q41 82 54 70Z', fill: C.coral, dots: false },
    ],
    detailAfter: 2,
    detail: dot(92, 198, 9, C.bark) + dot(113, 201, 9, C.bark) + dot(135, 199, 9, C.bark) + dot(153, 194, 8, C.bark) + dot(101, 181, 8, C.bark) + dot(125, 183, 9, C.bark) + dot(145, 179, 8, C.bark),
    face: { x: 120, y: 124, s: 1 }, arms: [[62, 146], [180, 143]], legs: [[100, 208], [142, 208]],
  });
})(globalThis);
