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
    [4200, 5000, 100, 5000, 5000, 5000], // an early one may have waited for a signal, but nobody can press later than now
  );
});

test('stop: the times come without their last digits, and the names from the last place up', () => {
  const s = party(40, ['stop'], [4], { phones: true });
  let seen = 0;
  play(s, seeded(3), () => {
    const v = E.view(s),
      d = E.desk(s);
    for (const x of [v, E.show(v)]) assert.ok(!('stops' in x));
    if (s.phase === 'run') assert.ok(v.ran <= 3000);
    if (s.phase !== 'times') {
      assert.ok(!v.board && !(d.g && 'stops' in d.g));
      if (s.g && s.g.pool) assert.equal(E.mine(s, 2).by ?? null, null);
      return;
    }
    seen = Math.max(seen, v.named);
    v.board.forEach((x, i) => {
      if (i >= 4 - v.named) return assert.equal(x.id, s.g.line[i]);
      assert.equal(x.id, null);
      assert.ok(x.n % 1000 === 0 && !('by' in x), 'nothing that tells the order of two close times');
    });
    // before the first name nobody knows, and from then on everyone does
    const stands = s.g.line.slice(0, s.g.last).map((id) => E.mine(s, id).stand);
    assert.deepEqual(
      stands,
      stands.map((_, i) => (!v.named ? 'close' : i < 4 ? 'in' : 'out')),
    );
  });
  assert.ok(seen >= 3); // the host moves on in the same moment as the last name
  assert.equal(s.phase, 'end');
});

test('stop: fewer who pressed than prizes, or nobody at all', () => {
  for (const many of [0, 1]) {
    const rng = seeded(8),
      s = running(rng);
    s.guests.forEach((p) => (p.phone = 'on'));
    if (many) E.act(s, { type: 'stop', id: 3 }, rng);
    E.tick(s, 20000, rng);
    next(s, rng);
    E.tick(s, 9000, rng);
    assert.equal(E.view(s).board.length, many);
    assert.equal(E.step(s), 'winners');
  }
});

test('stop: a phone that lost its signal is waited for, and its own time counts when it is back', () => {
  const rng = seeded(8),
    s = running(rng);
  s.guests.forEach((p) => (p.phone = 'on'));
  E.act(s, { type: 'phone', id: 5, on: 'off' }, rng);
  E.tick(s, 6000, rng);
  for (const p of s.guests) if (p.id !== 5) E.act(s, { type: 'stop', id: p.id }, rng);
  E.tick(s, 3000, rng);
  assert.equal(s.phase, 'run');
  assert.ok(E.act(s, { type: 'stop', id: 5, ms: 7500 }, rng));
  assert.equal(s.g.stops[5], 7500);
  E.tick(s, 100, rng);
  assert.equal(s.phase, 'locked');
});

test('stop: a press that arrives long after it was made counts with its own time', () => {
  const rng = seeded(9),
    s = running(rng),
    { target } = s.g;
  s.guests.forEach((p) => (p.phone = 'on'));
  E.tick(s, target - 10, rng);
  assert.ok(E.act(s, { type: 'stop', id: 3, ms: target - 5000 }, rng));
  assert.equal(s.g.stops[3], target - 5000, 'not the moment it came, which would win');
});
