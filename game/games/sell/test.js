const test = require('node:test'),
  assert = require('node:assert');
const { E, seeded, party, next, start, play } = require('../../tests/load.js');

test('sell: one sale each, the highest prices win, and the bell sells the rest', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const rng = seeded(seed),
      s = party(30, ['sell'], [5]);
    start(s, rng);
    E.tick(s, 5000, rng);
    assert.equal(s.phase, 'trade');
    for (let i = 0; i < 199; i++) {
      if (i % 9 === 0) {
        const id = 2 + i / 9,
          ok = E.act(s, { type: 'sell', id }, rng);
        if (ok) {
          const p = s.g.sold[id].p;
          assert.equal(E.act(s, { type: 'sell', id }, rng), false);
          assert.equal(s.g.sold[id].p, p);
        }
      }
      E.tick(s, 200, rng);
    }
    E.tick(s, 300, rng);
    assert.equal(s.phase, 'closed');
    assert.equal(Object.keys(s.g.sold).length, 30);
    next(s, rng);
    const won = s.g.winners.map((w) => s.g.sold[w.id].p),
      lost = s.g.alive.filter((id) => !s.g.winners.some((w) => w.id === id)).map((id) => s.g.sold[id].p);
    assert.ok(Math.min(...won) >= Math.max(...lost));
  }
});

test('sell: the chart never runs ahead of the clock', () => {
  const s = party(70, ['sell'], [7]);
  play(s, seeded(3), () => {
    if (s.phase === 'trade') assert.ok(E.view(s).chart.length <= (s.t - s.g.openAt) / 250 + 1);
  });
  assert.equal(s.phase, 'end');
});

test('sell: the market stays open to the bell when all have sold, so the chart never jumps to its end', () => {
  const rng = seeded(7),
    s = party(30, ['sell'], [5]);
  start(s, rng);
  E.tick(s, 5000, rng);
  for (const id of s.g.alive) E.act(s, { type: 'sell', id }, rng);
  let shown = 1;
  while (s.phase === 'trade') {
    shown = E.view(s).chart.length;
    E.tick(s, 250, rng);
  }
  assert.equal(s.t - s.g.openAt, 40000);
  assert.equal(E.view(s).chart.length - shown, 1);
});
