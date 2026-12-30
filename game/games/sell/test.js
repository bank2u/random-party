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

test('sell: the best prices show while trading, whose they are only after the bell, the last place first', () => {
  const rng = seeded(4),
    s = party(40, ['sell'], [4]);
  s.phones = true;
  const names = [];
  play(
    s,
    rng,
    () => {
      const v = E.view(s);
      if (s.phase === 'trade') {
        assert.ok(v.board.every((x) => x.id === null));
        assert.deepEqual(
          v.sold,
          v.sold.slice().sort((a, b) => a - b),
          'the order tells nothing',
        );
        for (const id of v.sold) {
          const m = E.mine(s, id, v);
          assert.equal(m.top, m.rank <= 4);
          assert.equal(m.told, false);
        }
      }
      if (s.phase !== 'closed') return;
      const up = v.board.map((x) => x.id != null);
      assert.deepEqual(up, up.slice().sort(), 'from the last place up');
      if (names[names.length - 1] !== v.named) names.push(v.named);
      assert.equal(E.step(s), v.named === 4 ? 'winners' : null);
      for (const id of s.g.line)
        assert.equal(
          E.mine(s, id, v).told,
          v.board.some((x) => x.id === id),
        );
    },
    () => s.phase === 'winners',
  );
  assert.deepEqual(names, [0, 1, 2, 3], 'and the host goes on as soon as the last name is up');
});
