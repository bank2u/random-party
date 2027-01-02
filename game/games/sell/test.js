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
        assert.ok(
          v.board.every((x) => x.id === null && x.n % v.unit === 0),
          'no name and no last digits',
        );
        assert.deepEqual(
          v.sold,
          v.sold.slice().sort((a, b) => a - b),
          'the order tells nothing',
        );
        for (const id of v.sold) {
          const m = E.mine(s, id, v);
          assert.equal(m.told, false);
          assert.ok(!('rank' in m) && !('top' in m), 'only what the shown digits tell');
        }
      }
      if (s.phase !== 'closed') return;
      const up = v.board.map((x) => x.id != null);
      assert.deepEqual(up, up.slice().sort(), 'from the last place up');
      if (names[names.length - 1] !== v.named) names.push(v.named);
      assert.equal(E.step(s), null, 'nothing to press');
      for (const id of s.g.line)
        assert.equal(
          E.mine(s, id, v).told,
          v.board.some((x) => x.id === id),
        );
    },
    () => s.phase === 'winners',
  );
  assert.deepEqual(names, [0, 1, 2, 3, 4], 'and the whole list can be read');
});

test('sell: nobody is told more than the shown digits tell, and the first name settles it', () => {
  const { stand } = globalThis.Games.rules.sell,
    g = {
      start: 20,
      sold: { 1: { p: 27.9, at: 1 }, 2: { p: 26.8, at: 2 }, 3: { p: 26.1, at: 3 }, 4: { p: 25.9, at: 4 } },
    },
    all = (n, known) => [1, 2, 3, 4].map((id) => stand(g, id, n, known));
  assert.deepEqual(all(2, 0), ['in', 'close', 'close', 'out']);
  assert.deepEqual(all(2, 1), ['in', 'in', 'out', 'out']);
  assert.deepEqual(all(4, 0), ['in', 'in', 'in', 'in'], 'a place for everyone who sold');
  assert.equal(stand(g, 9, 2, 0), null);
  g.start = 100; // here the last whole digit hides too
  assert.deepEqual(all(2, 0), ['close', 'close', 'close', 'close']);
});

test('sell: neither the top price nor its moment can be guessed', () => {
  const tops = [],
    moments = [],
    starts = new Set();
  for (let seed = 1; seed <= 600; seed++) {
    const rng = seeded(seed),
      s = party(12, ['sell'], [2]);
    start(s, rng);
    assert.deepEqual(E.view(s).chart, [s.g.start]);
    E.tick(s, 5000, rng);
    const { path } = s.g,
      top = Math.max(...path);
    assert.equal(path.length, 161);
    assert.ok(path.every((n) => n > 0));
    starts.add(path[0]);
    tops.push(top / path[0]);
    moments.push(path.indexOf(top) / 160);
  }
  assert.deepEqual(
    [...starts].sort((a, b) => a - b),
    [10, 20, 30, 50, 100],
  );
  for (let guess = 1; guess < 4.5; guess += 0.05)
    assert.ok(tops.filter((x) => x >= guess && x < guess * 1.15).length < 0.2 * tops.length, 'too many near x' + guess);
  for (let k = 0; k < 4; k++) {
    const share = moments.filter((x) => x >= k / 4 && x < (k + 1) / 4 + (k === 3)).length / moments.length;
    assert.ok(share > 0.12 && share < 0.4, `${share} of the tops in quarter ${k + 1}`);
  }
});

test('sell: the bell sells for whoever holds on, and not for a phone that is lost by then', () => {
  const rng = seeded(3),
    s = party(12, ['sell'], [5]);
  s.guests.forEach((p) => (p.phone = 'on'));
  start(s, rng);
  E.tick(s, 5000, rng);
  E.act(s, { type: 'sell', id: 4 }, rng);
  for (const id of [2, 3, 4]) E.act(s, { type: 'phone', id, on: 'off' }, rng);
  E.act(s, { type: 'phone', id: 3, on: 'on' }, rng); // back before the bell
  E.tick(s, 40000, rng);
  assert.deepEqual(s.g.skip, { 2: 'lost' });
  assert.deepEqual([!!s.g.sold[3], !!s.g.sold[4], !!s.g.sold[2]], [true, true, false]);
  assert.equal(s.g.line[11], 2);
});

test('sell: fewer who sold than prizes', () => {
  const rng = seeded(3),
    s = party(12, ['sell'], [5]);
  s.guests.forEach((p) => (p.phone = 'off'));
  start(s, rng);
  E.tick(s, 5000, rng);
  for (const id of [2, 3]) E.act(s, { type: 'sell', id }, rng);
  E.tick(s, 40000, rng);
  assert.equal(E.view(s).board.length, 2);
  assert.equal(E.step(s), null);
  E.tick(s, 3000, rng);
  assert.equal(E.view(s).named, 1, 'number 1 takes longer');
  E.tick(s, 1800, rng);
  assert.ok(E.view(s).board.every((x) => x.id));
  assert.equal(E.mine(s, 2).told, true);
  E.tick(s, 1900, rng);
  assert.equal(s.phase, 'closed', 'time to read');
  E.tick(s, 200, rng);
  assert.equal(s.phase, 'winners');
});
