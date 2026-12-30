const test = require('node:test'),
  assert = require('node:assert');
const { E, seeded, party, next, start, play } = require('../../tests/load.js');

test('minority: the smaller side stays in', () => {
  const rng = seeded(9),
    s = party(20, ['minority'], [3]);
  start(s, rng);
  s.g.alive.forEach((id, i) => E.act(s, { type: 'pick', id, choice: i < 6 ? 1 : 0 }, rng));
  next(s, rng);
  next(s, rng);
  assert.equal(E.view(s).stay, 1);
  assert.equal(s.g.alive.length, 6);
});

test('minority: if everyone picks the same side nobody is out', () => {
  const rng = seeded(9),
    s = party(20, ['minority'], [3]);
  start(s, rng);
  s.g.alive.forEach((id) => E.act(s, { type: 'pick', id, choice: 0 }, rng));
  next(s, rng);
  next(s, rng);
  assert.equal(s.g.alive.length, 20);
  assert.equal(E.step(s), 'pick');
});

test('minority: sides and picks stay secret until the reveal', () => {
  const s = party(70, ['minority'], [7]);
  play(s, seeded(3), () => {
    const v = E.view(s),
      o = E.show(v);
    if (!['pick', 'locked'].includes(s.phase)) return;
    for (const k of ['picks', 'stay']) assert.ok(v[k] === undefined && !(k in o), k);
  });
  assert.equal(s.phase, 'end');
});

test('minority: there are as many questions as the rules think', () => {
  assert.equal(globalThis.Text.questions.length, globalThis.Games.rules.minority.questions);
});
