/* A whole party on the real server code: 80 phones, the host and the big screen, in real time. Each game takes under a minute;
   name some to split the work between two servers. What a phone does in one game is in games/<name>/play.js.
   Start the server first (see README), then: node game/tests/online.js http://127.0.0.1:8799 test-key [folder for pictures, or -] [games, such as minority,sell] [phones, for a party with no big screen] */
const { chromium } = require('playwright'),
  assert = require('node:assert'),
  path = require('node:path');
require('../js/line.js');
const [url, key, folder, some, mode] = process.argv.slice(2),
  alone = mode === 'phones',
  hand = '#solo',
  shots = folder && folder !== '-' ? folder : '',
  ALL = require('../games/order.json'),
  PLAY = Object.fromEntries(ALL.map((g) => [g, require(`../games/${g}/play.js`)])),
  games = some ? some.split(',') : ALL,
  COUNT = games.map((g, i) => (i && i === games.length - 1 ? 4 : 7)),
  total = COUNT.reduce((a, b) => a + b, 0),
  N = 80,
  wsUrl = url.replace(/^http/, 'ws') + '/ws',
  nap = (ms) => new Promise((r) => setTimeout(r, ms));
if (!/^http:\/\/127\.0\.0\.1:/.test(url))
  throw new Error('It erases the server first. For a real one there is robots.js');
const join = (hello, on, origin = url) => {
  const w = new WebSocket(wsUrl, { headers: { Origin: origin } });
  w.onopen = () => w.send(JSON.stringify(hello));
  w.onmessage = (e) => e.data !== 'pong' && on(JSON.parse(e.data), w);
  w.onerror = () => {};
  setInterval(() => w.readyState === 1 && w.send('ping'), 15000).unref(); // as js/line.js does: the server lets go of a page that is silent
  return w;
};
/* One limit for every wait, and a long one: it costs nothing until something is broken. If a wait fails, the thing never
   happened, so look for the reason and not for a longer limit. */
const LIMIT = 45000;
let gone = null; // set when the server cuts off the host: then nothing that follows means anything
const until = async (f, what) => {
  const end = Date.now() + LIMIT;
  while (!(await f())) {
    if (gone) throw new Error(`${gone}, while waiting for ${what}`);
    if (Date.now() > end) throw new Error('Waited too long: ' + what);
    await nap(60);
  }
};
const SECRET = ['"line"', '"path"', '"autoAt"', '"goal"', '"res"'],
  PRIVATE = ['"staff"', '"dept"', 'D-only'], // for the desk, never for a phone
  DOOR = 'door-key'; // CHECKIN_KEY, as tools/test.js sets it

/* one simulated guest: plays what it is shown, like a person with a phone */
function bot(code, seen) {
  const b = { code, m: null, bytes: 0, count: 0 };
  let was = '';
  b.open = () => {
    b.ws = join({ hello: 'phone', code, parts: 2 }, (news, w) => {
      if (news.ok || news.no) return;
      b.bytes += JSON.stringify(news).length;
      const x = (b.last = globalThis.Line.whole(b.last, news)),
        text = JSON.stringify(x);
      b.m = x.m;
      b.count++;
      seen(b, x.m, text);
      const v = x.m.v,
        at = v.phase + v.r + v.q,
        say = (a, ms) => setTimeout(() => w.readyState === 1 && w.send(JSON.stringify({ a })), ms);
      if (at === was) return;
      was = at;
      const move = v.game && PLAY[v.game].online(v, x.m);
      if (move) {
        const [a, b2] = move.after;
        setTimeout(() => say(move.a(b.m, b.last.v), 0), a + Math.random() * (b2 - a));
      }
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
    const p = await (await browser.newContext({ viewport: { width, height }, locale: 'en-US', ...more })).newPage();
    p.on('pageerror', (e) => errors.push(e.stack.split('\n').slice(0, 4).join(' ')));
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
      refused({ hello: 'checkin', key: 'nope' }),
      refused({ hello: 'host', key: DOOR }),
      refused({ hello: 'host', key }, 'https://elsewhere.example'),
    ]),
    ['key', 'key', 'code', 'key', 'key', null],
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
  await host.click('.save .main');
  assert.notEqual(await host.textContent('.said'), '');
  if (alone) await host.check('[value=phones]');
  await host.locator('.round [data-drop]').last().click();
  // the example file goes out and comes back: its rows are not guests
  const upload = async (buffer) => {
    await host.evaluate(() => (document.querySelector('.read').textContent = ''));
    await host.setInputFiles('[type=file]', { name: 'party.xlsx', mimeType: 'application/octet-stream', buffer });
    await until(async () => (await host.textContent('.read')) !== '', 'the file to be read');
    return host.textContent('.read');
  };
  const [example] = await Promise.all([host.waitForEvent('download'), host.click('[data-get]')]);
  const fs = require('node:fs');
  assert.match(await upload(fs.readFileSync(await example.path())), /ยังไม่มีรายชื่อ.*ข้ามแถวตัวอย่าง.*6/);
  assert.equal(await host.inputValue('#names'), '');
  await host.click('[data-more]'); // clears nothing that was read
  assert.notEqual(await host.textContent('.read'), '');
  // the real one
  const file2 = await host.evaluate(
    async ([n, count]) => {
      const guests = Array.from({ length: n }, (_, i) => [String(i + 1).padStart(4, '0'), 'แขก ' + (i + 1), 'D-only']),
        gifts = count.flatMap((c, r) => [
          [r + 1, 'ร่ม', 2],
          ...Array.from({ length: c - 2 }, (_, k) => [r + 1, `ของ ${r + 1}.${k + 1}`, '']),
        ]);
      const blob = Xlsx.write([
        { name: 'แขก', widths: [9, 9, 9], text: [0], rows: [['รหัสพนักงาน', 'ชื่อ-นามสกุล', 'แผนก'], ...guests] },
        { name: 'ของรางวัล', widths: [9, 9, 9], rows: [['รอบ', 'ของรางวัล', 'จำนวน'], ...gifts] },
      ]);
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    },
    [N + 3, COUNT],
  );
  assert.equal(
    await upload(Buffer.from(file2)),
    `อ่านได้ แขก ${N + 3} คน ของ ${total} ชิ้น ${games.length} รอบ ตรวจด้านล่างแล้วกดบันทึก`,
  );
  assert.ok((await host.inputValue('#names')).startsWith('0001 | แขก 1 | D-only\n'));
  assert.equal(await host.locator('.round').count(), games.length);
  for (const [i, g] of games.entries()) await host.locator('.round select').nth(i).selectOption(g);
  // the first round is shown before it counts, with prizes of the host's own
  for (let i = 0; i < games.length; i++) await host.locator('.round [name=demo]').nth(i).setChecked(!i);
  await host.fill('#dummy', 'อากาศ 1\nอากาศ 2');
  if (await host.isVisible('#ask')) {
    await host.fill('#ask', 'รวมกี่ปี?');
    await host.fill('#answer', '512');
    await host.fill('#unit', 'ปี');
  }
  await shot(host, 'setup');
  await host.click('.save .main');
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
  const code = desk.codes[1];
  assert.equal(await host.textContent('.code'), '0001', 'what to type is the staff number');
  const phone = await page(390, 844, { isMobile: true, hasTouch: true });
  // the number of somebody who is not here, a wrong one, and then the right one: a name to confirm, and a second try
  await phone.goto(url + '/play');
  const type = async (x) => {
    await phone.fill('#cred', x);
    await phone.tap('#gate button');
  };
  const wrong = (re) => until(async () => re.test(await phone.textContent('.wrong')), String(re));
  await shot(phone, 'phone-gate');
  assert.ok(await phone.evaluate(() => [...document.querySelectorAll('#gate *')].every((e) => e.getBoundingClientRect().right <= innerWidth)), 'the form fits the phone'); // prettier-ignore
  await type('0002');
  await wrong(/ยังไม่ได้ลงทะเบียน/);
  await type('9999');
  await wrong(/ไม่พบรหัสนี้/);
  await type('1');
  await until(() => phone.isVisible('#sure'), 'the question');
  assert.equal(await phone.textContent('#sureName'), 'แขก 1');
  assert.ok(await phone.isHidden('#sure .used'));
  assert.equal(desk.d.guests[0].phone, 'none', 'nobody joins before the yes');
  await shot(phone, 'phone-sure');
  await phone.tap('#no');
  await type('0001');
  await until(() => phone.isVisible('#sure'), 'the question again');
  // the line is gone just before the yes: the question stays, and there is a way back
  await phone.context().setOffline(true);
  await phone.tap('#yes');
  await until(async () => (await phone.textContent('#net')) !== '', 'the word about the line');
  assert.ok(await phone.isEnabled('#no'));
  await phone.context().setOffline(false);
  await until(() => phone.isVisible(hand), 'the phone that typed');
  assert.ok(await phone.isHidden('#sure'));
  await phone.click('#lang');
  await phone.reload();
  await until(() => phone.isVisible(hand), 'the phone after a reload, without a question');
  assert.equal(await phone.evaluate(() => document.documentElement.lang), 'en', 'the language is remembered');
  await phone.click('#lang');
  // a second phone hears that the name is taken
  const twin = await page(390, 844, { isMobile: true, hasTouch: true });
  await twin.goto(url + '/play');
  await twin.fill('#cred', '0001');
  await twin.tap('#gate button');
  await until(() => twin.isVisible('#sure .used'), 'the warning');
  await shot(twin, 'phone-used');
  await twin.context().close();
  // and the QR code asks nothing
  await phone.goto('about:blank');
  await phone.goto(url + '/play#' + code);
  await until(() => phone.isVisible(hand), 'the phone');
  assert.equal(await phone.evaluate(() => location.hash), '');
  await until(async () => !(await host.isVisible('#qr')), 'the QR to close once the guest is in');
  await shot(phone, 'phone-lobby');
  const boss = join({ hello: 'host', key }, () => {});
  boss.onclose = () => (gone = 'The server went away');
  await nap(300);
  const order = (a) => boss.send(JSON.stringify({ a }));
  for (let id = 2; id <= N; id++) order({ type: 'here', id, on: true });
  // the check-in page, with its own password: find, tap, and the QR is there
  const door = await page(820, 1100);
  await door.goto(url + '/checkin');
  await door.fill('#cred', DOOR);
  await door.press('#cred', 'Enter');
  await until(() => door.isVisible('.folks'), 'the check-in page');
  const is = (id) => desk.d.guests[id - 1];
  await until(() => is(N).here, 'everyone else to be here');
  assert.equal(await door.locator('.folks button').count(), 3, 'it opens with those who are still to come');
  await shot(door, 'door');
  await door.fill('#find', String(N + 1).padStart(4, '0'));
  await door.press('#find', 'Enter');
  await until(() => door.isVisible('#qr'), 'the QR at the door');
  await shot(door, 'door-qr');
  assert.equal(await door.textContent('#qr .code'), String(N + 1).padStart(4, '0'));
  await until(() => is(N + 1).here, 'the guest to be here');
  await door.click('[data-undo]');
  await until(() => !is(N + 1).here, 'the undo');
  await door.fill('#find', 'แขก ' + (N + 2));
  await door.click('.folks button');
  await door.click('[data-no-phone]');
  await until(() => is(N + 2).noPhone, 'no phone');
  assert.equal(await door.inputValue('#find'), '', 'ready for the next one');
  await door.click('[data-f=here]');
  await door.locator('.folks button', { hasText: 'แขก ' + (N + 2) }).click();
  await door.click('[data-undo]');
  await until(() => !is(N + 2).here, 'the second undo');
  // it may do nothing else, and neither the clicker nor one press at the desk opens the evening
  const sly = join({ hello: 'checkin', key: DOOR }, (m, w) => {
    if (m.c)
      for (const a of [
        { type: 'next', turn: desk.turn },
        { type: 'erase', word: 'RESET' },
        { type: 'mode', phones: !alone },
      ])
        w.send(JSON.stringify({ a }));
    if (m.c) assert.ok(!/"rounds"|"quiz"|"line"/.test(JSON.stringify(m)));
  });
  const early = join({ hello: 'screen', key }, (m, w) => w.send(JSON.stringify({ a: { type: 'next', turn: m.turn } })));
  await host.click('#go');
  await until(() => host.isVisible('#ready'), 'the question before round 1');
  await shot(host, 'ready');
  await host.click('#ready [value=no]');
  await nap(400);
  assert.equal(desk.d.phase, 'lobby');
  assert.equal(desk.d.phones, alone);
  sly.close();
  early.close();
  let leaks = 0;
  const names = desk.d.guests.map((p) => p.name);
  const bots = Array.from({ length: N - 1 }, (_, i) =>
    bot(desk.codes[i + 2], (b, m, text) => {
      if (
        [...SECRET, ...PRIVATE].some((k) => text.includes(k)) ||
        (!alone && (names.some((n) => n !== m.p.name && text.includes('"' + n + '"')) || text.includes('"count"')))
      )
        leaks++;
    }),
  );
  await until(() => desk.d.guests.filter((p) => p.phone === 'on').length === N, 'all phones');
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
  await until(() => desk.d.phase !== 'lobby', 'the first round');
  await nap(400);
  assert.equal(desk.d.phase, 'intro', 'a double press counts once');

  const next = () => order({ type: 'next', turn: desk.turn }),
    seen = {};
  let stopped = false;
  let scene, since; // a scene can come twice: the intro is back after the practice
  for (const end = Date.now() + 260000; desk.d.phase !== 'end'; ) {
    assert.ok(!gone, gone);
    assert.ok(Date.now() < end, 'the party never ended at ' + desk.d.phase);
    const d = desk.d,
      demo = d.view.demo ? 'demo-' : '',
      k = `${d.r}-${demo}${d.phase}`;
    if (scene !== k) [scene, since] = [k, Date.now()];
    assert.ok(Date.now() - since < 65000, 'stuck at ' + k);
    if (!seen[k]) {
      seen[k] = Date.now();
      log(k);
      await nap(700);
      await shot(screen, 'screen-' + k);
      await shot(phone, 'phone-' + k);
      await shot(host, 'host-' + k);
    }
    // the first round is a demonstration
    if (d.phase === 'intro' && !seen.practice) {
      seen.practice = 1;
      assert.ok(d.view.demo, 'the demonstration comes first');
      assert.deepEqual(d.view.prizes, ['อากาศ 1', 'อากาศ 2']);
      await until(() => phone.locator('header i', { hasText: /./ }).isVisible(), 'the word practice on the phone');
    }
    if (d.phase === 'intro' && !d.view.demo && !seen.real) {
      assert.ok(seen['0-demo-settled'], 'the demonstration went to its end');
      assert.equal(d.guests.filter((p) => p.won).length, 0);
      seen.real = 1;
    }
    // our own phone plays once with a real thumb, if its guest still plays
    const { press, did, late } = (d.view.game && (PLAY[d.view.game].hand || {})[d.phase]) || {};
    if (press && !seen['hand ' + demo + d.r] && d.view.alive.includes(1)) {
      seen['hand ' + demo + d.r] = 1;
      if (late) await nap(5000);
      await press(phone.locator(hand));
      await until(() => did(desk.d.g), 'the phone to reach the desk');
    }
    // everyone is answering: give them time before the host moves on
    if (d.view.left != null && d.todo) {
      await nap(3500);
      if (desk.d.phase === d.phase) next();
      await nap(300);
      continue;
    }
    // some phones drop out in the first scene that takes a while, and the host takes a break
    if (!d.todo && d.view.left > 15000 && !stopped) {
      stopped = true;
      const lost = bots.slice(0, 5);
      lost.forEach((b) => b.ws.close());
      await nap(1500);
      lost.slice(0, 2).forEach((b) => b.open());
      await nap(5200); // two come back in time, three do not
      const off = () => desk.d.guests.filter((p) => p.phone === 'off').length;
      await until(() => off() === 3, 'three phones to be lost');
      lost.slice(2).forEach((b) => b.open());
      await until(() => off() === 0, 'them to come back');
      order({ type: 'pause' });
      await until(() => desk.d.paused, 'the pause');
      const left = desk.d.view.left;
      await nap(1200);
      assert.equal(desk.d.view.left, left, 'a pause holds the clock');
      order({ type: 'pause' });
    }
    if (alone && d.phase === 'settled' && !seen.flip) {
      // the projector may come or go in the middle of a party
      seen.flip = 1;
      order({ type: 'mode', phones: false });
      await until(() => phone.isVisible('#solo.lean'), 'the plain phone');
      order({ type: 'mode', phones: true });
      await until(() => phone.isVisible('#solo:not(.lean)'), 'the whole game on the phone');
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
  const winners = await host.evaluate(
    async (bytes) => (await Xlsx.read(new Uint8Array(bytes).buffer))[0].rows.map((r) => r.cells),
    [...fs.readFileSync(await file.path())],
  );
  assert.equal(winners.length, total + 1);
  assert.match(winners[1].slice(2, 5).join(), /^00\d\d,แขก \d+,D-only$/);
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
