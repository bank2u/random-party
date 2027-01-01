/* The gang: ten animals in many colours, so every guest is one of a kind. Each animal comes as a big head, for the crowd,
   and full length, for a phone or a winner. Animals bring ears, marks and a muzzle; outline, eyes and moods are shared.
   The middle of the head is 0 0, and the head is about 64 wide and 58 tall each way. Read CAST.md before drawing. */
(function (root) {
  'use strict';
  const INK = '#1b1a1e',
    WHITE = '#ffffff',
    CREAM = '#fff1cc',
    CORAL = '#ff6b4a',
    M = 'var(--m)',
    S = 'var(--s)'; // M is the main colour, S the second one
  const MOODS = ['idle', 'happy', 'nervous', 'out'];
  /* each main colour with two second colours */
  const PAINT = [
    ['#ffd23f', '#ff6b4a', '#4f8fe8'],
    ['#8fc8f4', '#fff1cc', '#ffd23f'],
    ['#ff9ec4', '#e23b3b', '#fff1cc'],
    ['#58cfae', '#ffd23f', '#fff1cc'],
    ['#ff6b4a', '#fff1cc', '#ffd23f'],
    ['#b79af0', '#ff9ec4', '#ffd23f'],
    ['#fff1cc', '#8fc8f4', '#ff9838'],
    ['#b9cf4a', '#3f9b5f', '#fff1cc'],
    ['#d99a63', '#8f5330', '#fff1cc'],
    ['#f4f0ff', '#a98be0', '#58cfae'],
  ];

  const line = (d, w, c) =>
    `<path d="${d}" fill="none" stroke="${c || INK}" stroke-width="${w || 5}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const fill = (d, f, w) =>
    `<path d="${d}" style="fill:${f}"${w ? ` stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"` : ''}/>`;
  const oval = (x, y, a, b = a) =>
    `M${x - a} ${y} C${x - a} ${y - b * 0.58} ${x - a * 0.55} ${y - b} ${x} ${y - b} S${x + a} ${y - b * 0.52} ${x + a} ${y} S${x + a * 0.52} ${y + b} ${x} ${y + b} S${x - a} ${y + b * 0.55} ${x - a} ${y}Z`;
  const flip = (d) => {
    let i = 0;
    return d.replace(/-?\d+(\.\d+)?/g, (n) => (i++ % 2 ? n : String(-n)));
  };
  const both = (d, f) => [
      [d, f],
      [flip(d), f],
    ],
    pair = (d, f) => fill(d, f) + fill(flip(d), f);

  const HEAD = 'M-64 4 C-66 -36 -40 -58 -2 -59 C40 -60 65 -34 65 6 C64 42 38 58 0 58 C-40 59 -62 42 -64 4Z';
  const BODY =
    'M-56 -14 C-58 -46 -34 -62 -2 -62 C34 -63 57 -44 56 -10 C55 20 66 48 60 78 C54 104 28 108 0 107 C-32 108 -58 102 -62 76 C-66 50 -54 20 -56 -14Z';
  const FEET = [
    'M-41 128 q-1 -15 14 -14 q15 0 14 14 q-14 5 -28 0Z',
    'M14 128 q-1 -15 14 -14 q15 0 14 14 q-14 5 -28 0Z',
  ];
  const MANE =
    Array.from({ length: 11 }, (_, i) => {
      const at = (k, r) =>
        `${Math.round(Math.sin((2 * Math.PI * k) / 11) * r)} ${Math.round(-Math.cos((2 * Math.PI * k) / 11) * r)}`;
      return (i ? '' : 'M' + at(-0.5, 72)) + ` Q${at(i, 104)} ${at(i + 0.5, 72)}`;
    }).join('') + 'Z';

  /* mouths, hung from y */
  const mouth = (mood, y, idle) =>
    ({
      idle: idle || line(`M-13 ${y} Q-6 ${y + 9} 0 ${y} Q7 ${y + 9} 13 ${y}`),
      happy:
        fill(`M-15 ${y - 1} Q0 ${y + 3} 15 ${y - 2} Q14 ${y + 19} 0 ${y + 19} Q-13 ${y + 19} -15 ${y - 1}Z`, INK) +
        fill(`M-8 ${y + 13} Q1 ${y + 6} 9 ${y + 12} Q6 ${y + 17} 0 ${y + 17} Q-5 ${y + 17} -8 ${y + 13}Z`, CORAL),
      nervous: line(`M-14 ${y + 5} q5 -8 9 0 t9 0 t9 0`),
      out: line(`M-11 ${y + 8} Q0 ${y - 3} 12 ${y + 7}`),
    })[mood];
  const nose = (w, y) =>
    fill(`M${-w} ${y} Q0 ${y - 5} ${w} ${y} Q${w - 3} ${y + 11} 0 ${y + 11} Q${3 - w} ${y + 11} ${-w} ${y}Z`, INK);

  /* back: closed outlines behind the head. inner: the inside of the ears. mark: flat marks on the head. face(mood): nose and mouth.
     over: ears that hang in front. tail: only seen full length. perk: ears rise when happy and sink when out. */
  const DOG = [
    'M-38 -50 Q-78 -58 -80 -8 Q-78 22 -60 16 Q-46 6 -38 -50Z',
    'M38 -50 Q72 -62 84 -16 Q84 18 62 10 Q48 2 38 -50Z',
  ];
  const list = [
    {
      id: 'cat',
      name: ['Cat', 'แมว'],
      perk: true,
      back: both('M-55 -14 Q-60 -52 -50 -78 Q-28 -70 -10 -50Z', M),
      inner: pair('M-47 -46 Q-49 -58 -45 -66 Q-34 -60 -28 -54Z', S),
      mark: line('M-9 -52 L-7 -38 M4 -54 L4 -37 M17 -51 L14 -38', 6),
      face: (m) => nose(7, 13) + line('M-42 18 L-62 14 M-42 27 L-61 30 M42 18 L62 13 M42 27 L61 31') + mouth(m, 27),
      tail: ['M40 90 Q90 90 78 46 Q76 32 66 40 Q64 48 66 56 Q68 74 36 72Z', M],
    },
    {
      id: 'dog',
      name: ['Dog', 'หมา'],
      back: [],
      mark: fill('M4 -30 Q24 -44 42 -24 Q50 2 28 8 Q4 6 4 -30Z', S),
      face: (m) =>
        fill(oval(0, m === 'happy' ? 27 : 24, 25, m === 'happy' ? 21 : 18), WHITE) + nose(11, 11) + mouth(m, 27),
      over: DOG,
      tail: ['M42 94 Q86 84 82 54 Q74 46 68 56 Q66 74 38 76Z', M],
    },
    {
      id: 'cow',
      name: ['Cow', 'วัว'],
      back: [
        ...both('M-34 -44 Q-62 -52 -56 -84 Q-46 -84 -42 -72 Q-34 -62 -16 -56Z', CREAM),
        ...both('M-48 -30 Q-78 -46 -90 -26 Q-82 -6 -54 -10Z', S),
      ],
      mark: fill('M-60 -14 Q-52 -56 -10 -58 Q-2 -34 -16 -8 Q-38 8 -60 -14Z', S),
      face: (m) =>
        fill(oval(0, 31, 39, 22), '#ffb9d2', 6) +
        fill(oval(-15, 24, 5, 6), INK) +
        fill(oval(14, 24, 5, 6), INK) +
        `<g transform="translate(0 ${m === 'happy' ? 6 : 8}) scale(1 .8)">${mouth(m, 39, line('M-13 40 Q0 48 14 39'))}</g>`,
      tail: ['M40 90 Q80 96 76 56 Q88 46 76 36 Q62 42 66 56 Q64 78 38 76Z', M],
    },
    {
      id: 'bear',
      name: ['Bear', 'หมี'],
      perk: true,
      back: both(oval(-43, -45, 21), M),
      inner: fill(oval(-45, -47, 9), S) + fill(oval(45, -47, 9), S),
      mark: '',
      face: (m) =>
        fill(oval(0, m === 'happy' ? 27 : 24, 25, m === 'happy' ? 21 : 19), S) +
        fill(oval(0, 14, 10, 7), INK) +
        mouth(m, 27, line('M0 20 L0 26 M-10 29 Q0 38 11 28')),
      tail: [oval(60, 84, 13), S],
    },
    {
      id: 'bird',
      name: ['Bird', 'นก'],
      perk: true,
      back: [
        ['M-6 -50 Q-34 -66 -28 -84 Q-14 -82 -8 -72 Q-6 -92 8 -92 Q14 -82 10 -70 Q22 -80 30 -70 Q28 -54 8 -50Z', S],
        ...both('M-48 -6 Q-84 -4 -88 24 Q-78 30 -72 26 Q-72 38 -60 38 Q-48 34 -44 22Z', S),
      ],
      mark: '',
      face: (m) =>
        m === 'happy'
          ? fill('M-15 20 Q0 26 15 19 Q12 45 0 46 Q-12 45 -15 20Z', INK, 6) +
            fill('M-7 38 Q0 32 8 37 Q5 43 0 43 Q-5 43 -7 38Z', CORAL) +
            fill('M-20 18 Q-10 2 0 3 Q12 2 20 17 Q0 28 -20 18Z', '#ff9838', 6)
          : fill('M-19 14 Q0 2 19 13 Q12 34 0 38 Q-12 34 -19 14Z', '#ff9838', 6) +
            line(
              m === 'out'
                ? 'M-13 24 Q0 13 13 23'
                : m === 'nervous'
                  ? 'M-14 19 q5 -6 9 0 t9 0 t9 0'
                  : 'M-17 16 Q0 23 17 15',
            ),
    },
    {
      id: 'elephant',
      name: ['Elephant', 'ช้าง'],
      perk: true,
      back: both('M-36 -44 Q-92 -74 -100 -14 Q-98 36 -62 36 Q-44 28 -40 10Z', M),
      inner: pair('M-62 -36 Q-86 -38 -86 -10 Q-84 20 -66 20Z', S),
      mark: '',
      face: (m) =>
        fill('M-26 18 Q-32 30 -26 38 L-14 32Z', WHITE, 5) +
        fill('M26 18 Q32 30 26 38 L14 32Z', WHITE, 5) +
        (m === 'happy'
          ? fill('M-15 6 Q0 -2 15 6 Q13 27 24 30 Q35 29 35 16 Q43 8 52 17 Q56 50 26 53 Q-10 54 -15 6Z', M, 6) +
            line('M-10 21 L4 19 M-3 37 L9 31')
          : m === 'out'
            ? fill('M-15 6 Q0 -2 15 6 Q12 34 15 60 Q2 70 -12 61 Q-13 34 -15 6Z', M, 6) +
              line('M-9 22 L5 20 M-8 36 L6 34')
            : fill('M-15 6 Q0 -2 15 6 Q16 34 20 46 Q30 52 34 42 Q46 42 46 52 Q40 70 20 68 Q-6 64 -15 6Z', M, 6) +
              line('M-9 22 L5 20 M-6 36 L7 33')),
    },
    {
      id: 'pig',
      name: ['Pig', 'หมู'],
      perk: true,
      back: both('M-56 -20 Q-74 -58 -58 -72 Q-34 -70 -18 -50Z', M),
      inner: pair('M-50 -40 Q-60 -54 -54 -62 Q-42 -60 -34 -52Z', S),
      mark: '',
      face: (m) =>
        `<g transform="translate(0 ${m === 'happy' ? 16 : 20}) scale(${m === 'happy' ? 1.12 : 1})">${fill(oval(0, 0, 22, 15), S, 6) + fill(oval(-8, 0, 4, 6), INK) + fill(oval(8, 0, 4, 6), INK)}</g>`,
      tail: ['M56 80 Q86 90 86 70 Q84 56 72 62 Q68 72 58 64Z', M],
    },
    {
      id: 'lion',
      name: ['Lion', 'สิงโต'],
      back: [[MANE, S], ...both(oval(-40, -46, 15), M)],
      mark: '',
      face: (m) => fill(oval(-11, 26, 14, 11), WHITE) + fill(oval(11, 26, 14, 11), WHITE) + nose(10, 12) + mouth(m, 28),
      tail: ['M50 94 Q86 92 80 58 Q92 52 88 38 Q72 34 68 48 Q72 74 48 76Z', S],
    },
    {
      id: 'rabbit',
      name: ['Rabbit', 'กระต่าย'],
      perk: true,
      back: [
        ['M-40 -40 Q-60 -104 -34 -114 Q-10 -110 -10 -50Z', M],
        ['M10 -50 Q12 -92 34 -96 Q48 -118 68 -92 Q66 -72 50 -76 Q46 -56 40 -40Z', M],
      ],
      inner:
        fill('M-32 -58 Q-42 -96 -32 -101 Q-20 -96 -21 -60Z', S) + fill('M22 -60 Q24 -80 35 -84 Q38 -72 32 -56Z', S),
      mark: '',
      face: (m) => {
        const teeth = (y) =>
          fill(`M-9 ${y} L9 ${y} L8 ${y + 14} L-8 ${y + 14}Z`, WHITE, 5) + line(`M0 ${y + 1} L0 ${y + 13}`, 4);
        return (
          nose(7, 13) +
          (m === 'happy'
            ? fill('M-18 26 Q0 31 18 25 Q17 50 0 51 Q-16 50 -18 26Z', INK) + teeth(28)
            : m === 'idle'
              ? teeth(30) + mouth(m, 27)
              : teeth(33) + mouth(m, 28))
        );
      },
      tail: [oval(62, 84, 15), S],
    },
    {
      id: 'deer',
      name: ['Deer', 'กวาง'],
      back: [
        ...both(
          'M12 -46 Q22 -70 17 -98 Q23 -110 32 -99 L33 -84 Q45 -89 47 -105 Q56 -114 63 -103 Q62 -74 36 -66 L34 -44Z',
          CREAM,
        ),
        ...both('M-46 -28 Q-72 -58 -98 -44 Q-92 -14 -54 -8Z', M),
      ],
      inner: pair('M-58 -26 Q-74 -42 -86 -38 Q-78 -22 -58 -18Z', S),
      mark: fill(oval(0, -44, 6, 7), S) + fill(oval(-15, -49, 5), S) + fill(oval(15, -49, 5), S),
      face: (m) =>
        fill(oval(0, m === 'happy' ? 29 : 27, 24, m === 'happy' ? 22 : 20), WHITE) +
        fill(oval(0, 15, 12, 8), INK) +
        fill(oval(-4, 12, 3, 2), WHITE) +
        mouth(m, 29, line('M0 22 L0 29 M-10 31 Q0 40 11 30')),
      tail: [oval(62, 80, 13, 11), S],
    },
  ];

  /* googly eyes, one always bigger than the other. A guest who is out has heavy lids. */
  function eyes(mood) {
    const [kl, kr, px, py] = {
      idle: [9.5, 7.7, 4, -3],
      happy: [11.5, 9.5, 2, -4],
      nervous: [5.5, 4.5, 0, 2],
      out: [8, 7, 1, 6],
    }[mood];
    const eye = (x, r, k, way) =>
      `<circle cx="${x}" cy="-14" r="${r}" fill="#fff" stroke="${INK}" stroke-width="6"/><circle cx="${x + px + way}" cy="${-14 + py}" r="${k}" fill="${INK}"/><circle cx="${x + px + way - k * 0.4}" cy="${-14 + py - k * 0.4}" r="${k * 0.3}" fill="#fff"/>`;
    const near = mood === 'nervous' ? 4 : 0,
      lid = (x, r) => fill(`M${x - r} -14 A${r} ${r} 0 0 1 ${x + r} -14Z`, M, 6);
    const cheeks =
      mood === 'out'
        ? ''
        : `<g fill="${CORAL}" opacity=".7"><ellipse cx="-43" cy="14" rx="9" ry="6.5"/><ellipse cx="42" cy="14" rx="9" ry="6.5"/></g>`;
    return (
      cheeks +
      eye(-21, 19, kl, near) +
      eye(22, 15.5, kr, -near) +
      (mood === 'out' ? lid(-21, 19) + lid(22, 15.5) : '') +
      (mood === 'nervous'
        ? `<path d="M53 -52 q12 15 0 21 q-12 -6 0 -21Z" fill="#8fc8f4" stroke="${INK}" stroke-width="5"/>`
        : '')
    );
  }

  const POSE = {
    idle: 'rotate(-3)',
    happy: 'translate(0 -5) rotate(5) scale(.97 1.04)',
    nervous: 'rotate(2) scale(1.05 .94)',
    out: 'rotate(-6) scale(1.08 .86)',
  };
  function draw(c, mood, full) {
    const lion = c.id === 'lion',
      perk = c.perk && { happy: 'translate(0 -4) scale(1 1.07)', out: 'translate(0 -5) scale(1.06 .8)' }[mood],
      shape = full ? BODY : HEAD,
      low = full ? 107 : 58;
    const behind = full && lion ? [] : c.back,
      tail = full && c.tail ? [c.tail] : [],
      ears = (x) => (perk ? `<g transform="${perk}">${x}</g>` : x);
    // full length, the lion's head and mane sit in front of the body
    const small = 'translate(0 -3) scale(.88)',
      mane =
        full && lion
          ? `<g transform="${small}">${c.back.map(([d, f]) => fill(d, f, 8.5)).join('') + fill(HEAD, M, 8.5)}</g>`
          : '';
    const over = (c.over || []).map((d) => [d]);
    return (
      (full ? FEET.map((d) => fill(d, INK, 4)).join('') : '') +
      `<g transform="translate(0 ${low}) ${POSE[mood]} translate(0 ${-low})">${tail
        .concat([])
        .map(([d, f]) => fill(d, f, 7.5))
        .join('')}${ears(behind.map(([d, f]) => fill(d, f, 7.5)).join('') + (c.inner || ''))}` +
      `${fill(shape, M)}${full || c.mark ? `<g clip-path="url(#k-${full ? 'body' : 'head'})">${full ? fill(lion ? oval(1, 86, 32, 17) : oval(1, 72, 34, 26), S) : ''}${c.mark}</g>` : ''}${line(shape, 7.5)}${mane}${eyes(mood)}${c.face(mood)}${over.map(([d]) => fill(d, S, 7)).join('')}</g>`
    );
  }

  /* Every drawing once, on a sheet in the page; the colours come from the place that uses it. All 80 are 2000 elements, and a
     slow phone feels that, so a drawing joins the sheet when it is first used. */
  let sheet = null;
  const drawn = new Set();
  function attach(node) {
    node.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><clipPath id="k-head"><path d="${HEAD}"/></clipPath><clipPath id="k-body"><path d="${BODY}"/></clipPath></defs></svg>`;
    sheet = node.firstChild;
    drawn.clear();
  }
  function use(animal, mood, full) {
    const id = `${full ? 'b' : 'h'}-${animal}-${mood}`;
    if (sheet && !drawn.has(id)) {
      drawn.add(id);
      const c = list.find((x) => x.id === animal);
      sheet.insertAdjacentHTML(
        'beforeend',
        full
          ? `<symbol overflow="visible" id="${id}" viewBox="-126 -136 252 280">${draw(c, mood, true)}</symbol>`
          : `<symbol overflow="visible" id="${id}" viewBox="-120 -136 240 214"><g${animal === 'lion' ? ' transform="translate(0 -13) scale(.9)"' : ''}>${draw(c, mood, false)}</g></symbol>`,
      );
    }
    return `<use href="#${id}"/>`;
  }

  /* Who is who: dealt like cards from a pack that is always shuffled the same way, so a guest looks the same on every screen.
     Ten guests in a row are ten animals. The first 100 guests of one animal all differ in main colour; 200 guests differ in something. */
  let seed = 2027;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const mix = (a) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const paint = list.map(() => {
    const p = mix(PAINT).map(([m, a, b]) => (next() < 0.5 ? [m, a, b] : [m, b, a]));
    return [...p.map(([m, a]) => [m, a]), ...p.map(([m, , b]) => [m, b])];
  });
  const pack = Array.from({ length: 20 }, (_, r) =>
    mix(list.map((_, i) => i)).map((i) => ({ id: list[i].id, m: paint[i][r][0], s: paint[i][r][1] })),
  ).flat();
  const of = (guest) => pack[(guest - 1) % pack.length];
  const svg = (guest, mood, full) => {
    const c = of(guest);
    return `<svg viewBox="0 0 ${full ? '252 280' : '240 214'}" style="--m:${c.m};--s:${c.s}" aria-hidden="true">${use(c.id, mood || 'idle', full)}</svg>`;
  };
  const beast = (id, m, s, mood) =>
    `<svg viewBox="0 0 240 214" style="--m:${m};--s:${s}" aria-hidden="true">${use(id, mood)}</svg>`;
  root.Cast = { pen: { line, fill, oval, flip }, beast, attach, svg, of, list, pack, PAINT, MOODS };
})(globalThis);
