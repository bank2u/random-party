/* The presenter: one goat who speaks for the show on the big screen, and on the phones when there is no big screen.
   It comes between the moments of play and never while a guest has something to press. Read CAST.md before drawing. */
(function (root) {
  'use strict';
  const INK = '#1b1a1e',
    WHITE = '#fffaf0',
    CREAM = '#fff1cc',
    HORN = '#e0a063',
    PINK = '#ffb3c7',
    RED = '#d93a1e',
    YELLOW = '#ffd23f',
    CORAL = '#ff6b4a';
  const { line, fill, oval, flip } = root.Cast.pen;
  const both = (d) => [d, flip(d)];
  const all = (list, draw) => list.map(draw).join('');

  const BODY =
    'M-58 -12 C-60 -46 -34 -63 0 -63 C34 -63 60 -46 58 -12 C57 20 66 48 60 78 C54 103 28 108 0 108 C-28 108 -54 103 -60 78 C-66 48 -57 20 -58 -12Z';
  const FEET = both('M-41 128 q-1 -15 14 -14 q15 0 14 14 q-14 5 -28 0Z');
  const HORNS = both('M-13 -54 C-16 -74 -29 -87 -49 -88 Q-61 -87 -56 -77 C-46 -73 -41 -62 -40 -46Z'); // short: the owner asked
  const RINGS = both('M-23 -70 Q-31 -68 -35 -61 M-35 -81 Q-42 -77 -45 -71');
  const EARS = both('M-48 -42 C-68 -56 -92 -52 -102 -36 Q-106 -24 -92 -21 C-76 -17 -64 -18 -52 -23Z');
  const INSIDE = both('M-60 -37 C-73 -45 -85 -43 -91 -34 C-81 -28 -70 -26 -60 -29Z');
  const TUFT = 'M-20 -59 Q-16 -40 -6 -46 Q0 -32 7 -46 Q17 -40 20 -59 Q0 -66 -20 -59Z';
  const BEARD = 'M-17 40 Q-16 58 -5 68 Q0 73 4 66 Q17 56 17 40Z';
  const MIC = [oval(0, -4, 14, 15), 'M-5 8 L5 8 L4 46 Q0 50 -4 46Z'];
  /* An arm is its middle line and, at the end of it, the hoof. mic: [x, y, turn]. web: paper that closes a small gap */
  const HOLD = {
    hold: ['M46 64 Q80 69 87 49', 'M86 52 L88 46'],
    mic: [89, 15, 10],
    web: 'M44 -10 L86 12 L86 50 L44 66Z',
  };
  const POSES = {
    talk: { ...HOLD, free: ['M-46 53 Q-80 56 -89 33', 'M-88 36 L-90 30'], turn: 'rotate(-2)', look: [2, -1] },
    wait: {
      ...HOLD,
      free: ['M-46 52 Q-72 57 -79 78', 'M-78 75 L-80 81'],
      turn: 'rotate(2) scale(1.02 .98)',
      look: [0, -2],
    },
    cheer: {
      free: ['M-46 50 Q-82 48 -93 21', 'M-92 24 L-94 18'],
      hold: ['M46 50 Q82 50 95 27', 'M93 30 L96 25'],
      mic: [111, -2, 30],
      web: 'M44 -10 L88 0 L90 30 L44 60Z M-44 -10 L-88 0 L-90 30 L-44 60Z',
      turn: 'translate(0 -5) rotate(2) scale(.98 1.03)',
      look: [0, -3],
    },
  };
  /* open, w to each side and h deep */
  const open = (w, h) =>
    fill(`M${-w} 22 Q0 27 ${w} 22 Q${w - 1} ${24 + h} 0 ${24 + h} Q${1 - w} ${24 + h} ${-w} 22Z`, INK, 4) +
    fill(`M${-w * 0.6} ${21 + h} Q0 ${13 + h} ${w * 0.6} ${21 + h} Q0 ${25 + h} ${-w * 0.6} ${21 + h}Z`, CORAL);
  const MOUTH = {
    talk: () => open(14, 15),
    wait: () => line('M-12 24 Q0 35 12 24', 5),
    cheer: () => open(18, 19),
  };
  const TIE = [...both('M0 84 Q-17 70 -24 75 Q-28 84 -23 94 Q-16 98 0 84Z'), oval(0, 84, 6, 7)];

  /* eyes of one size that look at the guests */
  const eye = (x, [dx, dy]) =>
    `<circle cx="${x}" cy="-18" r="17" fill="#fff" stroke="${INK}" stroke-width="6"/><circle cx="${x + dx}" cy="${-18 + dy}" r="10.5" fill="${INK}"/><circle cx="${x + dx - 4}" cy="${-23 + dy}" r="4" fill="#fff"/><circle cx="${x + dx + 4}" cy="${-13 + dy}" r="1.8" fill="#fff"/>`;

  function draw(pose) {
    const { free, hold, mic, web, turn, look } = POSES[pose],
      at = (x) => `<g transform="translate(0 108) ${turn} translate(0 -108)">${x}</g>`,
      held = (x) => `<g transform="translate(${mic[0]} ${mic[1]}) rotate(${mic[2]})">${x}</g>`,
      plain = (list) => all(list, (d) => `<path d="${d}"/>`),
      arm = ([d, hoof]) => line(d, 30) + line(d, 15.5, WHITE) + line(hoof, 17);
    return (
      // cut out of white paper, so that it stands out from the guests and can be seen on every ground
      `<g fill="#fff" stroke="#fff" stroke-width="24" stroke-linejoin="round" stroke-linecap="round">${plain(FEET)}${at(
        plain([...HORNS, ...EARS, BODY, web]) +
          held(plain(MIC)) +
          `<g fill="none" stroke-width="52">${plain([free[0], hold[0]])}</g>`,
      )}</g>` +
      all(FEET, (d) => fill(d, INK, 4)) +
      at(
        all(HORNS, (d) => fill(d, HORN, 7.5)) +
          all(RINGS, (d) => line(d, 4)) +
          all(EARS, (d) => fill(d, WHITE, 7.5)) +
          all(INSIDE, (d) => fill(d, PINK)) +
          held(fill(MIC[1], '#a9a5b3', 5) + fill(MIC[0], YELLOW, 6) + line('M-12 1 Q0 7 12 1', 4)) +
          arm(free) +
          arm(hold) +
          fill(BODY, WHITE, 7.5) +
          fill(TUFT, HORN) +
          fill(BEARD, HORN, 5) +
          fill(oval(0, 21, 34, 23), CREAM) +
          `<g fill="${CORAL}" opacity=".5"><ellipse cx="-45" cy="6" rx="8" ry="6"/><ellipse cx="45" cy="6" rx="8" ry="6"/></g>` +
          eye(-24, look) +
          eye(24, look) +
          fill('M-9 7 Q0 2 9 7 Q8 15 0 17 Q-8 15 -9 7Z', INK) +
          MOUTH[pose]() +
          all(TIE, (d) => fill(d, RED, 5.5)),
      )
    );
  }
  root.Presenter = {
    POSES: Object.keys(POSES),
    svg: (pose) => `<svg class="presenter" viewBox="-136 -140 276 288" aria-hidden="true">${draw(pose)}</svg>`,
  };
})(globalThis);
