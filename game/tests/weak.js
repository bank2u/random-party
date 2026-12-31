/* A real phone page and the real server with a bad line between them. Started by: node tools/test.js line
   The rules of the line itself are in tests/line.test.js. This shows that the page and the server keep to them. */
const { chromium } = require('playwright'),
  assert = require('node:assert'),
  net = require('node:net');
const [url, key] = process.argv.slice(2),
  port = +new URL(url).port,
  nap = (ms) => new Promise((r) => setTimeout(r, ms));
if (!/^http:\/\/127\.0\.0\.1:/.test(url))
  throw new Error('It writes over what is on the server, so only on this machine');
const until = async (f, what, most = 30000) => {
  const from = Date.now();
  while (!(await f())) {
    if (Date.now() - from > most) throw new Error('Waited too long: ' + what);
    await nap(20);
  }
  return Date.now() - from;
};

/* The line: `lag` ms each way. kill() lets nothing more through what is open now, and tells nobody, like a phone that left the wifi.
   While `away` is true a new line is dead too */
const lines = new Set();
let lag = 0,
  away = false;
const bad = net.createServer((phone) => {
  const server = net.connect(port, '127.0.0.1'),
    l = { dead: away };
  lines.add(l);
  for (const [a, b] of [
    [phone, server],
    [server, phone],
  ]) {
    a.on('data', (d) => setTimeout(() => !l.dead && b.writable && b.write(d), l.dead ? 0 : lag));
    a.on('close', () => l.dead || b.destroy());
    a.on('error', () => {});
  }
});
const kill = () => lines.forEach((l) => (l.dead = true));

(async () => {
  await new Promise((r) => bad.listen(0, '127.0.0.1', r));
  const page = `http://127.0.0.1:${bad.address().port}/play`,
    browser = await chromium.launch(),
    errors = [];
  let desk = null;
  const host = new WebSocket(url.replace('http', 'ws') + '/ws', { headers: { Origin: url } });
  host.onmessage = (e) => {
    if (e.data === 'pong') return;
    const m = JSON.parse(e.data);
    if (m.d || m.empty) desk = m;
  };
  await new Promise((r) => (host.onopen = r));
  host.send(JSON.stringify({ hello: 'host', key }));
  setInterval(() => host.send('ping'), 15000); // the server lets go of a page that is silent
  await until(() => desk, 'the desk');
  const order = (a) => host.send(JSON.stringify({ a })),
    next = () => order({ type: 'next', turn: desk.turn }),
    now = () => desk.d.phase;
  const names = Array.from({ length: 12 }, (_, i) => 'G' + (i + 1));
  order({
    type: 'setup',
    phones: true,
    guests: names,
    rounds: ['minority', 'minority'].map((game) => ({ game, prizes: ['a', 'b'] })),
  });
  await until(() => desk.d, 'the party');
  names.forEach((_, i) => order({ type: 'here', id: i + 1, on: true }));
  await until(() => desk.d.guests.every((g) => g.here), 'everyone');
  /* starts the draw over with this game, up to the moment when guests play */
  const play = async (game, phase) => {
    const { turn } = desk;
    order({ type: 'again', word: 'RESET' });
    order({ type: 'game', round: 0, game });
    await until(() => desk.turn !== turn && desk.d.rounds[0].game === game, 'a new draw');
    next();
    await until(() => now() === 'intro', 'the round');
    next();
    await until(() => now() === phase, phase);
  };

  /* a file that does not arrive: the page is fetched again and works */
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  let lost = 2;
  await p.route(/solo\.(js|css)$/, (r) => (lost-- > 0 ? r.abort() : r.continue()));
  await p.goto(`${page}#${desk.codes[1]}`);
  await p.locator('#solo .stage').waitFor({ state: 'visible' });
  assert.ok(lost < 0, 'nothing was lost');
  errors.length = 0; // that first page was broken, as planned
  console.log('a lost file: the page came back');

  /* what a press changes is seen at once, long before the server can have answered */
  const half = (c) => p.locator(`.half[data-c="${c}"]`),
    is = (c) => half(c).evaluate((e) => e.getAttribute('aria-pressed') === 'true');
  await play('minority', 'pick');
  await half(1).waitFor();
  lag = 300;
  await half(0).click();
  assert.ok(await is(0));
  assert.equal(desk.d.g.picks[1], undefined, 'the server cannot know yet');
  await until(() => desk.d.g.picks[1] === 0, 'the pick');
  await nap(700);
  assert.ok(await is(0), 'and it stays');
  lag = 20;

  /* the line dies without a word, and the guest changes their mind */
  await nap(500);
  kill();
  await half(1).click();
  let ms = await until(() => desk.d.g.picks[1] === 1, 'the pick after the line died');
  console.log(`a dead line: the press arrived after ${ms} ms`);
  assert.ok(ms < 6000);

  /* another network, and the browser says so: no waiting at all */
  await nap(1200);
  kill();
  const before = lines.size;
  await p.evaluate(() => dispatchEvent(new Event('online')));
  await until(() => lines.size > before, 'a new line', 1000);

  /* no signal at all: whoever still has to press is told so, and nobody else is alarmed */
  const says = () => p.locator('#net').evaluate((e) => e.dataset.k || '');
  await play('minority', 'pick');
  await until(async () => !(await is(0)) && !(await is(1)), 'the new question'); // the old one looks the same, but was answered
  order({ type: 'more' });
  order({ type: 'more' });
  const without = async (word) => {
    away = true;
    kill();
    await until(async () => (await says()) !== '', 'the phone to say so');
    assert.equal(await says(), word);
    away = false;
    await until(async () => (await says()) === '', 'the signal to be back');
  };
  await without('offline_play');
  await half(0).click();
  await until(() => desk.d.g.picks[1] === 0, 'the pick');
  await nap(300); // the phone hears of it
  await without('offline');
  assert.equal(now(), 'pick');

  /* the page was in the background while the drum rolled: the result is there when it is looked at again */
  await play('minority', 'pick');
  await until(async () => !(await is(0)) && !(await is(1)), 'the new question');
  for (let id = 2; id <= 12; id++) order({ type: 'pick', id, choice: id % 3 ? 1 : 0 });
  await half(0).click();
  await until(() => now() === 'reveal', 'the result');
  await until(() => p.evaluate(() => document.getElementById('solo').dataset.step.includes('/reveal/')), 'the phone');
  await p.evaluate(() => {
    for (const end = performance.now() + 2500; performance.now() < end; ); // a hidden page has its timers held back
  });
  const dock = () => p.locator('.dock h2').textContent(),
    asked = await dock();
  await nap(400);
  const word = await p.evaluate(() => Text.t('minority_phone_youPicked'));
  assert.ok(!(await dock()).startsWith(word), `still "${asked}"`);

  /* a phone that is turned round keeps the number that was typed */
  await play('guess', 'guess');
  for (const k of [4, 2]) await p.locator(`.keys9 [data-k="${k}"]`).click();
  await p.setViewportSize({ width: 844, height: 390 });
  await p.setViewportSize({ width: 390, height: 844 });
  await nap(300);
  assert.equal(await p.locator('.ask2 input').inputValue(), '42');

  /* sold on a dead line */
  await play('sell', 'trade');
  await p.locator('.k.sell').waitFor();
  await nap(1500);
  kill();
  await p.locator('.k.sell').click();
  assert.ok(await p.locator('.k.sell').isDisabled(), 'one press is enough');
  ms = await until(() => desk.d.g.sold[1], 'the sale');
  console.log(`a dead line: the sale arrived after ${ms} ms`);
  await until(
    () =>
      p
        .locator('.k.sell')
        .count()
        .then((n) => !n),
    'the phone to know',
  );

  /* stopped on a dead line: the time of the press counts, not the time it arrived */
  await play('stop', 'run');
  await nap(4000);
  kill();
  const shown = await p.evaluate(() => {
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (x) {
      const m = x[0] === '{' && JSON.parse(x);
      if (m && m.a && m.a.type === 'stop') window.stopped = m.a.ms;
      return send.call(this, x);
    };
    document.querySelector('[data-halt]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    return window.stopped;
  });
  ms = await until(() => desk.d.g.pressed[1], 'the stop');
  await until(() => now() === 'locked' && desk.d.todo, 'the end of the run');
  next();
  await until(() => now() === 'times', 'the times');
  await until(() => desk.d.g.stops, 'them at the desk');
  console.log(`a dead line: the stop at ${shown} ms arrived ${ms} ms later and counts as ${desk.d.g.stops[1]} ms`);
  assert.equal(desk.d.g.stops[1], shown);
  assert.deepEqual(errors, []);
  assert.equal(await p.locator('#net').isVisible(), false);
  console.log('All good.');
  process.exit(0);
})().catch((e) => {
  console.error(e.stack || e);
  process.exit(1);
});
