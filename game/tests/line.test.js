const test = require('node:test'),
  assert = require('node:assert');
const { seeded } = require('./load.js');
require('../js/line.js');

/* A made-up world: a clock, and a server behind a line that can be slow, dead without a word, or cut.
   dead: nothing gets through the lines that are open now. shut: new ones do not open either.
   As in a browser, one line opens at a time: the next waits until the one before it is open or closed. */
function world({ lag = 50, busy = true, keep, code = 'ABC' } = {}) {
  const w = {
      t: 1e6,
      lag,
      shut: false,
      refuse: false,
      lines: [],
      got: [],
      said: [],
      news: 0,
      cred: code,
      busy,
      todo: [],
      done: [],
    },
    seen = new Map(); // the server counts a press of a page once, as server/worker.js does
  const later = (ms, f) => w.todo.push({ at: w.t + ms, f });
  function knock() {
    const s = w.lines.find((x) => !x.readyState);
    if (!s || s.knocked) return;
    s.knocked = true;
    if (w.cut) return later(10, () => ((s.readyState = 3), knock(), s.onclose && s.onclose({ code: 1006 })));
    s.dead = w.shut;
    later(w.lag * 3, () => {
      if (s.dead || s.readyState) return;
      s.readyState = 1;
      knock();
      if (s.onopen) s.onopen();
    });
  }
  function socket() {
    const s = { readyState: 0, dead: false };
    w.lines.push(s);
    const reply = (m) => later(w.lag, () => !s.dead && s.readyState === 1 && s.onmessage && s.onmessage({ data: m }));
    s.push = () => reply('{"m":1}');
    s.send = (text) => {
      assert.equal(s.readyState, 1, 'said something on a line that is not open');
      later(w.lag, () => {
        if (s.dead || s.readyState !== 1) return;
        if (text === 'ping') return reply('pong');
        const m = JSON.parse(text);
        if (m.hello) {
          s.me = m.me;
          return w.refuse ? reply('{"no":"code"}') : s.push();
        }
        if (m.n > (seen.get(s.me) || 0)) {
          seen.set(s.me, m.n);
          w.got.push(m.a);
        }
        reply(`{"ok":${m.n}}`);
      });
    };
    s.close = () => {
      s.readyState = 3;
      knock();
    };
    knock();
    return s;
  }
  w.line = globalThis.Line.make({
    socket,
    hello: () => w.cred && { hello: 'phone', code: w.cred },
    news: () => (w.news = w.t),
    refused(why) {
      w.refused = why;
      w.cred = null;
      w.line.stop();
    },
    trouble: (k) => w.said.push(k),
    busy: () => w.busy,
    keep: keep && (() => keep),
    now: () => w.t,
    rand: () => 0.5,
  });
  /* time goes by. asleep: the page does not run, but the network does */
  w.pass = (ms, asleep) => {
    for (const end = w.t + ms; w.t < end; ) {
      w.t += 10;
      const now = w.todo.filter((x) => x.at <= w.t);
      w.todo = w.todo.filter((x) => x.at > w.t);
      for (const x of now) x.f();
      if (!asleep && w.t % 250 === 0) w.line.tick();
    }
  };
  w.kill = () => w.lines.forEach((s) => (s.dead = true));
  w.press = (a) => w.line.send(a, () => w.done.push(a));
  /* how long until the server is heard again */
  w.back = (most = 60000) => {
    const from = w.t;
    w.news = 0;
    while (!w.news && w.t - from < most) w.pass(10);
    return w.news ? w.t - from : Infinity;
  };
  w.line.start();
  w.pass(1000);
  assert.ok(w.news);
  return w;
}

test('line: one that dies without a word is replaced within 5 seconds while a game runs', () => {
  const w = world();
  w.pass(3000);
  w.kill();
  const ms = w.back();
  assert.ok(ms < 5000, ms + ' ms');
});

test('line: after a press it takes less than 3 seconds, and the press arrives once', () => {
  const w = world();
  w.kill();
  w.press('sell');
  const ms = w.back();
  assert.ok(ms < 3000, ms + ' ms');
  w.pass(1000);
  assert.deepEqual([w.got, w.done], [['sell'], ['sell']]);
});

test('line: a press whose answer got lost is sent again and still counts once', () => {
  const w = world();
  w.press('pause');
  w.pass(60); // it is there, and the line dies before the answer is back
  assert.deepEqual(w.got, ['pause']);
  w.kill();
  w.pass(6000);
  assert.deepEqual([w.got, w.done], [['pause'], ['pause']]);
});

test('line: presses without a line wait for it, in order, but not for ever', () => {
  const w = world({ keep: 10000 });
  w.kill();
  w.shut = true;
  w.press('old');
  w.pass(8000);
  w.press('a');
  w.press('b');
  w.pass(4000);
  assert.deepEqual([w.got, w.done], [[], ['old']]);
  w.shut = false;
  w.back();
  w.pass(500);
  assert.deepEqual(
    [w.got, w.done],
    [
      ['a', 'b'],
      ['old', 'a', 'b'],
    ],
  );
});

test('line: a phone that wakes up gets a new line at once', () => {
  const w = world({ busy: false });
  w.pass(5000);
  w.kill();
  w.pass(60000, true);
  w.line.wake();
  const ms = w.back();
  assert.ok(ms < 500, ms + ' ms');
});

test('line: looking away for a moment keeps the line, if it lives', () => {
  const w = world({ busy: false });
  for (let i = 0; i < 5; i++) {
    w.pass(2000, true);
    w.line.wake();
    w.pass(2000);
  }
  assert.equal(w.lines.length, 1);
  w.line.wake(true); // another network: the old line belongs to the old one
  w.line.wake();
  w.line.wake(true);
  w.pass(1000);
  assert.equal(w.lines.length, 2, 'one new line, although the browser says it in three ways');
});

test('line: a network that is slow but works is left alone after it is known', () => {
  for (const lag of [500, 1200, 2000]) {
    const w = world();
    w.lag = lag;
    w.pass(60000);
    const n = w.lines.length;
    for (let i = 0; i < 10; i++) {
      w.press(i);
      w.pass(9000);
    }
    assert.ok(n <= 5, `${n} lines until it knew ${2 * lag} ms`);
    assert.ok(w.lines.length <= n + 1, `${w.lines.length - n} more at ${2 * lag} ms there and back`);
    if (lag === 500) assert.deepEqual(w.said, []);
    assert.deepEqual(w.got, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  }
});

test('line: a first line on a slow network gets the time it needs', () => {
  const w = world();
  w.kill();
  w.lag = 1500; // five ways: 7.5 seconds until the first word
  assert.ok(w.back(40000) < 30000);
});

test('line: when the network is away for a minute, it is back soon after, and does not hammer', () => {
  const w = world();
  w.kill();
  w.shut = true;
  w.pass(60000);
  assert.ok(w.lines.length < 30, w.lines.length + ' tries');
  w.shut = false;
  const ms = w.back();
  assert.ok(ms < 6500, ms + ' ms');
  // and at once when the browser says so
  w.kill();
  w.shut = true;
  w.pass(30000);
  w.shut = false;
  w.line.wake(true);
  assert.ok(w.back() < 500);
});

test('line: a quick return is not worth a word, a long one is', () => {
  const w = world();
  w.lines[0].onclose({ code: 1006 });
  w.pass(2000);
  assert.deepEqual(w.said, []);
  w.kill();
  w.shut = true;
  w.pass(8000);
  assert.deepEqual(w.said, ['offline']);
  w.shut = false;
  w.pass(20000);
  assert.deepEqual(w.said, ['offline', '']);
});

test('line: a wrong code ends it, and it does not try again', () => {
  const w = world();
  w.refuse = true;
  w.press('x');
  w.lines[0].onclose({ code: 1006 });
  w.pass(3000);
  assert.equal(w.refused, 'code');
  const n = w.lines.length;
  w.pass(60000);
  w.line.wake(true);
  assert.equal(w.lines.length, n);
  assert.equal(w.press('y'), false);
});

test('line: a clock that is set back or forward does no harm', () => {
  const w = world();
  w.t -= 3600000;
  w.todo.forEach((x) => (x.at -= 3600000));
  w.pass(5000);
  w.press('a');
  w.kill();
  assert.ok(w.back() < 5000);
  w.pass(1000);
  assert.deepEqual(w.got, ['a']);
});

test('line: in a quiet evening it says little', () => {
  const w = world({ busy: false });
  let pings = 0;
  const s = w.lines[0],
    { send } = s;
  s.send = (x) => {
    if (x === 'ping') pings++;
    send(x);
  };
  w.pass(600000);
  assert.equal(w.lines.length, 1);
  assert.ok(pings >= 100 && pings <= 120, pings + ' in ten minutes');
});

test('line: a phone on a very slow network still gets in', () => {
  const w = world();
  w.line.stop();
  w.lag = 2700; // eight seconds only to open
  w.news = 0;
  w.line.start();
  assert.ok(w.back(90000) < 40000);
});

test('line: when the old line is silent and new ones are refused, there is a pause between the tries', () => {
  const w = world();
  w.kill();
  w.cut = true; // every new line is closed at once
  const n = w.lines.length;
  w.pass(60000);
  assert.ok(w.lines.length - n < 45, `${w.lines.length - n} tries in a minute`);
  w.cut = false;
  assert.ok(w.back() < 6500);
});

test('line: a server that refuses all evening is asked less and less, and at once when somebody touches the phone', () => {
  const w = world();
  w.kill();
  w.cut = true;
  w.pass(5 * 60000);
  const n = w.lines.length;
  w.pass(30 * 60000);
  const tries = w.lines.length - n;
  assert.ok(tries > 90 && tries < 160, `${tries} tries in half an hour`);
  w.cut = false;
  w.line.touch();
  assert.ok(w.back() < 1500);
  // and the next time it begins with short pauses again
  w.pass(10000);
  w.kill();
  assert.ok(w.back() < 6500);
});

test('line: tapping the phone does not stop a slow line from opening', () => {
  const w = world();
  w.kill();
  w.lag = 450; // a line needs 1.3 s to open, as on a slow network
  w.lines[0].onclose({ code: 1006 });
  w.cut = true;
  w.pass(60000);
  w.cut = false;
  const from = w.t;
  w.news = 0;
  while (!w.news && w.t - from < 60000) {
    w.line.touch();
    w.pass(400);
  }
  assert.ok(w.t - from < 15000, `${w.t - from} ms`);
  // and on a line that is well it does nothing
  const n = w.lines.length;
  for (let i = 0; i < 20; i++) {
    w.line.touch();
    w.pass(300);
  }
  assert.equal(w.lines.length, n);
});

test('line: the tenth time that it dies is noticed as fast as the first', () => {
  const w = world({ busy: false });
  for (let i = 0; i < 10; i++) {
    w.pass(3000);
    w.kill();
    const ms = w.back();
    assert.ok(ms < 5000, `${ms} ms, time ${i + 1}`);
  }
});

test('line: a message in pieces is the whole message, whatever changes', () => {
  const { cut, changes, whole } = globalThis.Line,
    rand = seeded(3),
    some = (list) => list[Math.floor(rand() * list.length)],
    value = () =>
      some([
        0,
        1,
        12,
        null,
        true,
        '',
        'ก"\\,]',
        [],
        [1],
        [1, 2],
        [1, 25],
        [12],
        ['a,b'],
        [[1], [2]],
        { a: [1] },
        undefined,
      ]),
    thing = () => Object.fromEntries(['a', 'b', 'c', 'list', '7'].map((k) => [k, value()])),
    plain = (x) => JSON.parse(JSON.stringify(x)),
    send = (a, b) => {
      const text = changes(cut(a), cut(b));
      return text ? JSON.parse(text) : undefined;
    };
  let now = plain({ turn: 1, m: { ...thing(), v: thing() }, v: thing() });
  for (let i = 0; i < 3000; i++) {
    const next = plain({ turn: 1, m: { ...thing(), v: thing() }, v: thing() });
    if (i % 3) next.v.list = [...(Array.isArray(now.v.list) ? now.v.list : []), i]; // a list that grows, as a chart does
    const { v: own, ...m } = now.m,
      { v: own2, ...m2 } = next.m,
      known = whole(now, { part: 1, turn: 1, m: send(m, m2), own: send(own, own2), v: send(now.v, next.v) });
    assert.deepEqual(plain(known), next);
    now = next;
  }
  // the other way, which looks inside: for the desk, the big screen, the door and the names
  const { differ } = globalThis.Line,
    deep = (n) =>
      n && rand() < 0.6
        ? some([
            () => Array.from({ length: Math.floor(rand() * 4) }, () => deep(n - 1)),
            () => Object.fromEntries(['a', 'b', '7', 'n'].filter(() => rand() < 0.7).map((k) => [k, deep(n - 1)])),
          ])()
        : value();
  let was = plain({ x: deep(3) });
  for (let i = 0; i < 6000; i++) {
    const next = plain({ ...(i % 5 ? was : {}), x: deep(3), ['k' + (i % 4)]: deep(2) }),
      d = differ(was, next),
      before = JSON.stringify(was);
    const known = d === undefined ? was : whole(was, { part: 1, by: JSON.parse(JSON.stringify(d)) });
    assert.deepEqual(known, next);
    assert.equal(JSON.stringify(was), before, 'what the page holds is not written into');
    was = next;
  }
  const long = Array.from({ length: 100 }, (_, i) => i);
  assert.equal(changes(cut({ x: long }), cut({ x: [...long, 7] })), '{"add":{"x":[7]}}', 'only the end of a list');
  assert.equal(
    JSON.stringify(differ({ x: long, y: { a: 1, b: 2 } }, { x: [...long, 7], y: { a: 1 } })),
    '{"x":{"100":[7]},"y":{"b":0}}',
  );
});
