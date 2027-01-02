/* What must hold for every game, and for the party around them. One game's own rules are in games/<name>/test.js */
const test = require('node:test'),
  assert = require('node:assert'),
  fs = require('fs'),
  path = require('path');
const { E, seeded, party, next, start, play } = require('./load.js');
const PLAN = ['minority', 'sell', 'minority', 'sell', 'guess'],
  SIZE = [7, 7, 7, 5, 4];
const won = (s) => s.guests.filter((p) => p.won);

test('every prize goes out once and nobody wins twice', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = party(70, PLAN, SIZE);
    play(s, seeded(seed));
    assert.equal(s.phase, 'end');
    assert.equal(won(s).length, 30);
    assert.equal(new Set(won(s).map((p) => p.won.r + '/' + p.won.prize)).size, 30);
  }
});

for (const game of E.GAMES)
  test(`${game}: odd sizes still finish: 100, 30, 12 and 3 guests`, () => {
    for (const n of [100, 30, 12, 3])
      for (let seed = 1; seed <= 20; seed++) {
        const s = party(n, [game, game], [7, 5]);
        play(s, seeded(seed * n));
        assert.equal(s.phase, 'end');
        assert.equal(won(s).length, Math.min(n, 12));
      }
  });

/* what the state knows before it is shown: no page may get it. A game adds its own secrets in its test */
const SECRET = ['line', 'path', 'autoAt', 'goal', 'res', 'answer', 'quiz'];
for (const game of E.GAMES)
  test(`${game}: the big screen and the phones see only what has already happened`, () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = party(40, [game, game], [5, 4], { phones: true });
      s.rounds[1].slow = true;
      play(s, seeded(seed), () => {
        const v = E.view(s);
        for (const x of [v, E.show(v)]) {
          for (const k of SECRET) assert.ok(!(k in x), `${s.phase} ${k}`);
          if (!['winners', 'settled'].includes(s.phase)) assert.equal(x.winners, undefined);
          else assert.equal(x.winners.filter((w) => w.prize).length, s.g.shown);
        }
      });
    }
  });

test('the desk can show any phone from what it was sent', () => {
  for (const game of E.GAMES) {
    const s = party(20, [game], [3], { phones: true });
    play(s, seeded(4), () => {
      const d = JSON.parse(JSON.stringify(E.desk(s)));
      for (const id of [1, 2, 12]) assert.equal(E.mine(d, id, d.view).id, id);
    });
  }
});

test('a staff number finds its owner however it is typed, and never a guess between two', () => {
  const who = (typed, ...staff) => {
    const list = staff.map((x, i) => ({ id: i + 1, staff: x }));
    return (E.byStaff(list, typed) || {}).id;
  };
  assert.equal(who('0012', '0011', '0012'), 2);
  assert.equal(who(' 12 ', '0011', '0012'), 2, 'Excel drops the zeros');
  assert.equal(who('0012', '11', '12'), 2);
  assert.equal(who('๐๐๑๒', '0011', '0012'), 2);
  assert.equal(who('ab 7', 'AB-7', 'AB-8'), 1);
  assert.equal(who('12', '0012', '12'), 2, 'exactly what was typed comes first');
  assert.equal(who('12', '0012', '012'), undefined);
  assert.equal(who('A1', 'a1', 'A1'), undefined);
  assert.equal(who('0', '', '5'), undefined);
  for (const x of ['', ' ', '-', null]) assert.equal(who(x, '', '-', '5'), undefined);
});

/* 12 guests who press nothing: guests 1 and 12 have no phone, 2 lost the signal, 3 lost it and was marked by the host as without a
   phone, and the others only watch. Someone presses, so that the round counts */
const idle = (game, rng) => {
  const s = party(12, [game, game], [3, 3], { phones: true });
  E.act(s, { type: 'phone', id: 2, on: 'off' }, rng);
  E.act(s, { type: 'phone', id: 3, on: 'off' }, rng);
  E.act(s, { type: 'here', id: 3, on: true, noPhone: true }, rng);
  const some = [8, 9, 10, 11],
    pressed = new Set(),
    bot = globalThis.Games.views[game].bot;
  let plan = [],
    was = '';
  for (let i = 0; i < 400 && !s.g?.line && s.phase !== 'winners'; i++) {
    if (was !== s.phase) plan = bot.plan(s, E.view(s), (ids) => ids.filter((id) => some.includes(id)), rng);
    was = s.phase;
    for (const [id, p] of plan) if (s.t >= p.at && E.act(s, { ...bot.move(s, p, rng), id }, rng)) pressed.add(id);
    E.tick(s, 250, rng);
    if (E.step(s) && !s.g?.endsAt) next(s, rng);
    if (s.phase === 'reveal') break;
  }
  return [s, pressed];
};
for (const game of E.GAMES)
  test(`${game}: a lost phone that pressed nothing gives up, and the board plays only for a guest without one`, () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = seeded(seed),
        [s, pressed] = idle(game, rng),
        { skip, auto } = s.g;
      assert.equal(skip[2], 'lost');
      assert.deepEqual(Object.keys(auto).sort(), ['1', '12', '3'], 'and for nobody else');
      assert.ok(!skip[1] && !skip[3] && !skip[12]);
      assert.ok(pressed.size > 1);
      for (const id of pressed) assert.ok(!skip[id]);
      assert.ok(!('2' in (s.g.picks || s.g.sold || s.g.guess || s.g.stops)), 'nothing was made up for it');
      if (s.g.line) {
        assert.equal(s.g.line.length, 12);
        assert.ok(s.g.line.indexOf(2) >= s.g.last, 'behind everyone who played');
      }
      // its own phone and the desk say why
      const v = E.view(s);
      assert.equal(E.mine(s, 2, v).skip, 'lost');
      assert.equal(E.mine(s, 1, v).skip, null);
      assert.equal(E.desk(s).g.skip[2], 'lost');
    }
  });

for (const game of E.GAMES)
  test(`${game}: a phone that comes back in time plays on, and nobody gives up the next round`, () => {
    const rng = seeded(5),
      s = party(12, [game, game], [3, 3]);
    s.guests.forEach((p) => (p.phone = 'on'));
    start(s, rng);
    E.act(s, { type: 'phone', id: 2, on: 'off' }, rng);
    while (E.view(s).left && !globalThis.Games.views[game].bot.plan(s, E.view(s), (x) => x, rng).length)
      E.tick(s, 250, rng);
    E.act(s, { type: 'phone', id: 2, on: 'on' }, rng);
    const { bot } = globalThis.Games.views[game],
      [[, p]] = bot.plan(s, E.view(s), () => [2], rng);
    assert.ok(E.act(s, { ...bot.move(s, p, rng), id: 2 }, rng));
    play(s, rng, null, () => s.r === 1);
    assert.deepEqual(s.g.skip, {});
  });

for (const game of E.GAMES)
  test(`${game}: what the host can read ahead is what is really said later`, () => {
    const { say, then } = globalThis.Games.views[game].host,
      words = (v) => JSON.stringify((say && say(v)) || null);
    for (let seed = 1; seed <= 10; seed++) {
      const early = {};
      play(party(30, [game], [4], { phones: true }), seeded(seed), (s) => {
        const v = E.view(s);
        if (then[s.phase]) early[then[s.phase]] = words({ ...v, phase: then[s.phase] });
        else if (early[s.phase]) assert.equal(words(v), early[s.phase], s.phase);
      });
    }
  });

test('a demonstration is the whole round with dummy prizes, and changes nothing', () => {
  for (const game of E.GAMES)
    for (let seed = 1; seed <= 10; seed++) {
      const rng = seeded(seed),
        s = party(40, [game, game], [4, 4], { dummy: ['Nothing', ' ', 'Air'] }),
        rehearse = () => E.act(s, { type: 'next', demo: true }, rng);
      assert.equal(rehearse(), false, 'not in the lobby');
      next(s, rng);
      assert.ok(rehearse());
      const seen = new Set();
      play(
        s,
        rng,
        () => {
          seen.add(s.phase);
          if (s.phase === 'intro') return;
          for (const v of [E.view(s), E.show(E.view(s)), E.mine(s, 2).v]) assert.equal(v.demo, true);
          assert.ok(!JSON.stringify([E.view(s), E.mine(s, 2)]).includes('How many?'), 'the real question stays secret');
          assert.deepEqual(E.view(s).prizes, ['Nothing', 'Air'], 'no real prize is named');
          assert.equal(won(s).length, 0);
          if (s.phase === 'settled')
            assert.deepEqual(
              E.view(s)
                .winners.map((w) => w.prize)
                .sort(),
              ['Air', 'Nothing'],
            );
        },
        () => s.phase === 'intro',
      );
      // two at least: Odd ones in can end with its first question
      assert.ok(seen.size >= 4 && seen.has('winners') && seen.has('settled'), [...seen].join());
      assert.equal(s.r, 0);
      assert.equal(won(s).length, 0);
      assert.equal(E.view(s).demo, false);
      assert.equal(E.mine(s, 2).pool, true);
      if (game === 'minority') assert.ok(!s.asked.includes(0), 'the first question is still to come');
      assert.ok(rehearse() && rehearse(), 'as often as the host likes, and it can be cut short');
      assert.equal(s.phase, 'intro');
      play(s, rng);
      assert.equal(won(s).length, 8);
    }
});

test('a planned demonstration comes first, then the same round for real, and winners of it still play', () => {
  for (const game of E.GAMES) {
    const rng = seeded(3),
      s = party(20, [game, game, game], [4, 4, 4]),
      plan = (round, demo) => E.act(s, { type: 'plan', round, demo }, rng),
      order = [];
    assert.ok(plan(0, true) && plan(2, true));
    assert.equal(E.desk(s).demoNext, true);
    play(s, rng, () => {
      const k = `${s.r + 1}${s.g && s.g.demo ? 'demo' : ''}`;
      if (order[order.length - 1] !== k && s.phase !== 'lobby') order.push(k);
      if (s.g && s.g.demo) {
        assert.equal(plan(s.r, false), false, 'not any more');
        assert.equal(E.act(s, { type: 'dummy', prizes: ['x'] }, rng), false);
        if (s.phase === 'settled') assert.equal(E.act(s, { type: 'redraw', id: s.g.winners[0].id }, rng), false);
      }
      if (s.phase === 'intro' && !s.g.demo) assert.equal(s.g.pool.length, 20 - 4 * s.r);
    });
    assert.deepEqual(order, ['1demo', '1', '2', '3demo', '3']);
    assert.equal(won(s).length, 12);
  }
});

test('a planned demonstration is left out when there is a prize for everyone', () => {
  const s = party(4, ['sell'], [5]);
  s.rounds[0].demo = true;
  assert.equal(E.desk(s).demoNext, false);
  next(s, Math.random);
  assert.equal(E.view(s).demo, false);
});

test('no demonstration when there is a prize for everyone', () => {
  const s = party(4, ['sell'], [5]);
  next(s, Math.random);
  assert.equal(E.desk(s).practice, null);
  assert.equal(E.act(s, { type: 'next', demo: true }, Math.random), false);
});

/* ---- the show of the prizes ---- */
/* a party of one game at the moment its winners are known. prizes: a number, or their names */
const atWinners = (game, prizes, { seed = 5, people = 20, slow = false } = {}) => {
  const rng = seeded(seed),
    list = Array.isArray(prizes) ? prizes : null,
    s = party(people, [game], [list ? list.length : prizes]);
  if (list) s.rounds[0].prizes = list;
  s.rounds[0].slow = slow;
  play(s, rng, null, () => s.phase === 'winners');
  assert.equal(s.phase, 'winners');
  return [s, rng];
};
/* plays it to the end: [[part, how long]], and who won in what order. At every moment the pages know only what is open */
const watch = (s, rng) => {
  const seen = [],
    order = [];
  for (let i = 0; i < 900 && s.phase === 'winners'; i++) {
    const v = E.view(s),
      { winners, at, turn } = v,
      ids = winners.map((w) => w.id),
      rising = (list) => assert.deepEqual(list, list.slice().sort((a, b) => a - b), 'the order says nothing'); // prettier-ignore
    rising(ids);
    for (const w of winners) {
      assert.ok(w.prize || w.mark === undefined);
      assert.deepEqual(E.mine(s, w.id).w, { prize: w.prize });
    }
    assert.ok(!/shown|opensAt/.test(JSON.stringify([v, E.show(v), E.desk(s)])));
    if (at === 'ask') {
      assert.deepEqual(Object.keys(turn).sort(), ['k', 'many', 'of', 'prize'], 'the prize is told, not whose it is');
      assert.ok(!winners.some((w) => w.prize === turn.prize));
    }
    if (at === 'open') {
      rising(turn.ids);
      assert.equal(turn.ids.length, turn.many);
      for (const id of turn.ids) assert.equal(plain(winners.find((w) => w.id === id).prize), plain(turn.prize));
    }
    const name = at + (turn ? turn.k : '');
    if (!seen.length || seen[seen.length - 1][0] !== name) {
      seen.push([name, 0]);
      if (at === 'open') order.push(...turn.ids);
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
const plain = (x) => x.trim().toLowerCase();
const parts = (seen) => seen.map((x) => x[0]);

for (const game of E.GAMES)
  test(`${game}: the presenter waits for the host, then the prizes open one by one`, () => {
    const [s, rng] = atWinners(game, 2);
    assert.deepEqual([E.view(s).at, E.step(s)], ['who', null]);
    E.tick(s, 3000, rng);
    E.tick(s, 60000, rng);
    assert.deepEqual([E.view(s).at, E.step(s)], ['host', 'present']);
    const [seen] = watch(s, rng);
    assert.deepEqual(parts(seen), ['host', 'ask1', 'open1', 'ask2', 'open2']);
    assert.ok(
      seen.slice(1).every((x) => x[1] >= 15),
      'each can be read',
    );
    assert.equal(won(s).length, 2);
    // the big prizes: the host starts each one
    const [big, r2] = atWinners(game, 2, { slow: true });
    E.tick(big, 3000, r2);
    next(big, r2);
    assert.equal(E.step(big), null);
    for (const ms of [1000, 2000, 60000]) E.tick(big, ms, r2);
    assert.deepEqual([E.view(big).at, big.g.shown, E.step(big)], ['open', 1, 'open']);
    next(big, r2);
    assert.equal(E.view(big).at, 'ask');
    E.tick(big, 3000, r2);
    assert.deepEqual([big.g.shown, E.step(big)], [2, 'settle']);
    // who is next is not the one who stands next
    const firsts = new Set();
    for (let seed = 1; seed <= 12; seed++) {
      const [s, rng] = atWinners(game, 5, { seed }),
        ids = E.view(s).winners.map((w) => w.id),
        [seen, order] = watch(s, rng);
      firsts.add(ids.indexOf(order[0]));
      assert.ok(seen.reduce((n, x) => n + x[1], 0) < 360, 'half a minute for five');
    }
    assert.ok(firsts.size > 2);
  });

test('the same prize more than once goes out in one turn', () => {
  const game = E.GAMES[0],
    run = (prizes, more) => {
      const [s, rng] = atWinners(game, prizes, more),
        same = E.view(s).same,
        [seen, order] = watch(s, rng);
      assert.equal(new Set(order).size, prizes.length);
      assert.equal(new Set(won(s).map((p) => p.won.prize)).size, prizes.length, 'every piece has its owner');
      return [parts(seen).slice(2), same, seen];
    };
  // everyone gets the same: nothing to ask
  const [all, same, seen] = run(Array(5).fill('Voucher|บัตรกำนัล'));
  assert.deepEqual([all, same], [['open1'], true]);
  assert.ok(seen[2][1] >= 40, 'five names take longer to read');
  // some are the same, however they are typed and wherever they stand in the list
  const mixed = ['Voucher', 'Umbrella', 'voucher ', 'Lamp', 'VOUCHER'];
  assert.deepEqual(run(mixed).slice(0, 2), [['ask1', 'open1', 'ask2', 'open2', 'ask3', 'open3'], false]);
  const [s, rng] = atWinners(game, mixed);
  E.tick(s, 3000, rng);
  next(s, rng);
  assert.deepEqual(E.view(s).turn, { k: 1, of: 3, many: 3, prize: 'Voucher' });
  // one at a time by the host: one press for each kind
  const [big, r2] = atWinners(game, ['A', 'A', 'B'], { slow: true });
  E.tick(big, 3000, r2);
  next(big, r2);
  E.tick(big, 3000, r2);
  assert.deepEqual([big.g.shown, E.step(big)], [2, 'open']);
  // a single prize is asked for, as always
  assert.deepEqual(run(['Voucher']).slice(0, 2), [['ask1', 'open1'], false]);
  assert.deepEqual(E.kinds(mixed), [['Voucher', 3], ['Umbrella', 1], ['Lamp', 1]]); // prettier-ignore
});

test('a winner who is marked absent and not replaced keeps the name, and nobody left means no show', () => {
  for (const game of E.GAMES) {
    const [s, rng] = atWinners(game, 3),
      { id } = E.view(s).winners[1];
    assert.ok(E.act(s, { type: 'here', id, on: false }, rng));
    assert.ok(E.view(s).names[id]);
    const none = party(3, [game, game], [3, 2]);
    play(
      none,
      rng,
      () => assert.ok(!(none.r === 1 && none.phase === 'winners'), 'there is nobody to show'),
      () => none.r === 1 && none.phase === 'settled',
    );
    assert.deepEqual([none.phase, none.g.winners.length], ['settled', 0]);
  }
});

test('an absent winner can be replaced at any moment of the show', () => {
  for (const game of E.GAMES)
    for (const prizes of [3, ['A', 'A', 'B'], ['A', 'A', 'A']])
      for (const at of ['who', 'host', 'ask', 'open']) {
        if (at === 'ask' && prizes[2] === 'A') continue;
        const [s, rng] = atWinners(game, prizes);
        for (let i = 0; i < 900 && E.view(s).at !== at; i++) E.step(s) ? next(s, rng) : E.tick(s, 100, rng);
        const v = E.view(s),
          gone = v.turn && v.turn.ids ? v.turn.ids[0] : v.winners[0].id;
        assert.ok(E.act(s, { type: 'redraw', id: gone }, rng));
        const now = E.view(s);
        assert.ok(!now.winners.some((w) => w.id === gone));
        if (at === 'open') {
          assert.ok(!now.turn.ids.includes(gone) && now.turn.ids.length === v.turn.many);
          for (const id of now.turn.ids) assert.ok(now.winners.find((w) => w.id === id).prize);
        }
        for (let i = 0; i < 900 && s.phase !== 'settled'; i++) E.step(s) ? next(s, rng) : E.tick(s, 100, rng);
        assert.equal(won(s).length, 3);
      }
});

test('redraw replaces an absent winner', () => {
  for (const game of E.GAMES) {
    const rng = seeded(8),
      s = party(40, [game], [4]);
    play(s, rng, null, () => s.phase === 'settled');
    const id = s.g.winners[0].id;
    assert.ok(E.act(s, { type: 'redraw', id }, rng));
    assert.equal(E.guest(s, id).won, null);
    assert.equal(E.guest(s, id).here, false);
    assert.equal(won(s).length, 4);
  }
});

test('pause stops the clock, a press that was on its way still counts, and the clock runs only when something moves', () => {
  const rng = seeded(8),
    s = party(40, ['minority'], [4]);
  assert.equal(E.moving(s), false);
  start(s, rng);
  assert.equal(E.moving(s), true);
  E.act(s, { type: 'pause' }, rng);
  assert.equal(E.moving(s), false);
  E.tick(s, 60000, rng);
  assert.equal(s.phase, 'pick');
  assert.equal(
    E.act(s, { type: 'pick', id: 2, choice: 1 }, rng),
    true,
    'the phone may have been without a line when it was pressed',
  );
  assert.equal(E.act(s, { type: 'next' }, rng), false);
  E.act(s, { type: 'pause' }, rng);
  play(s, rng);
  assert.equal(E.moving(s), false);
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

test('the big screen can be left out or brought back at any time', () => {
  const s = party(2, ['sell'], [1]);
  assert.equal(E.mine(s, 1).phones, false);
  next(s, Math.random);
  assert.ok(E.act(s, { type: 'mode', phones: true }));
  assert.equal(E.desk(s).phones, true);
  assert.ok(E.act(s, { type: 'mode', phones: false }));
  assert.equal(E.mine(s, 1).phones, false);
});

test('a game or a move that does not exist is refused', () => {
  const s = party(20, ['minority', 'sell'], [3, 3]);
  assert.equal(E.act(s, { type: 'game', round: 1, game: 'rush' }), false);
  assert.equal(E.act(s, { type: 'tap', id: 2 }), false);
  start(s, seeded(1));
  for (const type of ['tap', 'toString', 'constructor']) assert.equal(E.act(s, { type, id: 2 }, Math.random), false);
});

/* ---- the shape of the project ---- */
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('every game folder is complete and on every page', () => {
  const folders = fs.readdirSync(path.join(__dirname, '../games')).filter((x) => !x.includes('.'));
  assert.deepEqual(folders.sort(), [...E.GAMES].sort(), 'games/order.json names every folder');
  for (const g of folders)
    for (const f of ['rules.js', 'words.js', 'view.js', 'style.css', 'test.js', 'play.js'])
      assert.ok(read(`games/${g}/${f}`), g + f);
  require('child_process').execFileSync('node', [path.join(__dirname, '../tools/games.js'), 'check'], {
    stdio: 'pipe',
  });
});

test('the shared code names no game', () => {
  const shared = [
    'engine',
    'screen',
    'solo',
    'host',
    'coach',
    'main',
    'live',
    'fx',
    'cast',
    'presenter',
    'checkin',
    'lists',
  ].map((f) => `js/${f}.js`);
  for (const f of shared)
    for (const g of E.GAMES) assert.ok(!new RegExp(`['"\`.]${g}\\b(?!\\()`).test(read(f)), `${f} names ${g}`);
});

test('every word is there in both languages, once', () => {
  const W = globalThis.Text.words;
  for (const k in W) assert.ok(W[k].length === 2 && W[k][0] && W[k][1], k);
  for (const g of E.GAMES) for (const k of ['_name', '_how']) assert.ok(g + k in W, g + k);
});

test('a word of a game is named <game>_<where>_<what>', () => {
  for (const g of E.GAMES)
    for (const [, k] of read(`games/${g}/words.js`).matchAll(/^ {4}(\w+): \[/gm))
      assert.match(k, new RegExp(`^${g}_(name|how|(do|say|tip|log|screen|phone|desk|coach|all)_[a-z][A-Za-z]*)$`));
});

test('every word is used, and every word asked for exists', () => {
  const W = globalThis.Text.words,
    own = E.GAMES.flatMap((g) => ['rules', 'view'].map((f) => `games/${g}/${f}.js`)),
    shared = ['engine', 'screen', 'solo', 'host', 'setup', 'coach', 'main', 'live', 'checkin', 'lists', 'xlsx'].map(
      (f) => `js/${f}.js`,
    ),
    code = [...own, ...shared, 'index.html', 'play.html', 'host.html', 'screen.html', 'checkin.html']
      .map(read)
      .join('\n');
  const used = new Set();
  // written out: t('locked'), data-t="fullScreen", or passed along: ['count_here', 3]
  for (const [, k] of code.matchAll(/(?:\bt\(|data-t=)['"](\w+)['"]/g)) {
    if (/_$/.test(k)) continue; // t('signal_' + x)
    assert.ok(k in W, `there is no word "${k}"`);
    used.add(k);
  }
  for (const [, k] of code.matchAll(/'(\w+)'/g)) if (/[A-Z_]/.test(k)) used.add(k);
  for (const [, a, b] of code.matchAll(/\? '(\w+)' : '(\w+)'\)/g)) used.add(a).add(b); // t(x ? 'pause' : 'resume')
  // put together while running
  for (const g of E.GAMES) {
    const { go, time } = globalThis.Games.rules[g];
    for (const k of ['name', 'how']) used.add(`${g}_${k}`);
    for (const k in go) used.add(`${g}_do_${k}`);
    for (const k of [...Object.keys(time), ...read(`games/${g}/rules.js`).matchAll(/phase = '(\w+)'/g)].flat())
      used.add(`${g}_say_${k}`).add(`${g}_tip_${k}`);
  }
  for (const k of ['round', 'lock', 'present', 'open', 'settle', 'end']) used.add('do_' + k);
  for (const k of ['lobby', 'intro', 'slow', 'who', 'host', 'same', 'one', 'settled', 'end'])
    used.add('say_' + k).add('tip_' + k);
  for (const k of ['all', 'todo', 'lost', 'absent', 'here', 'wait']) used.add('filter_' + k);
  for (const k of ['on', 'off', 'none', 'wait']) used.add('signal_' + k);
  for (const k of ['screen', 'phones']) used.add('mode_' + k).add(`mode_${k}How`);
  for (const k of ['guests', 'prizes', 'history']) used.add(k); // the tabs of the desk
  for (const k of ['offline', 'offline_long', 'noServer']) used.add(k); // js/line.js
  assert.deepEqual(
    Object.keys(W).filter((k) => !used.has(k)),
    [],
  );
});

/* ---- the lists of guests and prizes ---- */
const L = globalThis.Lists;
const sheet = (name, ...rows) => ({ name, rows: rows.map((cells, i) => ({ row: i + 1, cells })) });

test('a guest on one line comes back the same, however much is known', () => {
  for (const p of [
    { staff: '', name: 'สมชาย ใจดี', dept: '' },
    { staff: '0012', name: 'สมชาย ใจดี', dept: '' },
    { staff: '', name: 'สมชาย ใจดี', dept: 'การตลาด' },
    { staff: 'A-12', name: 'สมชาย ใจดี', dept: 'IT 2' },
    { staff: 'boss', name: 'No Digit', dept: '' },
    { staff: '', name: 'P1', dept: 'IT' },
  ])
    assert.deepEqual(L.guests(L.line(p)), [p], L.line(p));
  assert.deepEqual(L.guests('0012\tสมชาย  ใจดี\tบัญชี\r\n\n | \n'), [
    { staff: '0012', name: 'สมชาย ใจดี', dept: 'บัญชี' },
  ]);
});

test('the same person twice is found, and two people with one name are not', () => {
  assert.deepEqual(L.repeats(L.guests('1 | A\n1 | B\n2 | A\nC | X\nC | Y\nD\nd')), ['1 B', 'd']);
});

test('the file: headings anywhere, merged rounds, pieces, and what is wrong with it', () => {
  const got = L.fromSheets([
    sheet('Notes', ['hello']),
    sheet(
      'พนักงาน',
      ['รายชื่องานเลี้ยง'],
      [],
      ['ลำดับ', 'แผนก', 'รหัส พนักงาน', 'ชื่อ', 'นามสกุล'],
      ['1', 'บัญชี', '0007', 'สมชาย', 'ใจดี'],
      ['2', 'บัญชี', '0008', '', ''],
      ['3', '', '', 'ตัวอย่าง คนที่ 1', ''],
      ['', '', '', '', ''],
    ),
    sheet(
      'ของ',
      ['รอบ', 'ของรางวัล', 'จํานวน (เว้นไว้ = 1)'], // written with two letters for one
      ['รอบ 1', 'ร่ม', '2'],
      ['', 'หมอน', ''],
      ['๓', 'ทีวี', 'สอง'],
      ['พิเศษ', 'ทอง', '1'],
      ['3', '', '4'],
    ),
  ]);
  assert.deepEqual(got.guests, [{ staff: '0007', name: 'สมชาย ใจดี', dept: 'บัญชี' }]);
  assert.deepEqual(got.prizes, [['ร่ม', 'ร่ม', 'หมอน'], ['ทีวี']]);
  assert.deepEqual(got.notes, [
    ['fileRowNoName', 'พนักงาน', 5],
    ['fileRowCount', 'ของ', 4, 'สอง'],
    ['fileRowNoRound', 'ของ', 5, 'ทอง'],
    ['fileRowNoPrize', 'ของ', 6],
    ['fileGap', '2'],
    ['fileSamples', 1],
  ]);
  for (const n of got.notes) assert.ok(!/undefined|\{\d\}/.test(globalThis.Text.t(...n)), n[0]);
});

test('the file that is downloaded reads back, and its examples never become guests', () => {
  const back = (sheets) => L.fromSheets(sheets.map((s) => sheet(s.name, ...s.rows.map((r) => r.map(String)))));
  for (const lang of ['th', 'en']) {
    globalThis.Text.lang = lang;
    assert.deepEqual(back(L.toSheets([], [[], []])), { guests: null, prizes: null, notes: [['fileSamples', 6]] });
    const guests = L.guests('0001 | A B | IT\nC'),
      prizes = [['x', 'x', 'y', 'x'], ['z']];
    assert.deepEqual(back(L.toSheets(guests, prizes)), { guests, prizes, notes: [] });
  }
});

test('the desk alone learns the staff number and the department', () => {
  const s = party(12, ['sell'], [2]);
  E.act(s, { type: 'add', name: ' New  One ', staff: 'S-77', dept: 'Dept-88' }, seeded(1));
  const p = s.guests[12];
  assert.deepEqual([p.name, p.staff, p.dept, p.here], ['New One', 'S-77', 'Dept-88', true]);
  assert.ok(JSON.stringify(E.desk(s)).includes('S-77'));
  play(s, seeded(2), () => {
    const v = E.view(s);
    for (const x of [v, E.show(v), E.mine(s, 13, v), E.mine(s, 1, v)])
      assert.ok(!/S-77|Dept-88/.test(JSON.stringify(x)), s.phase);
  });
});

test('a guest who said there is no phone is not waited for, until one connects', () => {
  const s = party(3, ['sell'], [1]),
    p = s.guests[0]; // has none yet
  E.act(s, { type: 'here', id: 1, on: true, noPhone: true }, seeded(1));
  assert.ok(p.noPhone);
  E.act(s, { type: 'phone', id: 1, on: 'on' }, seeded(1));
  assert.ok(!p.noPhone);
  E.act(s, { type: 'here', id: 1, on: true, noPhone: true }, seeded(1));
  assert.ok(!p.noPhone, 'the phone is right there');
});

/* Guests bring phones of many ages. The oldest that must work is an iPhone with iOS 15 and Chrome 88, see AGENTS.md.
   Each of these came later, and an older phone drops the whole line without a word */
test('the page for guests uses nothing that an older phone does not know', () => {
  const fs = require('node:fs'),
    path = require('node:path'),
    home = path.join(__dirname, '..'),
    page = fs.readFileSync(path.join(home, 'play.html'), 'utf8'),
    files = [...page.matchAll(/(?:href|src)="([^"]+\.(?:css|js))"/g)].map((m) => m[1]),
    found = [];
  assert.ok(files.length > 20);
  const CSS = [
      [/:has\(/, ':has(). Say it with a class, or with data-has from js/solo.js'],
      [
        /(?<!@supports \(width:)\b1?\d*cq[whib]\b/,
        'container units. Use var(--cw) and var(--ch)',
        /^@supports \(width:1cqw\)/,
      ],
      [/[;{\s](?:translate|rotate|scale):/, 'translate, rotate or scale by itself. Use transform'],
      [/@layer|@container|@scope|&/, 'nesting, layers or container queries'],
    ],
    JS = [
      [/\.at\(/, '.at()'],
      [/Object\.(hasOwn|groupBy)\(/, 'Object.hasOwn or groupBy'],
      [/structuredClone|\.findLast|\.toSorted|\.toReversed|\.toSpliced|randomUUID|AbortSignal/, 'a new function'],
      [/\(\?<[=!]/, 'a look behind in a pattern, which stops the whole file on an iPhone before 16.4'],
    ];
  for (const f of files)
    for (const [i, line] of fs.readFileSync(path.join(home, f), 'utf8').split('\n').entries()) {
      for (const [bad, why, but] of f.endsWith('.css') ? CSS : JS)
        if (bad.test(line) && !(but && but.test(line))) found.push(`${f}:${i + 1} ${why}`);
      const tall = /([a-z-]+):[^;}]*\ddvh/.exec(line);
      if (tall && !new RegExp(tall[1] + ':[^;}]*\\dvh[^;}]*;').test(line))
        found.push(`${f}:${i + 1} dvh without vh before it`);
    }
  assert.deepEqual(found, []);
});

test('no demonstration from an intro that has a prize for everyone in it, also when a guest was added since', () => {
  const s = party(1, ['minority'], [1]);
  next(s, Math.random);
  E.act(s, { type: 'add', name: 'Late' }, Math.random);
  assert.equal(E.desk(s).practice, null);
});

test('dummy prizes: what the host typed stays in both languages, and an empty list means ours', () => {
  const s = party(5, ['sell'], [1]),
    set = (...prizes) => E.act(s, { type: 'dummy', prizes }, Math.random);
  set('Mug|แก้ว', ' | ', '');
  assert.deepEqual(s.dummy, ['Mug|แก้ว']);
  assert.equal(
    E.dummyLines(s.dummy, (x) => x.split('|')[1]),
    'Mug|แก้ว',
  );
  set('');
  assert.equal(s.dummy.length, 3);
  assert.ok(!E.dummyLines(s.dummy, (x) => x.split('|')[1]).includes('|'));
});
