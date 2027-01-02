const test = require('node:test'),
  assert = require('node:assert');
const { E, seeded, party, start, play, next } = require('../../tests/load.js');

test('minority: the smaller side stays in', () => {
  const rng = seeded(9),
    s = party(20, ['minority'], [3]);
  start(s, rng);
  s.g.alive.forEach((id, i) => E.act(s, { type: 'pick', id, choice: i < 6 ? 1 : 0 }, rng));
  assert.equal(E.step(s), null, 'only the clock ends it');
  E.tick(s, 20000, rng);
  assert.equal(E.view(s).stay, 1);
  assert.equal(s.g.alive.length, 6);
});

test('minority: if everyone picks the same side nobody is out', () => {
  const rng = seeded(9),
    s = party(20, ['minority'], [3]);
  start(s, rng);
  s.g.alive.forEach((id) => E.act(s, { type: 'pick', id, choice: 0 }, rng));
  E.tick(s, 20000, rng);
  assert.equal(s.phase, 'reveal');
  assert.equal(s.g.alive.length, 20);
  assert.equal(E.step(s), 'pick');
});

test('minority: sides and picks stay secret until the reveal', () => {
  const s = party(70, ['minority'], [7]);
  play(s, seeded(3), () => {
    const v = E.view(s),
      o = E.show(v);
    if (s.phase !== 'pick') return;
    for (const k of ['picks', 'stay']) assert.ok(v[k] === undefined && !(k in o), k);
  });
  assert.equal(s.phase, 'end');
});

test('minority: there are as many questions as the rules think', () => {
  assert.equal(globalThis.Text.questions.length, globalThis.Games.rules.minority.questions);
});

/* 20 guests with phones and 3 prizes, and what each one picks. No pick for null */
const asked = (choice, rng = seeded(9)) => {
  const s = party(20, ['minority'], [3]);
  s.guests.forEach((p) => (p.phone = 'on'));
  start(s, rng);
  s.g.alive.forEach((id, i) => choice(i) != null && E.act(s, { type: 'pick', id, choice: choice(i) }, rng));
  E.tick(s, 20000, rng);
  return s;
};

test('minority: whoever has not picked when the time is up is out, and the last in line', () => {
  const s = asked((i) => (i < 5 ? null : i < 10 ? 1 : 0)),
    v = E.view(s);
  assert.equal(v.stay, 1);
  assert.equal(v.quit.length, 5);
  assert.deepEqual(s.g.alive.length, 5);
  assert.deepEqual(s.g.line.slice(-5).sort(), v.quit.slice().sort());
  assert.ok(E.mine(s, v.quit[0]).quit);
});

test('minority: the board picks for a guest without a phone', () => {
  const rng = seeded(9),
    s = party(20, ['minority'], [3]);
  start(s, rng);
  E.act(s, { type: 'pick', id: 2, choice: 0 }, rng);
  E.tick(s, 20000, rng);
  assert.deepEqual(
    Object.keys(s.g.auto).map(Number),
    s.guests.filter((p) => p.phone !== 'on').map((p) => p.id),
  );
});

test('minority: nobody picks, or no more than there are prizes', () => {
  const none = asked(() => null);
  assert.equal(none.g.alive.length, 20, 'nobody is out');
  assert.equal(E.step(none), 'pick');
  const few = asked((i) => (i < 2 ? 0 : null));
  assert.equal(E.step(few), null);
  E.tick(few, 6500, seeded(1));
  assert.equal(few.phase, 'winners');
  assert.deepEqual(few.g.line.slice(0, 2).sort(), few.g.alive.slice().sort());
});

test('minority: fewer on the smaller side than prizes: all of them win, and the rest goes to the other side', () => {
  const s = asked((i) => (i < 2 ? 0 : 1)),
    v = E.view(s),
    small = s.g.pool.slice(0, 2);
  assert.equal(v.stay, 0);
  assert.equal(v.spare, 1, 'one prize is left for the other side, and everyone is told');
  assert.equal(E.show(v).spare, 1);
  for (const x of [v, E.show(v), ...s.g.pool.map((id) => E.mine(s, id, v))])
    assert.ok(!('line' in x), 'but not who gets it');
  assert.equal(E.step(s), null, 'no lights out');
  E.tick(s, 6500, seeded(2));
  assert.equal(s.phase, 'winners');
  const won = E.view(s).winners;
  assert.equal(won.length, 3);
  assert.deepEqual(won.filter((w) => !w.extra).map((w) => w.id).sort(), small.sort()); // prettier-ignore
  assert.equal(won.filter((w) => w.extra).length, 1);
});

test('minority: exactly as many as prizes, or more: nothing is left over', () => {
  for (const n of [3, 4]) assert.ok(!E.view(asked((i) => (i < n ? 0 : 1))).spare, n + ' people');
});

test('minority: when the wifi of the whole room is away, nobody wins by having no phone', () => {
  const rng = seeded(9),
    s = party(20, ['minority'], [3]); // guests 1 and 12 have no phone
  start(s, rng);
  E.tick(s, 20000, rng);
  assert.ok(E.view(s).none);
  assert.deepEqual([s.g.alive.length, s.g.quit, s.g.skip, s.g.picks], [20, [], {}, {}]);
  assert.equal(E.step(s), 'pick');
  // but phones that are known to be lost are not waited for without end
  for (const p of s.guests) if (p.phone === 'on') p.phone = 'off';
  next(s, rng);
  E.tick(s, 20000, rng);
  assert.ok(!E.view(s).none);
  assert.deepEqual(s.g.pool.filter((id) => !s.g.skip[id]), [1, 12]); // prettier-ignore
});

test('minority: when all agree and there are prizes left, no side is told that it gets them', () => {
  const rng = seeded(4),
    s = party(12, ['minority'], [5]);
  s.guests.forEach((p) => (p.phone = 'on'));
  start(s, rng);
  for (const id of [2, 3, 4]) E.act(s, { type: 'pick', id, choice: 0 }, rng);
  E.tick(s, 20000, rng);
  const v = E.view(s);
  assert.deepEqual([v.stay, v.spare], [null, 2]);
  const html = globalThis.Games.views.minority.screen.build(v, { head: () => '', esc: (x) => x, fit: () => 1 });
  assert.ok(!html.includes(globalThis.Text.t('minority_screen_spareHere', 2)));
});

test('minority: the last light takes its time, also when it is the only one', () => {
  const ends = new Set();
  for (let seed = 1; seed <= 80; seed++) {
    const rng = seeded(seed),
      s = party(30, ['minority'], [5], { phones: true });
    let tense = 0,
      total = 0;
    play(s, rng, () => {
      if (s.phase !== 'cut') return;
      const v = E.view(s);
      total = v.final.length - v.n;
      if (!v.tense) return;
      tense += 0.25;
      assert.equal(v.alive.length, v.n + 1);
    });
    if (!total) continue;
    ends.add(total);
    assert.ok(tense >= 3 && tense <= 3.5, `${total} lights: ${tense} s`);
  }
  assert.ok(ends.has(1) && ends.size > 2, [...ends].join());
});
