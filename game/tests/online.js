/* A whole party on the real server code: 70 phones, the host and the big screen, in real time. All three games take about two minutes;
   name some to split the work between two servers.
   Start the server first (see README), then: node game/tests/online.js http://127.0.0.1:8799 test-key [folder for pictures, or -] [games, such as minority,sell] [phones, for a party with no big screen] */
const { chromium } = require('playwright'),
  assert = require('node:assert'),
  path = require('node:path');
const [url, key, folder, some, mode] = process.argv.slice(2),
  alone = mode === 'phones',
  hand = '#solo',
  shots = folder && folder !== '-' ? folder : '',
  games = some ? some.split(',') : ['minority', 'sell', 'guess'],
  COUNT = { minority: 7, sell: 7, guess: 4 },
  total = games.reduce((n, g) => n + COUNT[g], 0),
  N = 70,
  wsUrl = url.replace(/^http/, 'ws') + '/ws',
  nap = (ms) => new Promise((r) => setTimeout(r, ms));
const join = (hello, on, origin = url) => {
  const w = new WebSocket(wsUrl, { headers: { Origin: origin } });
  w.onopen = () => w.send(JSON.stringify(hello));
  w.onmessage = (e) => on(JSON.parse(e.data), w);
  w.onerror = () => {};
  return w;
};
const until = async (f, what, ms = 20000) => {
  const end = Date.now() + ms;
  while (!(await f())) {
    if (Date.now() > end) throw new Error('Waited too long: ' + what);
    await nap(60);
  }
};
const SECRET = ['"line"', '"path"', '"autoAt"', '"goal"', '"res"'];

/* one simulated guest: plays what it is shown, like a person with a phone */
function bot(code, seen) {
  const b = { code, m: null, bytes: 0, count: 0 };
  let was = '';
  b.open = () => {
    b.ws = join({ hello: 'phone', code }, (x, w) => {
      if (!x.m) return;
      b.m = x.m;
      b.count++;
      const text = JSON.stringify(x);
      b.bytes += text.length;
      seen(b, x.m, text);
      const v = x.m.v,
        at = v.phase + v.r + v.q,
        say = (a, ms) => setTimeout(() => w.readyState === 1 && w.send(JSON.stringify({ a })), ms);
      if (at === was) return;
      was = at;
      if (v.phase === 'pick' && v.alive.length)
        say({ type: 'pick', choice: Math.random() < 0.5 ? 0 : 1 }, 200 + Math.random() * 3000);
      if (v.phase === 'trade')
        setTimeout(() => say({ type: 'sell', beat: b.m.v.beat }, 0), 4000 + Math.random() * 40000);
      if (v.phase === 'guess')
        say({ type: 'guess', n: Math.floor(100 + Math.random() * 900) }, 300 + Math.random() * 3000);
      if (v.phase === 'offer' && x.m.w) say({ type: 'answer', risk: Math.random() < 0.3 }, 500);
    });
  };
  b.open();
  return b;
}

(async () => {
  const browser = await chromium.launch(),
    errors = [],
    began = Date.now(),
    log = (x) => console.log(((Date.now() - began) / 1000).toFixed(0) + ' s', x);
  const page = async (width, height, more) => {
    const p = await (await browser.newContext({ viewport: { width, height }, locale: 'th-TH', ...more })).newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    return p;
  };
  const shot = (p, n) => shots && p.screenshot({ path: path.join(shots, `live-${n}.png`) });

  // strangers get nothing
  const refused = async (hello, origin) => {
    let got = null,
      open = true;
    const w = join(
      hello,
      (m) => {
        got = m;
      },
      origin,
    );
    w.onclose = () => {
      open = false;
    };
    await until(() => !open, 'a refusal');
    return got && got.no;
  };
  assert.deepEqual(
    await Promise.all([
      refused({ hello: 'host', key: 'nope' }),
      refused({ hello: 'screen' }),
      refused({ hello: 'phone', code: 'AAAAAAAA' }),
      refused({ hello: 'host', key }, 'https://elsewhere.example'),
    ]),
    ['key', 'key', 'code', null],
  );

  const host = await page(1280, 800);
  await host.goto(url + '/host');
  await host.fill('#cred', 'wrong');
  await host.press('#cred', 'Enter');
  await until(async () => (await host.textContent('.wrong')) !== '', 'a wrong password');
  await host.fill('#cred', key);
  await host.press('#cred', 'Enter');
  await until(async () => (await host.isVisible('#setup')) || (await host.isVisible('#host')), 'the desk');
  if (await host.isVisible('#host')) await host.click('#setupOpen');
  if (await host.locator('[data-wipe=erase]').count()) {
    await host.fill('[data-wipe=erase] input', 'RESET');
    await host.click('[data-wipe=erase] button');
    await until(async () => !(await host.locator('[data-wipe=erase]').count()), 'an empty server');
  }
  await host.click('#setup .main');
  assert.notEqual(await host.textContent('.said'), '');
  if (alone) await host.check('[value=phones]');
  await host.fill('#names', Array.from({ length: N + 3 }, (_, i) => 'แขก ' + (i + 1)).join('\n'));
  while ((await host.locator('.round').count()) > games.length) await host.locator('.round [data-drop]').last().click();
  for (const [i, g] of games.entries()) {
    await host.locator('.round select').nth(i).selectOption(g);
    await host
      .locator('.round textarea')
      .nth(i)
      .fill(Array.from({ length: COUNT[g] }, (_, k) => `ของ ${i + 1}.${k + 1}`).join('\n'));
  }
  if (games.includes('guess')) {
    await host.fill('#ask', 'รวมกี่ปี?');
    await host.fill('#answer', '512');
    await host.fill('#unit', 'ปี');
  }
  await shot(host, 'setup');
  await host.click('#setup .main');
  await until(() => host.isVisible('#host'), 'the desk after saving');
  log('set up');

  // the desk: check in and show the code
  let desk = null;
  join({ hello: 'host', key }, (m) => {
    if (m.d) {
      desk = m;
      const text = JSON.stringify(m);
      for (const k of SECRET) assert.ok(!text.includes(k), 'the desk was told ' + k);
    }
  });
  await until(() => desk, 'the desk data');
  assert.equal(new Set(Object.values(desk.codes)).size, N + 3);
  await host.locator('.people button').nth(0).click();
  await host.click('[data-do=here]');
  await until(() => host.isVisible('#qr'), 'the QR');
  await nap(300);
  await shot(host, 'qr');
  const code = (await host.textContent('.code')).replace(/\s/g, '');
  assert.equal(code, desk.codes[1]);
  const phone = await page(390, 844, { isMobile: true, hasTouch: true });
  await phone.goto(url + '/play#' + code);
  await until(() => phone.isVisible(hand), 'the phone');
  assert.equal(await phone.evaluate(() => location.hash), '');
  await until(async () => !(await host.isVisible('#qr')), 'the QR to close once the guest is in');
  await shot(phone, 'phone-lobby');
  const boss = join({ hello: 'host', key }, () => {});
  await nap(300);
  const order = (a) => boss.send(JSON.stringify({ a }));
  for (let id = 2; id <= N; id++) order({ type: 'here', id, on: true });
  let leaks = 0;
  const names = desk.d.guests.map((p) => p.name);
  const bots = Array.from({ length: N - 1 }, (_, i) =>
    bot(desk.codes[i + 2], (b, m, text) => {
      if (
        SECRET.some((k) => text.includes(k)) ||
        (!alone && (names.some((n) => n !== m.p.name && text.includes('"' + n + '"')) || text.includes('"count"')))
      )
        leaks++;
    }),
  );
  await until(() => desk.d.guests.filter((p) => p.phone === 'on').length === N, 'all phones', 30000);
  log(N + ' phones on');
  const screen = await page(1920, 1080);
  await screen.goto(url + '/screen');
  await screen.fill('#cred', key);
  await screen.press('#cred', 'Enter');
  await until(() => screen.isVisible('#screen'), 'the big screen');
  await screen.click('#begin');
  await nap(1200);
  await shot(screen, 'screen-lobby');

  // a phone may not run the show or play for others
  bots[0].ws.send(JSON.stringify({ a: { type: 'next', turn: desk.turn } }));
  bots[0].ws.send('{bad');
  bots[0].ws.send(JSON.stringify({ a: { type: 'here', id: 5, on: false } }));
  await nap(400);
  assert.equal(desk.d.phase, 'lobby');
  assert.ok(desk.d.guests[4].here);
  const turn = desk.turn;
  order({ type: 'next', turn });
  order({ type: 'next', turn });
  await nap(400);
  assert.equal(desk.d.phase, 'intro', 'a double press counts once');

  const next = () => order({ type: 'next', turn: desk.turn }),
    seen = {};
  let stopped = false;
  for (const end = Date.now() + 260000; desk.d.phase !== 'end'; ) {
    assert.ok(Date.now() < end, 'the party never ended at ' + desk.d.phase);
    const d = desk.d,
      k = `${d.r}-${d.phase}`;
    assert.ok(!seen[k] || Date.now() - seen[k] < 65000, 'stuck at ' + k);
    if (!seen[k]) {
      seen[k] = Date.now();
      log(k);
      await nap(700);
      await shot(screen, 'screen-' + k);
      await shot(phone, 'phone-' + k);
      if (d.phase === 'trade') await shot(host, 'host-' + k);
    }
    if (d.phase === 'pick') {
      {
        const b = phone.locator(`${hand} [data-a=pick][data-c="0"]:enabled`);
        if (await b.count()) await b.tap({ timeout: 1500 }).catch(() => {});
      }
      await nap(3300);
      if (desk.d.phase === 'pick') next();
      await nap(300);
      continue;
    }
    if (d.phase === 'guess' && d.guests[0].won) {
      await nap(3500);
      next();
      await nap(300);
      continue;
    } // that guest has a prize and only watches
    if (d.phase === 'guess') {
      for (const k of [5, 0, 0]) await phone.tap(`${hand} [data-k="${k}"]`);
      await phone.tap(hand + ' .go2');
      await nap(3500);
      assert.ok(
        await phone.evaluate(() =>
          [...document.querySelectorAll('.tally2,.dock h2')]
            .map((x) => x.textContent)
            .join()
            .includes('500'),
        ),
      );
      assert.equal(desk.d.g.guess[1].n, 500);
      next();
      await nap(300);
      continue;
    }
    if (d.phase === 'trade' && !seen.sold && !d.guests[0].won) {
      seen.sold = 1;
      await nap(5000);
      const saw = parseFloat(await phone.textContent('.price'));
      if (await phone.locator(hand + ' [data-a=sell]').count()) {
        await phone.tap(hand + ' [data-a=sell]');
        await until(() => desk.d.g.sold[1], 'the sale to reach the desk', 3000);
        assert.ok(Math.abs(desk.d.g.sold[1].p - saw) < 4, 'sold near the price shown');
      }
    }
    if (d.phase === 'trade' && !stopped) {
      stopped = true;
      const lost = bots.slice(0, 5);
      lost.forEach((b) => b.ws.close());
      await nap(1500);
      lost.slice(0, 2).forEach((b) => b.open());
      await nap(5200); // two come back in time, three do not
      assert.equal(desk.d.guests.filter((p) => p.phone === 'off').length, 3);
      lost.slice(2).forEach((b) => b.open());
      await nap(800);
      assert.equal(desk.d.guests.filter((p) => p.phone === 'off').length, 0);
      order({ type: 'pause' });
      await nap(500);
      const left = desk.d.view.left;
      await nap(1200);
      assert.equal(desk.d.view.left, left, 'a pause holds the clock');
      order({ type: 'pause' });
    }
    if (alone && d.phase === 'settled' && !seen.flip) {
      // the projector may come or go in the middle of a party
      seen.flip = 1;
      order({ type: 'mode', phones: false });
      await until(() => phone.isVisible('#solo.lean'), 'the plain phone', 3000);
      order({ type: 'mode', phones: true });
      await until(() => phone.isVisible('#solo:not(.lean)'), 'the whole game on the phone', 3000);
    }
    if (d.phase === 'offer') {
      await nap(1800);
      next();
      await nap(200);
      continue;
    }
    if (d.todo) {
      next();
      await nap(250);
    } else await nap(150);
  }
  const won = desk.d.guests.filter((p) => p.won);
  assert.equal(won.length, total);
  assert.equal(new Set(won.map((p) => p.won.r + '/' + p.won.prize)).size, total);
  assert.equal(leaks, 0);
  await nap(1500);
  await shot(screen, 'screen-end');
  await shot(host, 'host-end');
  const [file] = await Promise.all([host.waitForEvent('download'), host.click('#results')]);
  assert.equal(
    require('node:fs')
      .readFileSync(await file.path(), 'utf8')
      .trim()
      .split('\r\n').length,
    total + 1,
  );
  const most = Math.max(...bots.map((b) => b.count)),
    kb = Math.max(...bots.map((b) => b.bytes)) / 1024;
  log(`busiest phone: ${most} messages, ${kb.toFixed(0)} KB`);

  // start over keeps the guests and their codes
  const codes = JSON.stringify(desk.codes);
  await host.click('#setupOpen');
  await shot(host, 'setup-locked');
  await host.fill('[data-wipe=again] input', 'reset');
  await host.click('[data-wipe=again] button');
  await nap(300);
  assert.equal(desk.d.phase, 'end', 'only RESET counts');
  await host.fill('[data-wipe=again] input', 'RESET');
  await host.click('[data-wipe=again] button');
  await until(() => desk.d.phase === 'lobby', 'a new draw');
  assert.equal(JSON.stringify(desk.codes), codes);
  assert.equal(desk.d.guests.filter((p) => p.here).length, N);
  assert.deepEqual(
    errors.filter((e) => !/WebSocket/.test(e)),
    [],
  );
  await browser.close();
  console.log('All good.');
  process.exit(0);
})().catch((e) => {
  console.error(e.stack || e);
  process.exit(1);
});
