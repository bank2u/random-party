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
    assert.ok(was.cutDone && seconds >= 4 && seconds <= 19, `${people} guests: ${seconds} s`);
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

test('stop: after the last light the prizes open by themselves, each with how close it was', () => {
  const toWinners = (slow) => {
    const rng = seeded(8),
      s = running(rng);
    s.rounds[0].slow = slow;
    E.tick(s, 20000, rng);
    next(s, rng);
    for (let i = 0; i < 300 && s.phase === 'times'; i++) E.tick(s, 100, rng);
    assert.equal(s.phase, 'winners');
    return [s, rng];
  };
  /* plays the show until the round is settled, and writes down what was seen and how long each part took */
  const watch = (s, rng) => {
    const seen = [],
      order = [];
    for (let i = 0; i < 900 && s.phase === 'winners'; i++) {
      const v = E.view(s),
        { winners, at, turn } = v,
        ids = winners.map((w) => w.id),
        open = winners.filter((w) => w.prize),
        name = at + (turn ? turn.k : '');
      assert.deepEqual(
        ids,
        ids.slice().sort((a, b) => a - b),
        'the order says nothing',
      );
      for (const w of winners) assert.equal(w.mark, w.prize && !w.extra ? s.g.stops[w.id] - s.g.target : w.mark);
      for (const w of winners) assert.ok(w.prize || w.mark === undefined);
      if (at === 'ask') {
        assert.deepEqual(Object.keys(turn).sort(), ['k', 'prize'], 'the prize is told, and not whose it is');
        assert.ok(!open.some((w) => w.prize === turn.prize));
      }
      if (at === 'open') assert.equal(winners.find((w) => w.id === turn.id).prize, turn.prize);
      for (const w of winners) assert.deepEqual(E.mine(s, w.id).w, { prize: w.prize });
      if (!seen.length || seen[seen.length - 1][0] !== name) {
        seen.push([name, 0]);
        if (at === 'open') order.push(turn.id);
      }
      seen[seen.length - 1][1]++;
      const todo = E.step(s);
      assert.equal(E.moving(s), !todo);
      if (todo) next(s, rng);
      else E.tick(s, 100, rng);
    }
    assert.equal(s.phase, 'settled');
    return [seen, order];
  };
  const [s, rng] = toWinners(false);
  assert.deepEqual([E.view(s).at, E.step(s)], ['who', null]);
  E.tick(s, 3000, rng);
  assert.deepEqual([E.view(s).at, E.step(s)], ['host', 'present']);
  E.tick(s, 60000, rng);
  assert.equal(E.view(s).at, 'host', 'the presenter waits for the host');
  const [seen] = watch(s, rng);
  assert.deepEqual(
    seen.map((x) => x[0]),
    ['host', 'ask1', 'open1', 'ask2', 'open2'],
  );
  assert.ok(
    seen.slice(1).every((x) => x[1] >= 15),
    'each can be read',
  );
  assert.equal(s.guests.filter((p) => p.won).length, 2);
  // the big prizes: the host starts each one
  const [big, r2] = toWinners(true);
  E.tick(big, 3000, r2);
  assert.equal(E.step(big), 'present');
  next(big, r2);
  assert.equal(E.step(big), null);
  E.tick(big, 1000, r2);
  E.tick(big, 2000, r2);
  E.tick(big, 60000, r2);
  assert.deepEqual([E.view(big).at, big.g.shown, E.step(big)], ['open', 1, 'open']);
  next(big, r2);
  assert.equal(E.view(big).at, 'ask');
  E.tick(big, 3000, r2);
  assert.deepEqual([big.g.shown, E.step(big)], [2, 'settle']);
  // who is next is not the one who stands next
  const firsts = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const rng = seeded(seed),
      s = party(20, ['stop'], [5]);
    start(s, rng);
    for (let i = 0; i < 900 && s.phase !== 'winners'; i++) E.step(s) ? next(s, rng) : E.tick(s, 100, rng);
    const ids = E.view(s).winners.map((w) => w.id),
      [seen, order] = watch(s, rng);
    firsts.add(ids.indexOf(order[0]));
    assert.ok(seen.reduce((n, x) => n + x[1], 0) < 360, 'half a minute for five');
  }
  assert.ok(firsts.size > 2);
});

test('stop: a winner who is marked absent and not replaced keeps the name, and nobody left means no show', () => {
  const rng = seeded(5),
    s = party(20, ['stop'], [3]);
  start(s, rng);
  for (let i = 0; i < 900 && s.phase !== 'winners'; i++) E.step(s) ? next(s, rng) : E.tick(s, 100, rng);
  const { id } = E.view(s).winners[1];
  assert.ok(E.act(s, { type: 'here', id, on: false }, rng));
  assert.ok(E.view(s).names[id]);
  const none = party(3, ['stop', 'stop'], [3, 2]);
  for (let i = 0; i < 900 && !(none.r === 1 && none.phase === 'settled'); i++) {
    assert.ok(!(none.r === 1 && none.phase === 'winners'), 'there is nobody to show');
    E.step(none) ? next(none, rng) : E.tick(none, 100, rng);
  }
  assert.deepEqual([none.phase, none.g.winners.length], ['settled', 0]);
});

test('stop: an absent winner can be replaced at any moment of the show', () => {
  for (const at of ['who', 'host', 'ask', 'open']) {
    const rng = seeded(5),
      s = party(20, ['stop'], [3]);
    start(s, rng);
    for (let i = 0; i < 900 && E.view(s).at !== at; i++) E.step(s) ? next(s, rng) : E.tick(s, 100, rng);
    const v = E.view(s),
      gone = (v.turn && v.turn.id) || v.winners[0].id;
    assert.ok(E.act(s, { type: 'redraw', id: gone }, rng));
    const now = E.view(s);
    assert.ok(!now.winners.some((w) => w.id === gone));
    if (at === 'open') assert.ok(now.turn.id !== gone && now.winners.find((w) => w.id === now.turn.id).prize);
    for (let i = 0; i < 900 && s.phase !== 'settled'; i++) E.step(s) ? next(s, rng) : E.tick(s, 100, rng);
    assert.equal(s.guests.filter((p) => p.won).length, 3);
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
