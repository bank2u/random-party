const test = require('node:test'), assert = require('node:assert');
require('../js/engine.js');
const E = globalThis.Engine;
const seeded = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const setup = (people, games, sizes) => E.create({
  quiz: { ask: 'How many?', unit: 'years', answer: 512 },
  guests: Array.from({ length: people }, (_, i) => ({ name: 'P' + i, phone: i % 11 === 0 ? 'none' : 'on' })),
  rounds: games.map((game, r) => ({ game, slow: r >= 3, prizes: Array.from({ length: sizes[r] }, (_, i) => `r${r}p${i}`) })),
});
const PLAN = ['minority', 'minority', 'balloon', 'balloon', 'doors'], SIZE = [7, 7, 7, 5, 4], NEWER = ['bulls', 'lift', 'sell', 'rush', 'guess'];

function play(s, rng, each) {
  for (let i = 0; i < 20000 && s.phase !== 'end'; i++) {
    const g = s.g;
    if (s.phase === 'pick') for (const id of g.alive) if (rng() < 0.05) E.act(s, { type: 'pick', id, choice: Math.floor(rng() * E.choices(s)) }, rng, 10);
    if (s.phase === 'ready') for (const id of g.alive) if (rng() < 0.1) E.act(s, { type: 'hold', id }, rng, 10);
    if (s.phase === 'rush') for (const id of g.alive) if (rng() < 0.6) E.act(s, { type: 'tap', id }, rng, 10);
    if (s.phase === 'trade') for (const id of g.alive) if (rng() < 0.01) E.act(s, { type: 'sell', id }, rng, 10);
    if (s.phase === 'guess') for (const id of g.alive) if (rng() < 0.02) E.act(s, { type: 'guess', id, n: Math.floor(rng() * 900) }, rng, 10);
    if (s.phase === 'blow') for (const id of g.alive) if (rng() < 0.01) E.act(s, { type: 'release', id }, rng, 10);
    if (s.phase === 'offer') for (const w of g.winners) if (rng() < 0.05) E.act(s, { type: 'answer', id: w.id, risk: rng() < 0.4 }, rng, 10);
    E.tick(s, 200, rng);
    if (!['pick', 'ready', 'offer', 'guess'].includes(s.phase)) E.act(s, { type: 'next' }, rng, 10);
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

const start = (s, rng) => { E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10); };

test('the newer games: every prize goes out once, at any size', () => {
  for (const n of [100, 70, 31, 12, 3]) for (let seed = 1; seed <= 60; seed++) {
    const s = setup(n, NEWER, SIZE); play(s, seeded(seed * n));
    const won = s.guests.filter((p) => p.won).map((p) => p.won.r + '/' + p.won.prize);
    assert.equal(won.length, Math.min(n, 30)); assert.equal(new Set(won).size, won.length);
  }
});

test('the newer games show only what has already happened', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = setup(70, NEWER, SIZE);
    play(s, seeded(seed), () => {
      const v = E.view(s), text = JSON.stringify(v), g = s.g;
      for (const k of ['"line"', '"path"', '"order"', '"autoAt"', '"goal"', '"res"', '"quiz"', '"answer"', '"lights"']) if (s.phase !== 'answer') assert.ok(!text.includes(k), k);
      if (v.phase === 'run') { assert.equal(v.stay, undefined); assert.ok(v.chart.length <= (s.t - g.runAt) / 100 + 1); }
      if (v.phase === 'trade') assert.ok(v.chart.length <= (s.t - g.openAt) / 250 + 1);
      if (v.game === 'bulls' && ['pick', 'locked'].includes(v.phase)) { assert.equal(v.picks, undefined); assert.equal(v.chart, undefined); }
      if (v.game === 'guess' && ['guess', 'locked'].includes(v.phase)) { assert.equal(v.count, undefined); assert.equal(v.board, undefined); }
      if (v.game === 'lift' && ['pick', 'locked'].includes(v.phase)) assert.deepEqual(v.picks, {});
      if (v.game === 'lift' && v.phase === 'closing' && v.shut.length < 3) for (const d of Object.values(v.picks)) assert.ok(v.shut.includes(d));
    });
  }
});

test('bull or bear: a fair coin whatever people pick, and the chart agrees', () => {
  const rng = seeded(4); let up = 0; const N = 4000;
  for (let k = 0; k < N; k++) {
    const s = setup(20, ['bulls'], [3]); start(s, rng);
    s.g.alive.forEach((id, i) => E.act(s, { type: 'pick', id, choice: i < 15 ? 0 : 1 }, rng, 10));
    E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10); E.tick(s, 12000, rng);
    const v = E.view(s), end = v.chart[v.chart.length - 1];
    assert.equal(s.phase, 'reveal'); assert.equal(v.stay, end > 0 ? 0 : 1); assert.equal(s.g.alive.length, end > 0 ? 15 : 5);
    if (end > 0) up++;
  }
  assert.ok(Math.abs(up / N - 0.5) < 0.03, String(up / N));
});

test('the emptiest lift goes up and the fullest fails first', () => {
  const rng = seeded(6), s = setup(40, ['lift'], [4]); start(s, rng);
  s.g.alive.forEach((id, i) => E.act(s, { type: 'pick', id, choice: i < 5 ? 2 : i < 14 ? 0 : i < 25 ? 3 : 1 }, rng, 10));
  E.act(s, { type: 'next' }, rng, 10); for (let i = 0; i < 3; i++) E.act(s, { type: 'next' }, rng, 10);
  assert.deepEqual(E.view(s).shut, [1, 3, 0]); assert.equal(E.view(s).alive.length, 5);
});

test('one sale each, the highest prices win, and the bell sells the rest', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const rng = seeded(seed), s = setup(30, ['sell'], [5]); start(s, rng); E.tick(s, 5000, rng); assert.equal(s.phase, 'trade');
    for (let i = 0; i < 199; i++) { if (i % 9 === 0) { const id = 2 + i / 9, ok = E.act(s, { type: 'sell', id }, rng, 10); if (ok) { const p = s.g.sold[id].p; assert.equal(E.act(s, { type: 'sell', id }, rng, 10), false); assert.equal(s.g.sold[id].p, p); } } E.tick(s, 200, rng); }
    E.tick(s, 300, rng); assert.equal(s.phase, 'closed'); assert.equal(Object.keys(s.g.sold).length, 30);
    E.act(s, { type: 'next' }, rng, 10);
    const won = s.g.winners.map((w) => s.g.sold[w.id].p), lost = s.g.alive.filter((id) => !s.g.winners.some((w) => w.id === id)).map((id) => s.g.sold[id].p);
    assert.ok(Math.min(...won) >= Math.max(...lost));
  }
});

test('the closest guess wins, the earlier one on a tie, and the question locks once shown', () => {
  const rng = seeded(8), s = setup(12, ['guess'], [2]);
  assert.ok(E.act(s, { type: 'quiz', ask: 'Q', unit: 'u', answer: '300' }, rng, 10)); assert.equal(E.act(s, { type: 'quiz', ask: 'Q', unit: 'u', answer: '' }, rng, 10), false);
  start(s, rng); assert.equal(E.act(s, { type: 'quiz', ask: 'Q', unit: 'u', answer: 9 }, rng, 10), false);
  for (const n of ['', 'abc', -4, 1e12]) assert.equal(E.act(s, { type: 'guess', id: 3, n }, rng, 10), false);
  for (let id = 1; id <= 12; id++) { E.tick(s, 100, rng); E.act(s, { type: 'guess', id, n: id === 5 ? 290 : id === 6 ? 310 : id === 7 ? 302 : 900 }, rng, 10); }
  E.act(s, { type: 'next' }, rng, 10); E.act(s, { type: 'next' }, rng, 10); E.tick(s, 9000, rng);
  assert.equal(E.view(s).count, 300); E.act(s, { type: 'next' }, rng, 10);
  assert.deepEqual(s.g.winners.map((w) => w.id).sort(), [5, 7]);
});

const rush = (n, rng, off) => { const s = setup(n, ['rush'], [5]); if (off) for (const id of off) E.act(s, { type: 'phone', id, on: 'off' }, rng, 10); start(s, rng); assert.equal(s.phase, 'huddle'); E.tick(s, 9000, rng); assert.equal(s.phase, 'rush'); return s; };
const until = (s, rng, c) => { while (E.view(s).light !== c) E.tick(s, 50, rng); };

test('push the chart: green counts to five a second, one red costs one slip, a slow signal is forgiven', () => {
  const rng = seeded(12), s = rush(40, rng), id = 2, k = s.g.team[id], hit = () => E.act(s, { type: 'tap', id }, rng, 10);
  for (let i = 0; i < 20; i++) hit();
  assert.equal(s.g.sum[k], 5); E.tick(s, 1000, rng); for (let i = 0; i < 20; i++) hit(); assert.equal(s.g.sum[k], 10);
  s.g.sum[k] = 500; until(s, rng, 'stop'); hit(); assert.equal(s.g.sum[k], 500); assert.equal(s.g.slips[id], undefined);
  E.tick(s, 600, rng); hit(); hit(); hit(); assert.equal(s.g.sum[k], 460); assert.equal(s.g.slips[id], 1); assert.deepEqual(E.view(s).slipped, [id]);
  assert.equal(E.act(s, { type: 'tap', id: 1 }, rng, 10), false, 'no phone, no taps');
});

test('push the chart: always ends on time, the best team wins, and careful hands come first', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rng = seeded(seed), s = rush(70, rng), from = s.t; let left;
    while (s.phase === 'rush') { const red = E.view(s).light === 'stop'; for (const id of s.g.alive) if (rng() < (red ? 0.01 : 0.4)) E.act(s, { type: 'tap', id }, rng, 10); E.tick(s, 100, rng); assert.ok(s.t - from <= 45000); }
    const g = s.g, v = E.view(s); assert.equal(s.phase, 'rushed'); assert.equal(v.score[v.first], Math.max(...v.score));
    const team = g.alive.slice(); assert.ok(team.every((id) => g.team[id] === v.first)); assert.ok(g.crew.every((n) => Math.abs(n - g.crew[0]) <= 1));
    while (s.phase !== 'winners') { E.tick(s, 700, rng); E.act(s, { type: 'next' }, rng, 10); }
    const won = g.winners.map((w) => g.slips[w.id] || 0), lost = team.filter((id) => !g.winners.some((w) => w.id === id)).map((id) => g.slips[id] || 0);
    assert.ok(Math.max(...won) <= Math.min(...lost));
  }
});

test('push the chart: whoever never taps is not rewarded, and a lost phone does not sink the team', () => {
  const rng = seeded(21), s = rush(40, rng), g = s.g, on = g.alive.filter((id) => E.guest(s, id).phone === 'on'), idle = on.filter((id) => g.team[id] === 0).slice(0, 2), gone = on.filter((id) => g.team[id] === 0).slice(2, 5);
  for (const id of gone) E.act(s, { type: 'phone', id, on: 'off' }, rng, 10);
  while (s.phase === 'rush') { if (E.view(s).light === 'go') for (const id of g.alive) if (!idle.includes(id) && rng() < 0.45) E.act(s, { type: 'tap', id }, rng, 10); E.tick(s, 100, rng); }
  assert.ok(Math.abs(g.crew[0] - (g.crew[1] - 3)) <= 1.01);
  const team = g.line.filter((id) => g.team[id] === 0); assert.deepEqual(team.slice(-2).sort((a, b) => a - b), idle.slice().sort((a, b) => a - b));
});

test('with no big screen, the stage on the phones hints at nothing either', () => {
  for (const game of E.LIVE) {
    const s = E.create({ guests: Array.from({ length: 20 }, (_, i) => ({ name: 'G' + i })), rounds: [{ game, prizes: ['a', 'b'] }], quiz: { ask: 'How many?', unit: '', answer: 987654 }, phones: true }), rng = Math.random;
    const allowed = new Set(Object.keys(E.show(E.view(s))));
    for (let i = 0; i < 3000 && s.phase !== 'settled'; i++) {
      if (s.phase === 'pick') for (const id of s.g.alive) E.act(s, { type: 'pick', id, choice: rng() < 0.5 ? 0 : 1 }, rng, 10);
      const v = E.view(s), o = E.show(v), text = JSON.stringify(o); Object.keys(o).forEach((k) => allowed.add(k));
      for (const k of ['line', 'order', 'path', 'goal', 'lights', 'res', 'autoAt', 'first'].filter((k) => k !== 'first' || s.phase !== 'rushed')) assert.ok(!(k in o), `${game} ${s.phase} ${k}`);
      if (!['answer', 'winners', 'offer', 'settled'].includes(s.phase)) assert.ok(!text.includes('987654'), 'the answer');
      if (s.phase === 'locked' || s.phase === 'pick') assert.ok(!('picks' in o) && !('stay' in o));
      if (o.winners) o.winners.forEach((w, k) => { if (k >= s.g.shown) assert.equal(w.prize, null); });
      E.tick(s, 400, rng); if (!['pick', 'guess'].includes(s.phase)) E.act(s, { type: 'next' }, rng, 10);
    }
    assert.equal(s.phase, 'settled'); assert.equal(E.mine(s, 1).phones, true);
  }
});
test('the big screen can be left out or brought back at any time', () => {
  const s = E.create({ guests: [{ name: 'A' }, { name: 'B' }], rounds: [{ game: 'sell', prizes: ['a'] }] });
  assert.equal(E.mine(s, 1).phones, false); E.act(s, { type: 'next' }, Math.random, 10);
  assert.ok(E.act(s, { type: 'mode', phones: true })); assert.equal(E.desk(s).phones, true); assert.ok(E.act(s, { type: 'mode', phones: false })); assert.equal(E.mine(s, 1).phones, false);
});
