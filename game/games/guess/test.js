const test = require('node:test'),
  assert = require('node:assert');
const { E, seeded, party, next, start, play } = require('../../tests/load.js');

test('guess: the closest wins, the earlier one on a tie, and the question locks once shown', () => {
  const rng = seeded(8),
    s = party(12, ['guess'], [2]);
  assert.ok(E.act(s, { type: 'quiz', ask: 'Q', unit: 'u', answer: '300' }, rng));
  assert.equal(E.act(s, { type: 'quiz', ask: 'Q', unit: 'u', answer: '' }, rng), false);
  start(s, rng);
  assert.equal(E.act(s, { type: 'quiz', ask: 'Q', unit: 'u', answer: 9 }, rng), false);
  for (const n of ['', 'abc', -4, 1e12]) assert.equal(E.act(s, { type: 'guess', id: 3, n }, rng), false);
  for (let id = 1; id <= 12; id++) {
    E.tick(s, 100, rng);
    E.act(s, { type: 'guess', id, n: id === 5 ? 290 : id === 6 ? 310 : id === 7 ? 302 : 900 }, rng);
  }
  next(s, rng);
  next(s, rng);
  E.tick(s, 9000, rng);
  assert.equal(E.view(s).count, 300);
  // the guesses at once, whose they are from the last place up
  assert.deepEqual(E.view(s).board, [
    { id: null, n: 302 },
    { id: null, n: 290 },
  ]);
  assert.equal(E.mine(s, 7).top, true);
  assert.equal(E.step(s), null);
  E.tick(s, 1500, rng);
  assert.deepEqual(
    E.view(s).board.map((x) => x.id),
    [null, 5],
  );
  E.tick(s, 1000, rng);
  assert.equal(E.view(s).named, 1, 'number 1 takes longer');
  E.tick(s, 2000, rng);
  assert.equal(E.view(s).named, 2);
  assert.equal(s.phase, 'answer', 'time to read');
  E.tick(s, 2500, rng);
  assert.equal(s.phase, 'winners');
  assert.deepEqual(s.g.winners.map((w) => w.id).sort(), [5, 7]);
});

test('guess: nobody sees the answer or who is close before the count', () => {
  const s = party(70, ['guess'], [4]);
  play(s, seeded(3), () => {
    const v = E.view(s);
    if (!['answer', 'winners', 'settled', 'end'].includes(s.phase))
      for (const x of [v, E.show(v), E.mine(s, 1, v)]) assert.ok(!JSON.stringify(x).includes('987654'));
    if (['guess', 'locked'].includes(v.phase)) assert.ok(v.count === undefined && v.board === undefined);
  });
  assert.equal(s.phase, 'end');
});

test('guess: whoever sends nothing gives up, also when that leaves fewer than there are prizes', () => {
  for (const many of [0, 1, 6]) {
    const rng = seeded(8),
      s = party(12, ['guess'], [3], { phones: true });
    s.guests.forEach((p) => (p.phone = 'on'));
    start(s, rng);
    for (let id = 1; id <= many; id++) E.act(s, { type: 'guess', id, n: id }, rng);
    E.tick(s, 30000, rng);
    assert.equal(Object.keys(s.g.skip).length, 12 - many);
    next(s, rng);
    E.tick(s, 9000, rng);
    assert.equal(E.view(s).board.length, Math.min(3, many));
    E.tick(s, 9000, rng);
    assert.equal(s.phase, 'winners');
    assert.equal(s.g.winners.length, 3);
    assert.equal(s.g.winners.filter((w) => w.extra).length, Math.max(0, 3 - many));
  }
});
