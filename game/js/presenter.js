/* The presenter: one shark who speaks for the show on the big screen, and on the phones when there is no big screen.
   It comes between the moments of play and never while a guest has something to press. Read CAST.md before drawing. */
(function (root) {
  'use strict';
  const INK = '#1b1a1e',
    WHITE = '#ffffff',
    BLUE = '#5f9cf0',
    RED = '#d93a1e',
    YELLOW = '#ffd23f',
    CORAL = '#ff6b4a';
  const { line, fill, oval } = root.Cast.pen;

  const BODY =
    'M-63 -6 C-63 -46 -35 -75 0 -75 C35 -75 63 -46 63 -6 C63 28 61 54 51 80 C43 101 24 108 0 108 C-24 108 -43 101 -51 80 C-61 54 -63 28 -63 -6Z';
  const FRONT =
    'M-62 12 C-46 -2 -26 4 0 4 C26 4 46 -2 62 12 C59 46 54 70 47 84 C38 101 20 106 0 106 C-20 106 -38 101 -47 84 C-54 70 -59 46 -62 12Z'; // jaw and belly
  const BACK = 'M-30 -56 C-18 -84 0 -104 24 -111 Q35 -113 33 -102 C29 -86 33 -70 44 -50Z';
  const TAIL =
    'M28 92 C50 98 64 92 74 80 C80 62 90 42 107 32 Q119 27 117 41 C113 58 109 69 110 80 C116 89 123 96 126 106 Q127 117 115 114 C102 110 92 106 84 101 C70 112 50 114 28 108Z';
  const FEET = [
    'M-38 128 q-1 -15 14 -14 q15 0 14 14 q-14 5 -28 0Z',
    'M11 128 q-1 -15 14 -14 q15 0 14 14 q-14 5 -28 0Z',
  ];
  /* The fins are its hands. They start at the side, below the gills, broad there and round at the tip. Open paths: no line
     where they grow out of the body. fins: [free, the one around the microphone]; mic: [x, y, turn] */
  const UP = 'M-55 28 C-76 20 -93 0 -104 -24 Q-112 -38 -119 -24 C-126 10 -100 54 -49 66';
  const HOLD = 'M50 40 C62 47 72 44 79 33 Q88 21 97 32 C106 56 84 82 45 74';
  const POSES = {
    talk: { fins: [UP, HOLD], mic: [80, 12, 10], turn: 'rotate(-3)', look: [2, -2] },
    wait: {
      fins: ['M-54 34 C-72 44 -88 64 -95 86 Q-97 101 -83 97 C-66 92 -54 84 -47 72', HOLD],
      mic: [80, 12, 10],
      turn: 'rotate(2) scale(1.02 .98)',
      look: [0, -3],
    },
    cheer: {
      fins: [UP, 'M55 28 C76 20 93 0 104 -24 Q112 -38 119 -24 C126 10 100 54 49 66'],
      mic: [104, -46, 8],
      turn: 'translate(0 -6) rotate(3) scale(.98 1.03)',
      look: [0, -4],
    },
  };
  /* two round teeth, far apart: a shark, and a kind one */
  const teeth = (y) =>
    [-10, 10]
      .map((x) =>
        fill(`M${x - 5} ${y} L${x + 5} ${y} Q${x + 4} ${y + 8} ${x} ${y + 8} Q${x - 4} ${y + 8} ${x - 5} ${y}Z`, WHITE),
      )
      .join('');
  const MOUTH = {
    talk: () =>
      fill('M-21 21 Q0 27 21 21 Q19 46 0 46 Q-19 46 -21 21Z', INK, 5) +
      teeth(25) +
      fill('M-11 41 Q0 32 11 41 Q7 45 0 45 Q-7 45 -11 41Z', CORAL),
    wait: () => line('M-17 27 Q0 41 17 27', 5.5),
    cheer: () =>
      fill('M-26 18 Q0 25 26 18 Q23 49 0 49 Q-23 49 -26 18Z', INK, 5) +
      teeth(22.5) +
      fill('M-14 43 Q0 31 14 43 Q8 48 0 48 Q-8 48 -14 43Z', CORAL),
  };
  const TIE =
    fill('M0 65 Q-17 50 -24 56 Q-28 65 -23 76 Q-16 80 0 65Z', RED, 5.5) +
    fill('M0 65 Q17 50 24 56 Q28 65 23 76 Q16 80 0 65Z', RED, 5.5) +
    fill(oval(0, 65, 6, 7), RED, 5.5);
  const MIC = [oval(0, -4, 14, 15), 'M-5 8 L5 8 L4 46 Q0 50 -4 46Z'];

  /* eyes of one size that look straight at the guests */
  const eye = (x, [dx, dy]) =>
    `<circle cx="${x}" cy="-20" r="18" fill="#fff" stroke="${INK}" stroke-width="6"/><circle cx="${x + dx}" cy="${-20 + dy}" r="11" fill="${INK}"/><circle cx="${x + dx - 4}" cy="${-25 + dy}" r="4" fill="#fff"/><circle cx="${x + dx + 4}" cy="${-15 + dy}" r="1.8" fill="#fff"/>`;

  function draw(pose) {
    const { fins, mic, turn, look } = POSES[pose],
      at = (x) => `<g transform="translate(0 108) ${turn} translate(0 -108)">${x}</g>`,
      held = (x) => `<g transform="translate(${mic[0]} ${mic[1]}) rotate(${mic[2]})">${x}</g>`,
      plain = (list) => list.map((d) => `<path d="${d}"/>`).join('');
    return (
      // cut out of white paper, so that it stands out from the guests and can be seen on every ground
      `<g fill="#fff" stroke="#fff" stroke-width="24" stroke-linejoin="round">${plain(FEET)}${at(plain([BACK, TAIL, BODY, ...fins]) + held(plain(MIC)))}</g>` +
      FEET.map((d) => fill(d, INK, 4)).join('') +
      at(
        fill(TAIL, BLUE, 7.5) +
          fill(BACK, BLUE, 7.5) +
          fill(BODY, BLUE) +
          fill(FRONT, WHITE) +
          line(BODY, 7.5) +
          [-1, 1]
            .map((k) => line(`M${k * 52} 20 q${-k * 5} 6 ${-k * 1} 13 M${k * 43} 20 q${-k * 5} 6 ${-k * 1} 13`, 4))
            .join('') +
          `<g fill="${CORAL}" opacity=".55"><ellipse cx="-36" cy="10" rx="9" ry="6"/><ellipse cx="36" cy="10" rx="9" ry="6"/></g>` +
          eye(-26, look) +
          eye(26, look) +
          fill(oval(-6, 6, 2.6, 2), INK) +
          fill(oval(6, 6, 2.6, 2), INK) +
          MOUTH[pose]() +
          TIE +
          fill(fins[0], BLUE) +
          line(fins[0], 7.5) +
          held(fill(MIC[1], INK, 5) + fill(MIC[0], YELLOW, 6) + line('M-12 1 Q0 7 12 1', 4)) +
          fill(fins[1], BLUE) +
          line(fins[1], 7.5),
      )
    );
  }
  root.Presenter = {
    POSES: Object.keys(POSES),
    svg: (pose) => `<svg class="presenter" viewBox="-136 -140 276 288" aria-hidden="true">${draw(pose)}</svg>`,
  };
})(globalThis);
