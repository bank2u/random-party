const test = require('node:test'), assert = require('node:assert');
require('../js/engine.js');
const E = globalThis.Engine;
const seeded = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const setup = (people, games, sizes) => E.create({
  guests: Array.from({ length: people }, (_, i) => ({ name: 'P' + i, phone: i % 11 === 0 ? 'none' : 'on' })),
  rounds: games.map((game, r) => ({ game, slow: r >= 3, prizes: Array.from({ length: sizes[r] }, (_, i) => `r${r}p${i}`) })),
});
const PLAN = ['minority', 'minority', 'balloon', 'balloon', 'doors'], SIZE = [7, 7, 7, 5, 4];

function play(s, rng, each) {
  for (let i = 0; i < 20000 && s.phase !== 'end'; i++) {
    const g = s.g;
    if (s.phase === 'pick') for (const id of g.alive) if (rng() < 0.05) E.act(s, { type: 'pick', id, choice: Math.floor(rng() * E.choices(s)) }, rng, 10);
    if (s.phase === 'ready') for (const id of g.alive) if (rng() < 0.1) E.act(s, { type: 'hold', id }, rng, 10);
    if (s.phase === 'blow') for (const id of g.alive) if (rng() < 0.01) E.act(s, { type: 'release', id }, rng, 10);
    if (s.phase === 'offer') for (const w of g.winners) if (rng() < 0.05) E.act(s, { type: 'answer', id: w.id, risk: rng() < 0.4 }, rng, 10);
    E.tick(s, 200, rng);
    if (!['pick', 'ready', 'offer'].includes(s.phase)) E.act(s, { type: 'next' }, rng, 10);
    if (each) each(s);
  }
  assert.equal(s.phase, 'end');
}

test('every prize goes out once and nobody wins twice', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const s = setup(70, PLAN, SIZE);
    play(s, seeded(seed));
    const won = s.guests.filter((p) => p.won).map((p) => p.won.r + '/' + p.won.prize);
    assert.equal(won.length, 30); assert.equal(new Set(won).size, 30);
  }
});

test('odd sizes still finish: 100, 30, 12 and 3 guests', () => {
  for (const n of [100, 30, 12, 3]) for (let seed = 1; seed <= 60; seed++) {
    const s = setup(n, PLAN, SIZE);
    play(s, seeded(seed * n));
    assert.equal(s.guests.filter((p) => p.won).length, Math.min(n, 30));
  }
});

test('the public view never carries a saved result', () => {
  const s = setup(70, PLAN, SIZE);
  play(s, seeded(5), () => {
    const v = E.view(s), text = JSON.stringify(v);
    for (const k of ['"line"', '"popAt"', '"order"', '"autoAt"', '"cutAt"', '"res"']) assert.ok(!text.includes(k), k);
    if (s.phase === 'locked' && v.game === 'minority') { assert.equal(v.picks, undefined); assert.equal(v.stay, undefined); }
    if (['pick', 'locked', 'closing', 'cut', 'blow', 'popped', 'reveal'].includes(s.phase)) assert.equal(v.winners, undefined);
    if (s.phase === 'winners') for (const [i, w] of v.winners.entries()) assert.equal(w.prize === null, i >= s.g.shown);
  });
});

test('the smaller side stays in', () => {
  const rng = seeded(9), s = setup(20, ['minority'], [3]);
  E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10);
  s.g.alive.forEach((id, i) => E.act(s, { type: 'pick', id, choice: i < 6 ? 1 : 0 }, rng, 10));
  E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10);
  assert.equal(E.view(s).stay, 1); assert.equal(s.g.alive.length, 6);
});

test('if everyone picks the same side nobody is out', () => {
  const rng = seeded(9), s = setup(20, ['minority'], [3]);
  E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10);
  s.g.alive.forEach((id) => E.act(s, { type: 'pick', id, choice: 0 }, rng, 10));
  E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10);
  assert.equal(s.g.alive.length, 20); assert.equal(E.step(s), 'pick');
});

test('each door is the last one equally often, whatever its crowd', () => {
  const rng = seeded(3), last = [0, 0, 0, 0], N = 8000;
  for (let k = 0; k < N; k++) {
    const s = setup(40, ['doors'], [4]);
    E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10);
    s.g.alive.forEach((id, i) => E.act(s, { type: 'pick', id, choice: i < 25 ? 0 : i < 35 ? 1 : i < 38 ? 2 : 3 }, rng, 10));
    E.act(s, { type: 'next' }, rng, 10);
    last[s.g.order[3]]++;
  }
  for (const c of last) assert.ok(Math.abs(c / N - 0.25) < 0.02, String(last));
});

test('a small last door: all of it wins and the rest come from the door before', () => {
  for (let seed = 1; seed < 80; seed++) {
    const rng = seeded(seed), s = setup(20, ['doors'], [4]);
    E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10);
    s.g.alive.forEach((id, i) => E.act(s, { type: 'pick', id, choice: i < 2 ? 0 : 1 + (i % 3) }, rng, 10));
    E.act(s, { type: 'next' }, rng, 10);
    if (s.g.order[3] !== 0) continue;
    while (s.phase !== 'winners') E.act(s, { type: 'next' }, rng, 10);
    const doors = s.g.winners.map((w) => s.g.picks[w.id]);
    assert.equal(doors.filter((d) => d === 0).length, 2);
    assert.equal(doors.filter((d) => d === s.g.order[2]).length, 2);
    assert.equal(s.g.winners.filter((w) => w.extra).length, 2);
    return;
  }
  assert.fail('door 0 never came last');
});

test('the balloon: the last to let go before the pop win, holders do not', () => {
  const rng = seeded(4), s = setup(30, ['balloon'], [5]);
  s.guests.forEach((p) => { p.phone = 'on'; });
  E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10);
  s.g.alive.forEach((id) => E.act(s, { type: 'hold', id }, rng, 10));
  E.act(s, { type: 'next' }, rng, 10);
  for (let id = 1; id <= 12; id++) { E.tick(s, 100, rng); E.act(s, { type: 'release', id }, rng, 10); }
  assert.equal(E.act(s, { type: 'hold', id: 3 }, rng, 10), false);
  while (s.phase === 'blow') E.tick(s, 100, rng);
  E.act(s, { type: 'next' }, rng, 10);
  assert.deepEqual(s.g.winners.map((w) => w.id).sort((a, b) => a - b), [8, 9, 10, 11, 12]);
});

test('keep or risk: a risker goes back in and someone else gets the prize', () => {
  const rng = seeded(8), s = setup(40, ['doors', 'doors'], [4, 4]);
  while (s.phase !== 'offer') { E.act(s, { type: 'next' }, rng, 10); E.tick(s, 700, rng); }
  const id = s.g.winners[0].id;
  E.act(s, { type: 'answer', id, risk: true }, rng, 10);
  E.act(s, { type: 'next' }, rng, 10);
  assert.equal(E.guest(s, id).won, null);
  assert.equal(s.guests.filter((p) => p.won).length, 4);
  E.act(s, { type: 'next' }, rng, 10);
  assert.ok(s.g.pool.includes(id));
});

test('redraw replaces an absent winner, and pause stops the clock', () => {
  const rng = seeded(8), s = setup(40, ['doors'], [4]);
  E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10);
  E.act(s, { type: 'pause' }, rng, 10); E.tick(s, 60000, rng);
  assert.equal(s.phase, 'pick'); assert.equal(E.act(s, { type: 'pick', id: 2, choice: 1 }, rng, 10), false);
  E.act(s, { type: 'pause' }, rng, 10);
  while (s.phase !== 'settled') { E.act(s, { type: 'next' }, rng, 10); E.tick(s, 700, rng); }
  const id = s.g.winners[0].id;
  assert.ok(E.act(s, { type: 'redraw', id }, rng, 10));
  assert.equal(E.guest(s, id).won, null); assert.equal(E.guest(s, id).here, false);
  assert.equal(s.guests.filter((p) => p.won).length, 4);
});

test('every guest looks different', () => {
  require('../js/cast.js');
  const { pack } = globalThis.Cast, seen = (n, key) => new Set(pack.slice(0, n).map(key)).size;
  assert.equal(seen(200, (c) => [c.id, c.m, c.s].join()), 200);
  assert.equal(seen(100, (c) => [c.id, c.m].join()), 100, 'one animal never repeats a main colour among 100 guests');
  for (let i = 0; i < 200; i += 10) assert.equal(new Set(pack.slice(i, i + 10).map((c) => c.id)).size, 10);
});

test('the balloon waits for nobody: a phone that is not holding gives up the round', () => {
  const rng = seeded(6), s = setup(40, ['balloon'], [5]);
  s.guests.forEach((p) => { p.phone = p.id === 40 ? 'none' : 'on'; });
  E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10);
  for (let id = 1; id <= 30; id++) E.act(s, { type: 'hold', id }, rng, 10);
  assert.equal(E.act(s, { type: 'next' }, rng, 10), false, 'the host cannot cut the count short');
  for (let t = 0; t < E.TIME.ready; t += 100) E.tick(s, 100, rng);
  assert.equal(s.phase, 'blow');
  assert.deepEqual(E.view(s).skipped, [31, 32, 33, 34, 35, 36, 37, 38, 39]);
  assert.ok(s.g.alive.includes(40), 'no phone: the board plays');
  assert.equal(E.act(s, { type: 'hold', id: 35 }, rng, 10), false);
  while (s.phase === 'blow') E.tick(s, 100, rng);
  E.act(s, { type: 'next' }, rng, 10);
  assert.ok(s.g.winners.every((w) => w.id <= 30 || w.id === 40));
});

test('the balloon counts again when not one hand is on it', () => {
  const rng = seeded(7), s = setup(20, ['balloon'], [5]);
  s.guests.forEach((p) => { p.phone = 'on'; });
  E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10);
  for (let t = 0; t < E.TIME.ready + 1000; t += 100) E.tick(s, 100, rng);
  assert.equal(s.phase, 'ready');
});
