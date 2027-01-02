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

test('stop: everyone is in at first, the lines cut by the miss alone, and nothing tells who wins before the end', () => {
  for (const [people, prizes] of [
    [70, 5],
    [40, 4],
    [100, 7],
    [12, 2],
    [9, 7],
  ]) {
    const s = party(people, ['stop'], [prizes], { phones: true });
    let was = null,
      seconds = 0;
    play(s, seeded(people), () => {
      const v = E.view(s),
        d = E.desk(s),
        g = s.g;
      for (const x of [v, E.show(v)]) assert.ok(!('stops' in x));
      if (s.phase === 'run') assert.ok(v.ran <= 3000);
      if (s.phase !== 'times') {
        assert.ok(!v.final && !(d.g && 'stops' in d.g));
        if (g && g.pool && s.phase !== 'end') assert.equal(E.mine(s, 2).by ?? null, null);
        return;
      }
      seconds += 0.25;
      const off = (id) => Math.abs(g.stops[id] - g.target),
        rising = (ids) => ids.every((id, i) => !i || ids[i - 1] < id),
        pressed = g.line.slice(0, g.last);
      assert.ok(rising(v.final) && rising(v.out) && rising(v.alive), 'the order says nothing');
      if (!was) assert.deepEqual([v.alive.length, v.final.length], [g.last, g.pool.length]);
      else
        assert.ok(
          v.alive.every((id) => was.alive.includes(id)),
          'nobody comes back',
        );
      if (v.limit && v.out.length) {
        assert.ok(v.alive.every((id) => off(id) <= v.limit));
        assert.ok(v.out.every((id) => off(id) > v.limit));
      }
      assert.deepEqual(
        v.alive,
        pressed.slice(0, v.alive.length).sort((a, b) => a - b),
      );
      if (v.cutDone) assert.equal(v.alive.length, Math.min(prizes, g.last));
      else if (v.out.length && was && was.few && v.few) assert.ok(was.alive.length - v.alive.length <= 1);
      was = v;
    });
    assert.ok(was.cutDone && seconds >= 4 && seconds <= 24, `${people} guests: ${seconds} s`);
    assert.equal(s.phase, 'end');
  }
});

test('stop: equal misses go or stay together at a line', () => {
  const rng = seeded(8),
    s = party(70, ['stop'], [5]);
  start(s, rng);
  E.tick(s, 3000, rng);
  s.guests.forEach((p) => (p.phone = 'on'));
  E.tick(s, s.g.target + 2000, rng);
  s.guests.forEach((p) => E.act(s, { type: 'stop', id: p.id, ms: s.g.target + (p.id <= 20 ? 100 : 900) }, rng));
  E.tick(s, 100, rng);
  next(s, rng);
  E.tick(s, 5000, rng);
  const v = E.view(s);
  assert.deepEqual([v.limit, v.alive.length], [500, 20]);
  // 20 are equally close to 5 prizes: that takes no longer than any other end
  let ms = 5000;
  for (; s.phase === 'times' && ms < 60000; ms += 100) E.tick(s, 100, rng);
  assert.ok(ms < 24000, `${ms} ms`);
  assert.equal(s.g.winners.length, 5);
});

test('stop: fewer who pressed than prizes, or nobody at all', () => {
  for (const many of [0, 1]) {
    const rng = seeded(8),
      s = running(rng);
    s.guests.forEach((p) => (p.phone = 'on'));
    if (many) E.act(s, { type: 'stop', id: 3 }, rng);
    E.tick(s, 20000, rng);
    next(s, rng);
    E.tick(s, 3000, rng);
    assert.deepEqual([E.view(s).alive.length, E.view(s).cutDone], [many, true]);
    E.tick(s, 2000, rng);
    assert.equal(s.phase, 'winners');
    assert.equal(s.g.winners.filter((w) => w.extra).length, 2 - many);
  }
});

test('stop: the clock stops when everyone has pressed, and waits a moment only for a few lost phones', () => {
  const at = (lost, press) => {
    const rng = seeded(8),
      s = running(rng),
      { target } = s.g;
    s.guests.forEach((p) => (p.phone = 'on'));
    for (let id = 1; id <= lost; id++) E.act(s, { type: 'phone', id, on: 'off' }, rng);
    E.tick(s, 6000, rng);
    for (let id = lost + 1; id <= press; id++) E.act(s, { type: 'stop', id }, rng);
    while (s.phase === 'run') E.tick(s, 100, rng);
    return Math.round((s.t - s.g.runAt - target) / 100) * 100;
  };
  assert.ok(at(0, 12) < 0, 'all have pressed: at once');
  assert.equal(at(1, 12), 4000, 'one lost phone may still come back');
  assert.equal(at(0, 11), 5000, 'someone is still counting');
  assert.equal(at(1, 11), 5000);
  assert.equal(at(8, 12), 5000, 'the wifi of the room is away');
});

test('stop: the press of a lost phone counts with its own time when it is back', () => {
  const rng = seeded(8),
    s = running(rng);
  s.guests.forEach((p) => (p.phone = 'on'));
  E.act(s, { type: 'phone', id: 5, on: 'off' }, rng);
  E.tick(s, 6000, rng);
  for (const p of s.guests) if (p.id !== 5) E.act(s, { type: 'stop', id: p.id }, rng);
  E.tick(s, s.g.target + 3500 - 6000, rng);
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

test('stop: when nobody pressed, the scene before the result does not promise winners', () => {
  for (const some of [false, true]) {
    const rng = seeded(4),
      s = running(rng);
    s.guests.forEach((p) => (p.phone = 'on'));
    if (some) assert.ok(E.act(s, { type: 'stop', id: 3 }, rng));
    for (let i = 0; i < 400 && s.phase === 'run'; i++) E.tick(s, 100, rng);
    assert.equal(s.phase, 'locked');
    assert.equal(E.view(s).nobody, !some);
  }
});

test('stop: at least three lights go out one by one at the end, and the last one takes its time', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rng = seeded(seed),
      prizes = 1 + (seed % 7),
      s = party(20 + seed, ['stop'], [prizes], { phones: true });
    let stood = 0,
      tense = 0;
    play(s, rng, () => {
      if (s.phase !== 'times') return;
      const v = E.view(s);
      if (v.few) stood = v.final.length;
      if (v.tense) {
        tense += 0.25;
        assert.ok(v.alive.length > v.n && !v.cutDone);
        assert.equal(E.show(v).tense, true);
      }
    });
    assert.ok(stood >= prizes + 3, `${stood} for ${prizes}`);
    assert.ok(tense >= 3 && tense <= 3.5, `${tense} s`);
  }
});
