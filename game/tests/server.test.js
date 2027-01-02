/* server/worker.js itself, with made-up lines and a made-up clock. 80 phones on Cloudflare's own program: tests/online.js */
const test = require('node:test'),
  assert = require('node:assert'),
  { cloud, end, breath } = require('./server.js');

/* a party of 6 with two rounds of this game, everyone here, and the host signed in */
async function open(t, game = 'minority') {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 });
  const lines = [],
    events = [], // what was written and what was sent, in order
    begin = await cloud(lines, (d) => events.push({ saved: d.s.phase }));
  let p = await begin();
  const w = { p, lines, events, s: () => p.d.s };
  /* Cloudflare stops a quiet server and starts it again at the next word. Only the lines and what was written stay */
  w.sleep = async () => {
    clearInterval(p.clock);
    clearTimeout(p.later);
    w.p = p = await begin();
  };
  w.line = async (hello) => {
    const x = end({
      got: [],
      send(text) {
        const m = JSON.parse(text);
        x.got.push(m);
        events.push({ sent: m });
      },
      close(code) {
        x.readyState = 2;
        x.code = code;
      },
    });
    lines.push(x);
    x.say = (m) => p.webSocketMessage(x, JSON.stringify(m));
    await x.say(hello);
    while (!x.a) await breath();
    await breath();
    return x;
  };
  w.pass = async (ms) => {
    for (; ms > 0; ms -= 100) {
      t.mock.timers.tick(100);
      await breath();
    }
  };
  w.host = await w.line({ hello: 'host', key: 'key', me: 'host1' });
  await w.host.say({
    a: {
      type: 'setup',
      phones: true,
      guests: ['A', 'B', 'C', 'D', 'E', 'F'],
      rounds: [
        { game, prizes: ['x'] },
        { game, prizes: ['y'] },
      ],
      quiz: { ask: 'Q', unit: 'u', answer: 5 },
    },
  });
  for (const g of p.d.s.guests) await w.host.say({ a: { type: 'here', id: g.id, on: true } });
  w.next = () => w.host.say({ a: { type: 'next', turn: p.d.turn } });
  w.phone = (id, me = 'phone' + id) => w.line({ hello: 'phone', code: p.d.codes[id], me });
  return w;
}
const answers = (x) => x.got.filter((m) => m.ok).map((m) => m.ok);

test('server: a press that comes twice counts once, and is answered twice', async (t) => {
  const w = await open(t);
  for (let i = 0; i < 2; i++) await w.host.say({ a: { type: 'add', name: 'New' }, n: 1 });
  assert.equal(w.s().guests.length, 7);
  await w.host.say({ a: { type: 'add', name: 'Other' }, n: 2 });
  assert.equal(w.s().guests.length, 8);
  // also when it comes again on a new line of the same page
  const again = await w.line({ hello: 'host', key: 'key', me: 'host1' });
  await again.say({ a: { type: 'add', name: 'Other' }, n: 2 });
  assert.equal(w.s().guests.length, 8);
  assert.deepEqual([answers(w.host), answers(again)], [[1, 1, 2], [2]]);
});

test('server: also when the server slept in between', async (t) => {
  const w = await open(t);
  await w.host.say({ a: { type: 'add', name: 'New' }, n: 1 });
  for (const x of w.lines) x.readyState = 3; // and no line is left either
  await w.sleep();
  const again = await w.line({ hello: 'host', key: 'key', me: 'host1' });
  await again.say({ a: { type: 'add', name: 'New' }, n: 1 });
  assert.equal(w.s().guests.length, 7);
  await again.say({ a: { type: 'add', name: 'Other' }, n: 2 });
  assert.equal(w.s().guests.length, 8);
});

test('server: a press for another question is answered, and does not count', async (t) => {
  const w = await open(t),
    a = await w.phone(1);
  await w.next();
  await w.next();
  assert.equal(w.s().phase, 'pick');
  const { turn } = a.got.findLast((m) => m.turn);
  assert.equal(turn, w.p.d.turn);
  await a.say({ a: { type: 'pick', choice: 1, turn: turn - 1 }, n: 1 });
  assert.equal(w.s().g.picks[1], undefined);
  await a.say({ a: { type: 'pick', choice: 1, turn }, n: 2 });
  assert.equal(w.s().g.picks[1], 1);
  assert.deepEqual(answers(a), [1, 2]);
});

test('server: the same page on a new line takes the place of the old one, and the guest was never gone', async (t) => {
  const w = await open(t),
    a = await w.phone(1),
    other = await w.phone(1, 'tablet'); // a second device with the same code stays
  const b = await w.phone(1);
  assert.equal(a.code, 4000);
  a.readyState = 3;
  w.p.webSocketClose(a, 4000);
  await w.pass(8000);
  assert.equal(w.s().guests[0].phone, 'on');
  assert.deepEqual([other.readyState, b.readyState], [1, 1]);
});

test('server: a phone that is silent for long is let go, and one that asks is not', async (t) => {
  const w = await open(t),
    dead = await w.phone(1),
    good = await w.phone(2);
  for (let i = 0; i < 8; i++) {
    await w.pass(10000);
    good.pinged = new Date();
  }
  await w.phone(3); // somebody joins, a good moment to look
  await w.pass(6000);
  assert.deepEqual(
    w.s().guests.slice(0, 3).map((g) => g.phone), // prettier-ignore
    ['off', 'on', 'on'],
  );
  assert.equal(dead.code, 4002);
});

test('server: what the clock settles is written down before anybody is told', async (t) => {
  const w = await open(t);
  for (let id = 1; id <= 6; id++) await w.phone(id);
  await w.next();
  await w.next();
  await w.pass(1000);
  w.events.length = 0;
  await w.pass(20000);
  assert.equal(w.s().phase, 'reveal');
  const phase = (m) => (m.v || (m.d && m.d.view) || {}).phase,
    saved = w.events.findIndex((e) => e.saved === 'reveal'),
    told = w.events.findIndex((e) => e.sent && phase(e.sent) === 'reveal');
  assert.ok(saved >= 0 && told >= 0 && saved < told, `written ${saved}, told ${told}`);
});

test('server: a press that comes back while the host holds the game counts', async (t) => {
  for (const [game, wait, a, done] of [
    ['minority', 1000, { type: 'pick', choice: 1 }, (g) => g.picks[1] === 1],
    ['guess', 1000, { type: 'guess', n: 7 }, (g) => g.guess[1].n === 7],
    ['sell', 9000, { type: 'sell' }, (g) => !!g.sold[1]],
    ['stop', 9000, { type: 'stop', ms: 8500 }, (g) => g.stops[1] === 8500], // its clock went on while the game stood still
  ]) {
    t.mock.timers.reset();
    const w = await open(t, game);
    await w.phone(1);
    await w.next();
    await w.next();
    await w.pass(wait);
    if (game === 'stop') w.s().g.target = 9000;
    await w.host.say({ a: { type: 'pause' } });
    await w.pass(3000);
    const again = await w.phone(1);
    await again.say({ a: { ...a, turn: w.p.d.turn }, n: 1 });
    assert.ok(done(w.s().g), game);
    w.p.d = null;
  }
});

test('server: on a new line a sale has the price that the phone showed when it was pressed', async (t) => {
  const w = await open(t, 'sell'),
    old = await w.phone(1),
    good = await w.phone(2);
  await w.next();
  await w.next();
  await w.pass(14000);
  const sale = (beat) => ({ a: { type: 'sell', beat, turn: w.p.d.turn }, n: 1 }),
    beat = w.p.d.s.g.path.length && Math.floor((w.s().t - w.s().g.openAt) / 250);
  assert.ok(beat > 25);
  old.readyState = 3;
  const again = await w.phone(1);
  await again.say(sale(beat - 16)); // four seconds ago
  assert.equal(w.s().g.sold[1].p, w.s().g.path[beat - 16]);
  // a phone whose line was never gone cannot choose an older price
  await w.pass(4000);
  const now = Math.floor((w.s().t - w.s().g.openAt) / 250);
  await good.say(sale(now - 16));
  assert.equal(w.s().g.sold[2].p, w.s().g.path[now - 3]);
});

test('server: the same when it is a press that finds the time to be up', async (t) => {
  const w = await open(t);
  for (let id = 1; id <= 6; id++) await w.phone(id);
  await w.next();
  await w.next();
  const a = w.lines.at(-1);
  while (w.s().g.endsAt - w.s().t > 100) await w.pass(100);
  w.events.length = 0;
  Date.now = (
    (now) => () =>
      now() + 150
  )(Date.now); // the next beat is late, and the press comes first
  await a.say({ a: { type: 'pick', choice: 1, turn: w.p.d.turn }, n: 1 });
  assert.equal(w.s().phase, 'reveal');
  const told = () => w.events.findIndex((e) => e.sent && ((e.sent.v || (e.sent.d && e.sent.d.view) || {}).phase) === 'reveal'), // prettier-ignore
    saved = () => w.events.findIndex((e) => e.saved === 'reveal');
  await w.pass(300);
  assert.ok(saved() >= 0 && told() >= 0 && saved() < told(), `written ${saved()}, told ${told()}`);
  assert.ok(w.lines.slice(1).every((x) => x.got.some((m) => m.v && m.v.phase === 'reveal')), 'everyone hears of it'); // prettier-ignore
});

test('server: a typed staff number tells whose it is, and only once that guest is here', async (t) => {
  const w = await open(t);
  await w.host.say({ a: { type: 'add', name: 'Real', staff: '0042', dept: 'IT' } });
  const ask = async (code) => {
    const got = [],
      x = end({ send: (m) => got.push(JSON.parse(m)), close: (c) => (x.code = c) });
    w.lines.push(x);
    const said = w.p.webSocketMessage(x, JSON.stringify({ hello: 'who', code }));
    await w.pass(1000);
    await said;
    w.lines.pop();
    assert.equal(got.length, 1);
    assert.ok(x.code && !x.a, 'it only asked: the line is closed and nobody has joined');
    return got[0];
  };
  const code = w.p.d.codes[7];
  assert.deepEqual(await ask('42'), { who: 'Real', code, used: false });
  assert.deepEqual(await ask(w.p.d.codes[1].toLowerCase()), { who: 'A', code: w.p.d.codes[1], used: false });
  assert.deepEqual(await ask('43'), { no: 'code' });
  assert.deepEqual(await ask({}), { no: 'code' });
  assert.equal(w.s().guests[6].phone, 'none');
  await w.phone(7);
  assert.equal((await ask('0042')).used, true);
  await w.host.say({ a: { type: 'here', id: 7, on: false } });
  assert.deepEqual(await ask('0042'), { no: 'away' });
  // nobody can read the whole list this way
  w.p.asks.n = 1000;
  assert.deepEqual(await ask('0042'), { no: 'busy' });
  await w.pass(60000);
  assert.deepEqual(await ask('0042'), { no: 'away' });
});

test('server: a robot can do nothing once one guest is real', async (t) => {
  const w = await open(t),
    as = () => JSON.stringify(w.p.d),
    before = as(),
    guests = Array.from({ length: 6 }, (_, i) => 'แขก ' + (i + 1)),
    setup = { type: 'setup', guests, rounds: [{ game: 'minority', prizes: ['x'] }] },
    robot = (a) => w.host.say({ a: { ...a, robot: true } });
  for (const a of [
    { type: 'erase', word: 'RESET' },
    { type: 'again', word: 'RESET' },
    setup,
    { type: 'here', id: 1, on: false },
    { type: 'next', turn: w.p.d.turn },
  ]) {
    await robot(a);
    assert.equal(as(), before, a.type);
  }
  // with made-up guests it plays, until somebody real is added
  await w.host.say({ a: setup });
  await robot({ type: 'here', id: 1, on: true });
  assert.ok(w.s().guests[0].here);
  await w.host.say({ a: { type: 'add', name: 'G' } });
  await robot({ type: 'erase', word: 'RESET' });
  assert.ok(w.p.d);
  assert.equal(w.s().guests.length, 7);
});

test('server: the order of demonstrations and their prizes stay when the draw starts over, and the door cannot change them', async (t) => {
  const w = await open(t),
    door = await w.line({ hello: 'checkin', key: 'key', me: 'door' });
  await door.say({ a: { type: 'plan', round: 0, demo: true } });
  await door.say({ a: { type: 'dummy', prizes: ['Mine'] } });
  assert.equal(w.s().rounds[0].demo, false);
  await w.host.say({ a: { type: 'plan', round: 1, demo: true } });
  await w.host.say({ a: { type: 'plan', round: 9, demo: true } });
  await w.host.say({ a: { type: 'dummy', prizes: [' Air ', '', 7] } });
  await w.host.say({ a: { type: 'again', word: 'RESET' } });
  assert.deepEqual(
    w.s().rounds.map((r) => r.demo),
    [false, true],
  );
  assert.deepEqual(w.s().dummy, ['Air', '7']);
});

test('server: a phone is told what changed, an older page everything, and both know the same', async (t) => {
  const w = await open(t, 'sell'),
    { whole } = globalThis.Line,
    old = await w.phone(1),
    now = await w.line({ hello: 'phone', code: w.p.d.codes[1], me: 'new', parts: 2 }),
    plain = ({ turn, m, v }) => JSON.parse(JSON.stringify({ turn, m: { ...m, v: { ...m.v, left: 0 } }, v })); // its clock runs by itself
  await w.next();
  await w.next();
  await w.pass(12000);
  assert.equal(w.s().phase, 'trade');
  assert.ok(!old.got.some((m) => m.part));
  const pieces = now.got.filter((m) => m.part);
  assert.ok(pieces.length > 20);
  assert.ok(pieces.filter((m) => globalThis.Line.timed(m)).length <= 5, 'the time only now and then');
  const last = now.got.reduce((was, m) => whole(was, m), null);
  assert.deepEqual(plain(last), plain(old.got[old.got.length - 1]));
  assert.ok(last.v.chart.length > 20);
  // the server starts again and remembers nobody: the next word is a whole one
  const n = now.got.length;
  await w.sleep();
  await w.pass(6000);
  assert.ok(now.got.length > n && !now.got[n].part);
});

test('server: when everybody joins in one moment the desk is told once or twice, and ends up right', async (t) => {
  const w = await open(t);
  await w.pass(1000);
  const n = w.host.got.length;
  await Promise.all([1, 2, 3, 4, 5, 6].map((id) => w.phone(id)));
  await w.pass(300);
  assert.ok(w.host.got.length - n <= 2, String(w.host.got.length - n));
  assert.ok(w.host.got[w.host.got.length - 1].d.guests.every((p) => p.phone === 'on'));
});

test('server: the desk hears of a press that comes while the game is held', async (t) => {
  const w = await open(t),
    a = await w.phone(1),
    b = await w.phone(2);
  await w.next();
  await w.next();
  await w.host.say({ a: { type: 'pause' } });
  await w.pass(1000);
  await a.say({ a: { type: 'pick', choice: 1, turn: w.p.d.turn }, n: 1 });
  await w.pass(300);
  const last = (x) => x.got.filter((m) => !m.ok).pop();
  assert.deepEqual(last(w.host).d.g.picks, { 1: 1 });
  assert.equal(last(b).v.acted, 1);
});

test('server: a message that could not be sent is made up for by the next one', async (t) => {
  const w = await open(t),
    x = await w.line({ hello: 'phone', code: w.p.d.codes[1], me: 'new', parts: 2 }),
    { send } = x;
  await w.next();
  await w.next();
  await w.pass(1000);
  x.send = () => {
    throw new Error('closed');
  };
  await w.host.say({ a: { type: 'pause' } });
  x.send = send;
  await w.host.say({ a: { type: 'more' } });
  const m = x.got[x.got.length - 1];
  assert.ok(!m.part);
  assert.equal(m.m.v.paused, true);
});

test('server: the desk, the big screen and the door are told what changed, and know what an older page knows', async (t) => {
  const w = await open(t, 'sell'),
    { whole } = globalThis.Line,
    pages = {};
  for (const hello of ['host', 'screen', 'checkin'])
    pages[hello] = [
      await w.line({ hello, key: 'key', me: hello + 'New', parts: 2 }),
      await w.line({ hello, key: 'key', me: hello + 'Old' }),
    ];
  const same = (why) => {
    for (const [k, [now, old]] of Object.entries(pages)) {
      assert.ok(!old.got.some((m) => m.part), k);
      assert.deepEqual(now.got.reduce(whole, null), old.got[old.got.length - 1], `${k}, ${why}`);
    }
  };
  await w.phone(1);
  await w.pass(300);
  same('a phone joined');
  await w.next();
  await w.next();
  await w.pass(12000);
  assert.equal(w.s().phase, 'trade');
  same('a game runs');
  for (const k of ['host', 'screen']) {
    const [now, old] = pages[k].map((x) => x.got.slice(-20).reduce((n, m) => n + JSON.stringify(m).length, 0));
    assert.ok(now * 5 < old, `${k}: ${now} of ${old}`);
  }
  await w.host.say({ a: { type: 'pause' } });
  await w.pass(500);
  same('held');
  // a word that did not go out is made up for
  const [desk] = pages.host,
    { send } = desk;
  desk.send = () => {
    throw new Error('gone');
  };
  await w.host.say({ a: { type: 'more' } });
  desk.send = send;
  await w.host.say({ a: { type: 'pause' } });
  await w.pass(500);
  assert.ok(!desk.got[desk.got.length - 1].empty);
  same('after a failed word');
  await w.sleep();
  await w.pass(6000);
  same('the server started again');
});

test('server: how many have pressed is told twice a second, and is right when the time stands still', async (t) => {
  const w = await open(t),
    a = await w.phone(1),
    others = await Promise.all([2, 3, 4, 5].map((id) => w.phone(id)));
  await w.next();
  await w.next();
  await w.pass(1000);
  const n = a.got.length,
    acted = () => a.got.filter((m) => m.v && !m.ok).pop().v.acted;
  for (const x of others) {
    await x.say({ a: { type: 'pick', choice: 1, turn: w.p.d.turn }, n: 1 });
    await w.pass(200);
  }
  assert.ok(a.got.length - n <= 3, `${a.got.length - n} words in 0.8 s`);
  await w.pass(600);
  assert.equal(acted(), 4);
  await a.say({ a: { type: 'pick', choice: 0, turn: w.p.d.turn }, n: 1 });
  await w.host.say({ a: { type: 'pause' } });
  await w.pass(300);
  assert.equal(acted(), 5);
});

test('server: a phone is told only the name that is new', async (t) => {
  const w = await open(t),
    x = await w.line({ hello: 'phone', code: w.p.d.codes[1], me: 'new', parts: 2 }),
    n = x.got.length;
  await w.host.say({ a: { type: 'add', name: 'Zoe', staff: '' } });
  await w.pass(300);
  const id = w.s().guests.find((p) => p.name === 'Zoe').id;
  await w.host.say({ a: { type: 'here', id, on: true } });
  await w.pass(300);
  assert.ok(!x.got.slice(n).some((m) => m.names));
  assert.equal(x.got.reduce(globalThis.Line.whole, null).names[id], 'Zoe');
});
