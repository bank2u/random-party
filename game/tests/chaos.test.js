/* Whole evenings on a bad network: the real js/line.js and the real server/worker.js, with made-up lines and a made-up clock.
   Lines die without a word, phones sleep and lose the wifi, the network is slow, and now and then the server starts again.
   Whatever happens: no press counts twice, none that had time to arrive is lost, and everyone ends up seeing the same.
   More evenings: CHAOS=200 node --test game/tests/chaos.test.js */
const test = require('node:test'),
  assert = require('node:assert'),
  { cloud, end, breath } = require('./server.js'),
  { E, seeded } = require('./load.js');
require('../js/line.js');
const STEP = 50,
  PEOPLE = 24,
  HEALS = (lag) => 6500 + 9 * lag; // a line that dies is back within this time, when there is a network: we notice, open, join, press again
const QUIET = ['lobby', 'intro', 'winners', 'settled', 'end'];

async function evening(t, seed) {
  const rand = seeded(seed),
    lines = [],
    begin = await cloud(lines, () => writes++),
    count = { arrived: 0, late: 0, deaths: 0, restarts: 0, seen: 0, parts: 0, host: 0, screen: 0, checkin: 0 },
    came = new Set(), // the presses that reached the server
    did = [], // the ones that changed something, once for each time
    presses = []; // and those that were made
  let p,
    writes = 0;
  const serve = async () => {
    p = await begin();
    const { does } = p;
    p.does = (at, a, ws) => {
      const was = writes,
        done = does.call(p, at, a, ws);
      came.add(a.uid);
      if (writes > was) did.push(a.uid);
      return done;
    };
    /* whatever was sent in pieces, each phone knows exactly what a whole message would have told it. Its clock runs by itself */
    const { push } = p,
      still = (m, v) => JSON.stringify([{ ...m, v: { ...m.v, left: 0, ran: 0 } }, v && { ...v, acted: 0 }]), // how many pressed is told a little later
      sorted = (x) =>
        x && typeof x === 'object' && !Array.isArray(x)
          ? Object.fromEntries(
              Object.entries(x)
                .sort()
                .map(([k, y]) => [k, sorted(y)]),
            )
          : Array.isArray(x)
            ? x.map(sorted)
            : x;
    p.push = (all, only) => {
      push.call(p, all, only);
      const v = p.d && E.view(p.d.s);
      for (const ws of only ? [only] : lines) {
        const { role, code } = ws.a || {};
        if (ws.readyState !== 1) continue;
        if ((role === 'host' || role === 'screen' || role === 'checkin') && p.d && (all || role === 'screen')) {
          const real = {
            host: () => ({ d: E.desk(p.d.s), codes: p.d.codes, turn: p.d.turn }),
            screen: () => ({ v, turn: p.d.turn }),
            checkin: () => p.door(),
          }[role]();
          assert.equal(
            JSON.stringify(sorted(ws.knows)),
            JSON.stringify(sorted(JSON.parse(JSON.stringify(real)))),
            `seed ${seed}: the ${role} knows something else`,
          );
          count[role]++;
        }
        if (role !== 'phone' || !p.idOf(code)) continue;
        if (p.d.s.phones)
          assert.deepEqual(
            ws.knows.names,
            JSON.parse(JSON.stringify(v.names)),
            `seed ${seed}: a phone knows other names`,
          );
        const { turn, m, v: stage } = ws.knows,
          key = (x) => (x ? Object.fromEntries(Object.entries(x).sort()) : x),
          text = (m, v) => still({ ...key(m), v: key(m.v) }, key(v)),
          real = JSON.parse(
            JSON.stringify({ m: E.mine(p.d.s, p.idOf(code), v), v: p.d.s.phones ? E.show(v) : undefined }),
          );
        count.seen++;
        if (real.m.v.left != null && !real.m.v.paused)
          assert.ok(
            Math.abs(Math.max(0, m.v.left - (Date.now() - ws.set)) - real.m.v.left) < 400,
            `seed ${seed}: the clock of a phone is wrong: ${m.v.left} ${Date.now() - ws.set} ${real.m.v.left}`,
          );
        assert.equal(turn, p.d.turn);
        assert.equal(text(m, stage), text(real.m, real.v), `seed ${seed}: a phone knows something else`);
      }
    };
  };
  await serve();
  const now = () => Date.now(),
    chance = (x) => rand() < x;

  /* a page: its network, its line, and a person who presses */
  const page = (hello, person) => {
    const c = { net: true, lag: 20 + rand() * 60, last: null, owes: new Set(), said: '', bad: [], slowest: 80 };
    c.line = globalThis.Line.make({
      rand,
      now,
      keep: () => (hello.hello === 'phone' ? 60000 : 10000), // as js/live.js says
      hello: () => hello,
      refused: (why) => assert.fail('refused: ' + why),
      trouble: (k) => (c.said = k),
      busy: () => !!c.last && !QUIET.includes(c.phase()),
      news(said) {
        const m = (c.last = globalThis.Line.whole(c.last, said));
        person(c, m);
      },
      socket() {
        // what is sent on one line arrives in the same order, however slow the network becomes
        const way = () => {
          let last = 0;
          return (f) => {
            last = Math.max(last, now() + c.lag);
            setTimeout(f, last - now());
          };
        };
        const l = { alive: true },
          there = way(),
          home = way(),
          mine = {
            send(x) {
              there(() => {
                if (!l.alive || server.readyState !== 1) return;
                if (x === 'ping') {
                  server.pinged = new Date();
                  return back(() => mine.onmessage && mine.onmessage({ data: 'pong' }));
                }
                p.webSocketMessage(server, x);
              });
            },
            close() {
              if (l.waits) {
                l.waits = false;
                return c.knock();
              }
              there(() => {
                if (l.alive && server.readyState < 3) {
                  server.readyState = 3;
                  p.webSocketClose(server, 1000);
                }
              });
            },
          },
          back = (f) => home(() => l.alive && f()),
          server = end({
            send: (x) => {
              const said = JSON.parse(x);
              if (said.part) count.parts++;
              if (!said.ok) {
                server.knows = globalThis.Line.whole(server.knows, said);
                if (globalThis.Line.timed(said)) server.set = now();
              }
              back(() => mine.onmessage && mine.onmessage({ data: x }));
            },
            close(code) {
              server.readyState = 2;
              back(() => mine.onclose && mine.onclose({ code }));
              if (l.alive) setTimeout(() => (server.readyState = 3), 2 * c.lag);
            },
          });
        l.server = server;
        l.open = () => mine.onopen && mine.onopen();
        l.drop = () => {
          server.readyState = 3;
          l.waits = false;
          if (l.alive && mine.onclose) mine.onclose({ code: 1006 });
        };
        c.all = [...(c.all || []), l];
        l.waits = true;
        c.knock();
        return mine;
      },
    });
    c.phase = () => (c.last.empty ? 'lobby' : c.last.d ? c.last.d.phase : c.last.m.v.phase);
    /* A line needs a network, and a few trips to open. A browser opens one at a time: behind one that is stuck the next ones wait */
    c.knock = () => {
      const l = (c.all || []).find((x) => x.waits);
      if (!l || l.knocked) return;
      l.knocked = true;
      l.alive = c.net;
      setTimeout(() => {
        if (!l.alive || !l.waits) return;
        l.waits = false;
        lines.push(l.server);
        l.server.serializeAttachment({ since: now() }); // as fetch() does
        l.open();
        c.knock();
      }, 3 * c.lag);
    };
    /* all that is open now is dead, and nobody is told */
    c.kill = () => {
      for (const l of c.all || []) l.alive = false;
      c.bad.push(now());
      count.deaths++;
    };
    c.press = (a) => {
      const uid = presses.length + 1;
      presses.push({ uid, c, at: now(), a });
      c.owes.add(uid);
      c.line.send({ ...a, uid }, () => c.owes.delete(uid));
    };
    c.line.start();
    return c;
  };

  const host = page({ hello: 'host', key: 'key', parts: 2 }, () => {});
  page({ hello: 'screen', key: 'key', parts: 2 }, () => {});
  page({ hello: 'checkin', key: 'key', parts: 2 }, () => {});
  const wait = async (ms, each) => {
    for (; ms > 0; ms -= STEP) {
      t.mock.timers.tick(STEP);
      await breath();
      if (each) each();
    }
  };
  const until = async (f, what, most = 60000) => {
    const from = now();
    while (!f()) {
      assert.ok(now() - from < most, `seed ${seed}: waited too long for ${what}`);
      await wait(STEP, tickAll);
    }
  };
  const phones = [],
    tickAll = () => {
      if (now() % 250) return;
      for (const c of [host, ...phones]) if (!c.asleep) c.line.tick();
    };
  await until(() => host.last, 'the host');
  host.press({
    type: 'setup',
    phones: true,
    guests: Array.from({ length: PEOPLE }, (_, i) => 'G' + i),
    rounds: E.GAMES.map((game) => ({ game, prizes: ['a', 'b', 'c'] })),
    quiz: { ask: 'Q', unit: 'u', answer: 50 },
  });
  await until(() => p.d && host.last.codes, 'the party');
  for (const g of p.d.s.guests) host.press({ type: 'here', id: g.id, on: true });

  /* a guest presses once in each scene, some time after it came up */
  const guest = (id) => {
    let scene = '';
    return page({ hello: 'phone', code: p.d.codes[id], parts: 2 }, (c, m) => {
      const { v } = m.m,
        at = [m.turn, v.phase].join();
      if (at === scene) return;
      scene = at;
      const a = { pick: { type: 'pick', choice: rand() < 0.5 ? 0 : 1 }, guess: { type: 'guess', n: Math.floor(rand() * 100) } }[v.phase]; // prettier-ignore
      const act = a || (v.phase === 'trade' ? { type: 'sell' } : v.phase === 'run' ? { type: 'stop' } : null);
      if (!act || !m.m.pool || (v.phase === 'pick' && !v.alive.length)) return;
      setTimeout(() => !c.asleep && c.last.turn === m.turn && c.press({ ...act, turn: m.turn }), 300 + rand() * 9000);
    });
  };
  for (const g of p.d.s.guests) phones.push(guest(g.id));
  await until(() => p.d.s.guests.every((g) => g.phone === 'on'), 'every phone');

  /* when did each scene begin and end, for "had time to arrive" */
  const scenes = new Map();
  const trouble = () => {
    tickAll();
    const { turn, s } = p.d,
      x = scenes.get(turn) || { from: now() };
    scenes.set(turn, { ...x, to: now(), phase: s.phase });
    for (const c of [host, ...phones]) {
      if (c.net && !c.asleep && chance(0.0015)) {
        c.kill(); // the wifi hands over: a new line works at once
      } else if (c !== host && c.net && !c.asleep && chance(0.0005)) {
        c.kill();
        c.net = false; // no network at all for a while
        c.until = now() + 2000 + rand() * 25000;
      } else if (c !== host && c.net && !c.asleep && chance(0.0005)) {
        c.kill();
        c.asleep = now() + 3000 + rand() * 60000;
      } else if (chance(0.0002)) {
        c.lag = chance(0.2) ? 300 + rand() * 700 : 15 + rand() * 80;
        c.slowest = Math.max(c.slowest, c.lag);
      }
      if (!c.net || c.asleep) c.bad.push(now());
      if (!c.net && now() >= c.until) c.net = true;
      if (c.asleep && now() >= c.asleep) {
        c.asleep = 0;
        c.line.wake();
      }
    }
  };
  const again = async () => {
    // the server is replaced: every line is cut, and it knows only what it wrote down
    count.restarts++;
    clearInterval(p.clock);
    p.d = null; // the old one must not go on
    for (const c of [host, ...phones]) for (const l of c.all.slice()) l.drop();
    lines.length = 0;
    await serve();
  };

  /* the evening */
  let pressed = -1,
    since = now();
  const began = now();
  while (p.d.s.phase !== 'end') {
    assert.ok(now() - began < 45 * 60000, `seed ${seed}: the evening does not end: ${p.d.s.phase} ${E.step(p.d.s)}`);
    await wait(STEP * 5, trouble);
    if (chance(0.003)) await again();
    if (host.last.d && chance(host.last.d.paused ? 0.1 : 0.004)) host.press({ type: 'pause' }); // holds the game for a while
    const todo = p.d && E.step(p.d.s);
    // the host goes on when the desk shows that it is time, as a person would
    if (
      host.last.d &&
      host.last.d.todo &&
      host.last.turn !== pressed &&
      !(host.last.d.g && host.last.d.g.endsAt) &&
      todo
    ) {
      if (now() - since < 1500) continue;
      pressed = host.last.turn;
      host.press({ type: 'next', turn: pressed });
      since = now();
    } else if (now() - since > 20000) pressed = -1; // nothing happened: press again
  }

  /* the network is good again: everyone sees the end, with one line each */
  for (const c of [host, ...phones]) {
    if (c.asleep) c.line.wake((c.asleep = 0));
    c.net = true;
    c.lag = 40;
  }
  await wait(20000, tickAll);
  for (const c of phones) assert.equal(c.phase(), 'end', `seed ${seed}: a phone is left behind`);
  assert.equal(host.phase(), 'end');
  for (const c of [host, ...phones]) assert.equal(c.said, '', `seed ${seed}: a page still says there is trouble`);
  await wait(80000, tickAll);
  phones[0].kill(); // and when somebody joins again, the dead ones are let go
  await wait(20000, tickAll);
  assert.equal(lines.filter((x) => x.readyState === 1).length, PEOPLE + 1, `seed ${seed}: lines left open`);
  for (const c of [host, ...phones]) assert.equal(c.owes.size, 0, `seed ${seed}: a press without an end`);
  assert.equal(p.d.s.guests.filter((g) => g.won).length, 12);

  /* no press counts twice */
  assert.equal(new Set(did).size, did.length, `seed ${seed}: a press counted twice`);
  /* and none is lost that had time: its line may have died once, but the network was there and the scene went on */
  for (const { uid, c, at, a } of presses) {
    const scene = scenes.get(a.turn),
      time = HEALS(c.slowest),
      died = c.bad.filter((x) => x > at - time && x < at + time).length;
    if (came.has(uid)) count.arrived++;
    else if (c === host || !scene || scene.to < at + time || died > 1) count.late++;
    else assert.fail(`seed ${seed}: a ${a.type} was lost`);
  }
  return count;
}

for (let seed = 1; seed <= (+process.env.CHAOS || 3); seed++)
  test(`chaos: evening ${seed}`, async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 });
    // the same number is the same evening again: the server draws from this too, and checks the password without a thread
    const dice = seeded(seed + 5000);
    t.mock.method(crypto, 'getRandomValues', (a) => a.fill(Math.floor(dice() * 2 ** 32)));
    t.mock.method(crypto.subtle, 'digest', async (_, x) => x);
    const wrong = [],
      { error } = console;
    console.error = (...x) => /Warning/.test(x[0]) || wrong.push(x.join(' '));
    try {
      const count = await evening(t, seed);
      if (process.env.CHAOS) console.log(seed, JSON.stringify(count));
    } finally {
      console.error = error;
    }
    assert.deepEqual(wrong, []);
  });
