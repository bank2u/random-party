/* server/worker.js itself, with made-up lines and a made-up clock. 70 phones on Cloudflare's own program: tests/online.js */
const test = require('node:test'),
  assert = require('node:assert'),
  { registerHooks } = require('node:module');
registerHooks({
  resolve: (what, from, next) =>
    what === 'cloudflare:workers'
      ? {
          url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }',
          shortCircuit: true,
        }
      : next(what, from),
});
globalThis.WebSocketRequestResponsePair = class {};
crypto.subtle.timingSafeEqual = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;

const breath = () => new Promise((r) => setImmediate(r));
/* a party of 6 with two rounds of this game, everyone here, and the host signed in */
async function open(t, game = 'minority') {
  const { Party } = await import('../server/worker.js');
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 });
  const lines = [],
    events = []; // what was written and what was sent, in order
  let kept;
  const ctx = {
    getWebSockets: () => lines.filter((x) => x.readyState < 3),
    setWebSocketAutoResponse() {},
    getWebSocketAutoResponseTimestamp: (x) => x.pinged || null,
    blockConcurrencyWhile: (f) => f(),
    storage: {
      get: async () => kept && structuredClone(kept),
      put: async (_, d) => {
        kept = structuredClone(d);
        events.push({ saved: d.s.phase });
      },
    },
  };
  let p = new Party(ctx, { HOST_KEY: 'key' });
  await breath();
  const w = { p, lines, events, s: () => p.d.s };
  /* Cloudflare stops a quiet server and starts it again at the next word. Only the lines and what was written stay */
  w.sleep = async () => {
    w.p = p = new Party(ctx, { HOST_KEY: 'key' });
    await breath();
  };
  w.line = async (hello) => {
    const x = {
      readyState: 1,
      got: [],
      serializeAttachment: (a) => (x.a = structuredClone(a)),
      deserializeAttachment: () => x.a && structuredClone(x.a),
      send(text) {
        const m = JSON.parse(text);
        x.got.push(m);
        events.push({ sent: m });
      },
      close(code) {
        x.readyState = 2;
        x.code = code;
      },
    };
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
