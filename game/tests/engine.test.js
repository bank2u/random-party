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
          if (!['winners', 'offer', 'settled'].includes(s.phase)) assert.equal(x.winners, undefined);
          else x.winners.forEach((w, i) => assert.equal(w.prize === null, i >= s.g.shown));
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

test('keep or risk: a risker goes back in and someone else gets the prize', () => {
  for (const game of E.GAMES) {
    const rng = seeded(8),
      s = party(40, [game, game], [4, 4]);
    play(s, rng, null, () => s.phase === 'offer');
    const id = s.g.winners[0].id;
    E.act(s, { type: 'answer', id, risk: true }, rng);
    next(s, rng);
    assert.equal(E.guest(s, id).won, null);
    assert.equal(won(s).length, 4);
    next(s, rng);
    assert.ok(s.g.pool.includes(id));
  }
});

test('a practice is the whole game and changes nothing', () => {
  for (const game of E.GAMES)
    for (let seed = 1; seed <= 10; seed++) {
      const rng = seeded(seed),
        s = party(40, [game, game], [4, 4]),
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
        },
        () => s.phase === 'intro',
      );
      // two at least: Odd ones in can end with its first question
      assert.ok(seen.size >= 2 && !seen.has('winners'), [...seen].join());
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

test('no practice when there is a prize for everyone', () => {
  const s = party(4, ['sell'], [5]);
  next(s, Math.random);
  assert.equal(E.desk(s).practice, null);
  assert.equal(E.act(s, { type: 'next', demo: true }, Math.random), false);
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

test('pause stops the clock and the phones, and the clock runs only when something moves', () => {
  const rng = seeded(8),
    s = party(40, ['minority'], [4]);
  assert.equal(E.moving(s), false);
  start(s, rng);
  assert.equal(E.moving(s), true);
  E.act(s, { type: 'pause' }, rng);
  assert.equal(E.moving(s), false);
  E.tick(s, 60000, rng);
  assert.equal(s.phase, 'pick');
  assert.equal(E.act(s, { type: 'pick', id: 2, choice: 1 }, rng), false);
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
  const shared = ['engine', 'screen', 'solo', 'host', 'coach', 'main', 'live', 'fx', 'cast'].map((f) => `js/${f}.js`);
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
    shared = ['engine', 'screen', 'solo', 'host', 'setup', 'coach', 'main', 'live'].map((f) => `js/${f}.js`),
    code = [...own, ...shared, 'index.html', 'play.html', 'host.html', 'screen.html'].map(read).join('\n');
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
  for (const k of ['round', 'lock', 'winners', 'open', 'offer', 'settle', 'end']) used.add('do_' + k);
  for (const k of ['lobby', 'intro', 'winners', 'slow', 'offer', 'settled', 'end'])
    used.add('say_' + k).add('tip_' + k);
  for (const k of ['all', 'todo', 'lost']) used.add('filter_' + k);
  for (const k of ['on', 'off', 'none']) used.add('signal_' + k);
  for (const k of ['screen', 'phones']) used.add('mode_' + k).add(`mode_${k}How`);
  for (const k of ['guests', 'prizes', 'history']) used.add(k); // the tabs of the desk
  assert.deepEqual(
    Object.keys(W).filter((k) => !used.has(k)),
    [],
  );
});
