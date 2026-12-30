const test = require('node:test'),
  assert = require('node:assert');
require('../js/engine.js');
const E = globalThis.Engine;
const seeded = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const setup = (people, games, sizes) =>
  E.create({
    quiz: { ask: 'How many?', unit: 'years', answer: 512 },
    guests: Array.from({ length: people }, (_, i) => ({ name: 'P' + i, phone: i % 11 === 0 ? 'none' : 'on' })),
    rounds: games.map((game, r) => ({
      game,
      slow: r >= 3,
      prizes: Array.from({ length: sizes[r] }, (_, i) => `r${r}p${i}`),
    })),
  });
const PLAN = ['minority', 'sell', 'minority', 'sell', 'guess'],
  SIZE = [7, 7, 7, 5, 4];

function play(s, rng, each) {
  for (let i = 0; i < 20000 && s.phase !== 'end'; i++) {
    const g = s.g;
    if (s.phase === 'pick')
      for (const id of g.alive) if (rng() < 0.05) E.act(s, { type: 'pick', id, choice: rng() < 0.5 ? 0 : 1 }, rng, 10);
    if (s.phase === 'trade') for (const id of g.alive) if (rng() < 0.01) E.act(s, { type: 'sell', id }, rng, 10);
    if (s.phase === 'guess')
      for (const id of g.alive) if (rng() < 0.02) E.act(s, { type: 'guess', id, n: Math.floor(rng() * 900) }, rng, 10);
    if (s.phase === 'offer')
      for (const w of g.winners) if (rng() < 0.05) E.act(s, { type: 'answer', id: w.id, risk: rng() < 0.4 }, rng, 10);
    E.tick(s, 200, rng);
    if (!['pick', 'offer', 'guess'].includes(s.phase)) E.act(s, { type: 'next' }, rng, 10);
    if (each) each(s);
  }
  assert.equal(s.phase, 'end');
}

test('every prize goes out once and nobody wins twice', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const s = setup(70, PLAN, SIZE);
    play(s, seeded(seed));
    const won = s.guests.filter((p) => p.won).map((p) => p.won.r + '/' + p.won.prize);
    assert.equal(won.length, 30);
    assert.equal(new Set(won).size, 30);
  }
});

test('odd sizes still finish: 100, 30, 12 and 3 guests', () => {
  for (const n of [100, 30, 12, 3])
    for (let seed = 1; seed <= 60; seed++) {
      const s = setup(n, PLAN, SIZE);
      play(s, seeded(seed * n));
      assert.equal(s.guests.filter((p) => p.won).length, Math.min(n, 30));
    }
});

test('the public view shows only what has already happened', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = setup(70, PLAN, SIZE);
    play(s, seeded(seed), () => {
      const v = E.view(s),
        text = JSON.stringify(v),
        g = s.g;
      for (const k of ['"line"', '"path"', '"autoAt"', '"goal"', '"res"', '"quiz"', '"answer"'])
        if (s.phase !== 'answer') assert.ok(!text.includes(k), k);
      if (v.game === 'minority' && ['pick', 'locked'].includes(v.phase)) {
        assert.equal(v.picks, undefined);
        assert.equal(v.stay, undefined);
      }
      if (v.phase === 'trade') assert.ok(v.chart.length <= (s.t - g.openAt) / 250 + 1);
      if (v.game === 'guess' && ['guess', 'locked'].includes(v.phase)) {
        assert.equal(v.count, undefined);
        assert.equal(v.board, undefined);
      }
      if (['pick', 'locked', 'cut', 'reveal', 'trade', 'closed', 'roll', 'answer'].includes(s.phase))
        assert.equal(v.winners, undefined);
      if (s.phase === 'winners')
        for (const [i, w] of v.winners.entries()) assert.equal(w.prize === null, i >= s.g.shown);
    });
  }
});

test('the smaller side stays in', () => {
  const rng = seeded(9),
    s = setup(20, ['minority'], [3]);
  E.act(s, { type: 'next' }, rng, 10);
  E.act(s, { type: 'next' }, rng, 10);
  s.g.alive.forEach((id, i) => E.act(s, { type: 'pick', id, choice: i < 6 ? 1 : 0 }, rng, 10));
  E.act(s, { type: 'next' }, rng, 10);
  E.act(s, { type: 'next' }, rng, 10);
  assert.equal(E.view(s).stay, 1);
  assert.equal(s.g.alive.length, 6);
});

test('if everyone picks the same side nobody is out', () => {
  const rng = seeded(9),
    s = setup(20, ['minority'], [3]);
  E.act(s, { type: 'next' }, rng, 10);
  E.act(s, { type: 'next' }, rng, 10);
  s.g.alive.forEach((id) => E.act(s, { type: 'pick', id, choice: 0 }, rng, 10));
  E.act(s, { type: 'next' }, rng, 10);
  E.act(s, { type: 'next' }, rng, 10);
  assert.equal(s.g.alive.length, 20);
  assert.equal(E.step(s), 'pick');
});

test('keep or risk: a risker goes back in and someone else gets the prize', () => {
  const rng = seeded(8),
    s = setup(40, ['minority', 'minority'], [4, 4]);
  while (s.phase !== 'offer') {
    E.act(s, { type: 'next' }, rng, 10);
    E.tick(s, 700, rng);
  }
  const id = s.g.winners[0].id;
  E.act(s, { type: 'answer', id, risk: true }, rng, 10);
  E.act(s, { type: 'next' }, rng, 10);
  assert.equal(E.guest(s, id).won, null);
  assert.equal(s.guests.filter((p) => p.won).length, 4);
  E.act(s, { type: 'next' }, rng, 10);
  assert.ok(s.g.pool.includes(id));
});

test('redraw replaces an absent winner, and pause stops the clock', () => {
  const rng = seeded(8),
    s = setup(40, ['minority'], [4]);
  E.act(s, { type: 'next' }, rng, 10);
  E.act(s, { type: 'next' }, rng, 10);
  E.act(s, { type: 'pause' }, rng, 10);
  E.tick(s, 60000, rng);
  assert.equal(s.phase, 'pick');
  assert.equal(E.act(s, { type: 'pick', id: 2, choice: 1 }, rng, 10), false);
  E.act(s, { type: 'pause' }, rng, 10);
  while (s.phase !== 'settled') {
    E.act(s, { type: 'next' }, rng, 10);
    E.tick(s, 700, rng);
  }
  const id = s.g.winners[0].id;
  assert.ok(E.act(s, { type: 'redraw', id }, rng, 10));
  assert.equal(E.guest(s, id).won, null);
  assert.equal(E.guest(s, id).here, false);
  assert.equal(s.guests.filter((p) => p.won).length, 4);
});

test('every guest looks different', () => {
  require('../js/cast.js');
  const { pack } = globalThis.Cast,
    seen = (n, key) => new Set(pack.slice(0, n).map(key)).size;
  assert.equal(
    seen(200, (c) => [c.id, c.m, c.s].join()),
    200,
  );
  assert.equal(
    seen(100, (c) => [c.id, c.m].join()),
    100,
    'one animal never repeats a main colour among 100 guests',
  );
  for (let i = 0; i < 200; i += 10) assert.equal(new Set(pack.slice(i, i + 10).map((c) => c.id)).size, 10);
});

const start = (s, rng) => {
  E.act(s, { type: 'next' }, rng, 10);
  E.act(s, { type: 'next' }, rng, 10);
};

test('one sale each, the highest prices win, and the bell sells the rest', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const rng = seeded(seed),
      s = setup(30, ['sell'], [5]);
    start(s, rng);
    E.tick(s, 5000, rng);
    assert.equal(s.phase, 'trade');
    for (let i = 0; i < 199; i++) {
      if (i % 9 === 0) {
        const id = 2 + i / 9,
          ok = E.act(s, { type: 'sell', id }, rng, 10);
        if (ok) {
          const p = s.g.sold[id].p;
          assert.equal(E.act(s, { type: 'sell', id }, rng, 10), false);
          assert.equal(s.g.sold[id].p, p);
        }
      }
      E.tick(s, 200, rng);
    }
    E.tick(s, 300, rng);
    assert.equal(s.phase, 'closed');
    assert.equal(Object.keys(s.g.sold).length, 30);
    E.act(s, { type: 'next' }, rng, 10);
    const won = s.g.winners.map((w) => s.g.sold[w.id].p),
      lost = s.g.alive.filter((id) => !s.g.winners.some((w) => w.id === id)).map((id) => s.g.sold[id].p);
    assert.ok(Math.min(...won) >= Math.max(...lost));
  }
});

test('the closest guess wins, the earlier one on a tie, and the question locks once shown', () => {
  const rng = seeded(8),
    s = setup(12, ['guess'], [2]);
  assert.ok(E.act(s, { type: 'quiz', ask: 'Q', unit: 'u', answer: '300' }, rng, 10));
  assert.equal(E.act(s, { type: 'quiz', ask: 'Q', unit: 'u', answer: '' }, rng, 10), false);
  start(s, rng);
  assert.equal(E.act(s, { type: 'quiz', ask: 'Q', unit: 'u', answer: 9 }, rng, 10), false);
  for (const n of ['', 'abc', -4, 1e12]) assert.equal(E.act(s, { type: 'guess', id: 3, n }, rng, 10), false);
  for (let id = 1; id <= 12; id++) {
    E.tick(s, 100, rng);
    E.act(s, { type: 'guess', id, n: id === 5 ? 290 : id === 6 ? 310 : id === 7 ? 302 : 900 }, rng, 10);
  }
  E.act(s, { type: 'next' }, rng, 10);
  E.act(s, { type: 'next' }, rng, 10);
  E.tick(s, 9000, rng);
  assert.equal(E.view(s).count, 300);
  E.act(s, { type: 'next' }, rng, 10);
  assert.deepEqual(s.g.winners.map((w) => w.id).sort(), [5, 7]);
});

test('with no big screen, the stage on the phones hints at nothing either', () => {
  for (const game of E.GAMES) {
    const s = E.create({
        guests: Array.from({ length: 20 }, (_, i) => ({ name: 'G' + i })),
        rounds: [{ game, prizes: ['a', 'b'] }],
        quiz: { ask: 'How many?', unit: '', answer: 987654 },
        phones: true,
      }),
      rng = Math.random;
    const allowed = new Set(Object.keys(E.show(E.view(s))));
    for (let i = 0; i < 3000 && s.phase !== 'settled'; i++) {
      if (s.phase === 'pick')
        for (const id of s.g.alive) E.act(s, { type: 'pick', id, choice: rng() < 0.5 ? 0 : 1 }, rng, 10);
      const v = E.view(s),
        o = E.show(v),
        text = JSON.stringify(o);
      Object.keys(o).forEach((k) => allowed.add(k));
      for (const k of ['line', 'path', 'goal', 'res', 'autoAt']) assert.ok(!(k in o), `${game} ${s.phase} ${k}`);
      if (!['answer', 'winners', 'offer', 'settled'].includes(s.phase))
        assert.ok(!text.includes('987654'), 'the answer');
      if (s.phase === 'locked' || s.phase === 'pick') assert.ok(!('picks' in o) && !('stay' in o));
      if (o.winners)
        o.winners.forEach((w, k) => {
          if (k >= s.g.shown) assert.equal(w.prize, null);
        });
      E.tick(s, 400, rng);
      if (!['pick', 'guess'].includes(s.phase)) E.act(s, { type: 'next' }, rng, 10);
    }
    assert.equal(s.phase, 'settled');
    assert.equal(E.mine(s, 1).phones, true);
  }
});
test('the big screen can be left out or brought back at any time', () => {
  const s = E.create({ guests: [{ name: 'A' }, { name: 'B' }], rounds: [{ game: 'sell', prizes: ['a'] }] });
  assert.equal(E.mine(s, 1).phones, false);
  E.act(s, { type: 'next' }, Math.random, 10);
  assert.ok(E.act(s, { type: 'mode', phones: true }));
  assert.equal(E.desk(s).phones, true);
  assert.ok(E.act(s, { type: 'mode', phones: false }));
  assert.equal(E.mine(s, 1).phones, false);
});
test('the games that were dropped are gone', () => {
  assert.deepEqual(E.GAMES, ['minority', 'sell', 'guess']);
  const s = setup(20, ['minority', 'sell'], [3, 3]);
  assert.equal(E.act(s, { type: 'game', round: 1, game: 'rush' }), false);
  assert.equal(E.act(s, { type: 'tap', id: 2 }), false);
});
