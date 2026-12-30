const test = require('node:test'),
  assert = require('node:assert');
const { E, seeded, party, next, start, play } = require('../../tests/load.js');
/* a party of 12 with 2 prizes, at the moment the clock starts */
const running = (rng) => {
  const s = party(12, ['stop'], [2]);
  start(s, rng);
  E.tick(s, 3000, rng);
  assert.equal(s.phase, 'run');
  return s;
};

test('stop: the target is between 8 and 13 seconds, to the millisecond', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const { target } = running(seeded(seed)).g;
    assert.ok(Number.isInteger(target) && target >= 8000 && target <= 13000);
    seen.add(target);
  }
  assert.ok(seen.size > 250);
});

test('stop: the closest win, early or late, and only the first press counts', () => {
  const rng = seeded(8),
    s = running(rng),
    { target } = s.g;
  s.guests.forEach((p) => (p.phone = 'on'));
  E.tick(s, target, rng);
  const press = (id, off) => E.act(s, { type: 'stop', id, ms: target + off }, rng);
  for (let id = 1; id <= 12; id++) assert.ok(press(id, id === 5 ? -82 : id === 9 ? 40 : 200 + id));
  assert.equal(press(3, 0), false, 'one press only');
  E.tick(s, 100, rng);
  assert.equal(s.phase, 'locked', 'nobody left to wait for');
  assert.deepEqual(s.g.line.slice(0, 2), [9, 5]);
});

test('stop: whoever never presses gives up, and the board presses for a guest without a phone', () => {
  const rng = seeded(8),
    s = running(rng);
  E.act(s, { type: 'stop', id: 3 }, rng);
  E.tick(s, 20000, rng);
  assert.equal(s.phase, 'locked');
  const none = s.guests.filter((p) => p.phone !== 'on').map((p) => p.id);
  assert.deepEqual(s.g.line.slice(0, s.g.last).sort(), [3, ...none].sort());
  assert.equal(E.mine(s, 4).stopped, false);
});

test('stop: a phone is believed only when its time fits the clock', () => {
  const rng = seeded(8),
    s = running(rng);
  E.tick(s, 5000, rng);
  const said = { 2: 4200, 3: 9000, 4: 100, 5: NaN, 6: '5000', 7: undefined };
  for (const id in said) E.act(s, { type: 'stop', id: +id, ms: said[id] }, rng);
  assert.deepEqual(
    [2, 3, 4, 5, 6, 7].map((id) => s.g.stops[id]),
    [4200, 5000, 5000, 5000, 5000, 5000],
  );
});

test('stop: no time is told before the misses, and then only of those who are out', () => {
  const s = party(40, ['stop'], [4], { phones: true });
  let least = Infinity;
  play(s, seeded(3), () => {
    const v = E.view(s),
      d = E.desk(s);
    for (const x of [v, E.show(v), d.g || {}]) assert.ok(!('stops' in x));
    if (s.phase === 'run') assert.ok(v.ran <= 3000);
    if (s.phase !== 'misses') assert.ok(!v.missed && !v.latest && !v.board);
    else if (v.latest && v.latest.by != null) {
      assert.ok(Math.abs(v.latest.by) <= least, 'the furthest first');
      least = Math.abs(v.latest.by);
    }
    if (!v.over) assert.equal(v.board, undefined);
  });
  assert.equal(s.phase, 'end');
});
