/* Robots on the real server: a room full of guests, with a clock on everything they do. How to start them: docs/rehearsal.md

     HOST_KEY=... node game/tests/robots.js <address> <mode> [name=value ...]

   alone   robots are everybody: the host, the guests and the big screen. Also the worst moments: all join at once, all press
           at once, and the whole room loses its signal. Ends by itself, and leaves the server empty.
   host    you are the host. Robots are the guests, except `real` of them, which are for real phones.
   play    you are a guest. A robot is the host and waits until `real` phones are in. It leaves time to read.

   guests=70, real=3, games=minority,sell,guess,stop, screen=yes (no: every phone shows the game), bad=5 (how many in a
   hundred have a line that dies now and then), minutes=40 (the most it takes), wait=10 (minutes for the real phones)

   A robot is js/line.js, as on a real phone, with a finger from games/<name>/play.js. It has no page: how smooth the pages are
   is what tests/perf.js measures.
   Robots only touch a party of made-up guests. They stop as soon as they see any other name, and whatever they send says
   `robot`, so the server refuses it when the real list came a moment before.
   Nothing here may print a name, a code or a key: on GitHub everybody can read it. */
const fs = require('node:fs'),
  { monitorEventLoopDelay } = require('node:perf_hooks');
require('./load.js');
require('../js/line.js');
const { Engine, Line, Text } = globalThis,
  ALL = require('../games/order.json'),
  PLAY = Object.fromEntries(ALL.map((g) => [g, require(`../games/${g}/play.js`)]));
Text.lang = 'th';

const MODES = ['alone', 'host', 'play'],
  QUIET = ['lobby', 'intro', 'winners', 'settled', 'end'],
  now = () => performance.now(),
  nap = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---- what to do ---- */
const [address, mode, ...more] = process.argv.slice(2),
  opt = { guests: 70, real: 3, games: ALL.join(), screen: 'yes', bad: 5, minutes: 40, wait: 10 };
const stop = (why) => {
  console.error(why);
  process.exit(1);
};
for (const x of more) {
  const [k, v] = x.split('=');
  if (!(k in opt) || v === undefined) stop(`I do not know "${x}". Known: ${Object.keys(opt).join(', ')}`);
  if (v !== '') opt[k] = v;
}
if (!address || !MODES.includes(mode)) stop('Say the address, and one of: ' + MODES.join(', '));
const web = /^https?:\/\/[^/\s]+/.exec(address); // an error of Node would print the address
if (!web) stop('The address must begin with https://');
for (const k of ['guests', 'real', 'bad', 'minutes', 'wait'])
  if (!/^\d+$/.test(opt[k])) stop(k + ' must be a whole number');
const url = web[0],
  key = process.env.HOST_KEY,
  N = +opt.guests,
  real = mode === 'alone' ? 0 : +opt.real,
  games = opt.games.split(',').filter(Boolean),
  phonesOnly = opt.screen === 'no';
if (!key) stop('HOST_KEY is not set');
if (!(N >= 10 && N <= 100) || !(real >= 0 && real < N - 5)) stop('guests is 10 to 100, and real is fewer than that');
if (!games.length || games.some((g) => !ALL.includes(g))) stop('games are: ' + ALL.join());

/* ---- the clock ---- */
const began = now(),
  busy = monitorEventLoopDelay({ resolution: 10 }),
  took = { ping: [], ack: [], rush: [], back: [], room: [], gap: [] },
  // turn: { at: when the host pressed, from, to: when the desk saw it, first: { robot: when, or null if its line was bad } }
  scenes = new Map(),
  sum = { sent: 0, wrong: 0, lines: 0, again: 0, messages: 0, realDrops: 0 };
let blackout = false; // while the room has no signal nothing is measured, except how fast it comes back
busy.enable();
const say = (x) => {
  const s = Math.round((now() - began) / 1000);
  console.log(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}  ${x}`);
};

/* ---- one page: its network and its line ---- */
function page(hello, news, more = {}) {
  const b = { last: null, away: 0, lines: new Set(), waits: null, asked: 0, n: 0, own: new Map() };
  b.well = () => !blackout && !b.lame && !b.waits;
  const socket = () => {
    const mine = { send() {}, close() {} };
    if (b.last && b.well()) sum.again++; // the line was cut, or the answer was slow, and nobody here wanted it
    if (now() < b.away) return mine; // no network: it never opens and nobody says so
    const w = new WebSocket(url.replace(/^http/, 'ws') + '/ws', { headers: { Origin: url } }),
      l = { dead: false, done: false };
    sum.lines++;
    b.lines.add(l);
    w.onerror = () => {};
    w.onopen = () => !l.dead && !l.done && mine.onopen && mine.onopen();
    w.onclose = (e) => {
      b.lines.delete(l);
      if (l.dead || l.done) return;
      if (mine.onclose) mine.onclose(e);
    };
    w.onmessage = (e) => {
      if (l.dead || l.done) return;
      const t = now();
      if (b.waits) {
        if (t >= b.waits.from) b.waits.into.push(t - b.waits.from);
        b.waits = null;
      }
      if (e.data === 'pong') {
        if (b.asked && b.well()) took.ping.push(t - b.asked);
        b.asked = 0;
      } else if (e.data.startsWith('{"ok":')) answered(b, JSON.parse(e.data).ok, t);
      if (mine.onmessage) mine.onmessage(e);
    };
    mine.send = (x) => {
      if (l.dead) return;
      sum.messages++;
      if (x === 'ping') b.asked = now();
      w.send(x);
    };
    mine.close = () => {
      l.done = true;
      w.close();
    };
    return mine;
  };
  b.line = Line.make({
    socket,
    hello: () => hello,
    keep: (a) => (hello.hello === 'phone' ? 60000 : ['next', 'pause', 'more'].includes(a.type) ? 10000 : 120000), // as js/live.js
    busy: () => !!b.phase && !QUIET.includes(b.phase),
    trouble() {},
    refused(why) {
      b.out = true; // for a phone: the host erased the party
      b.line.stop();
      if (hello.hello === 'phone') return;
      trouble =
        { key: 'รหัสพิธีกรไม่ตรงกับที่ตั้งไว้ใน Cloudflare (HOST_KEY)', nokey: 'ยังไม่ได้ตั้ง HOST_KEY ใน Cloudflare' }[
          why
        ] || 'เซิร์ฟเวอร์ไม่ให้เข้า: ' + why;
      leave();
    },
    news(m) {
      const first = !b.last;
      b.last = m;
      news(m, first, b);
    },
  });
  b.send = (a, note) => {
    const x = { n: ++b.n, at: now(), turn: b.last && b.last.turn, ok: 0, well: b.well(), dark: blackout, ...note };
    b.own.set(x.n, x);
    if (note) sum.sent++;
    b.line.send(a);
    return x;
  };
  /* everything that is open now is dead, and there is no network for so long. Nobody is told, like a phone that left the wifi */
  b.kill = (ms, into) => {
    for (const l of b.lines) l.dead = true;
    b.asked = 0;
    b.away = now() + ms;
    b.waits = { from: b.away, into };
  };
  b.start = () => {
    b.line.start();
    b.clock = setInterval(b.line.tick, 250);
  };
  return Object.assign(b, more);
}
/* the server has this press */
function answered(b, n, t) {
  const x = b.own.get(n);
  if (!x || x.ok) return;
  x.ok = t;
  if (x.rush === undefined) return;
  if (x.well && b.well()) (x.rush ? took.rush : took.ack).push(t - x.at);
}

/* ---- a guest ---- */
function robot(code, lame) {
  const b = page(
    { hello: 'phone', code },
    (x, first) => {
      if (!x.m) return;
      const { m, turn } = x,
        v = m.v,
        t = now();
      b.phase = v.paused ? 'lobby' : v.phase; // a page that rests asks less often
      if (first) b.joined = t;
      if (first || v.phase === 'lobby') b.turn = turn;
      if (b.turn === turn) return checks(b, m);
      b.turn = turn;
      scene(turn).first.set(b, b.well() ? t : null);
      checks(b, m);
      const move = v.game && PLAY[v.game].online(v, m);
      if (move) finger(b, turn, move);
      if (v.phase === 'offer' && m.w)
        setTimeout(
          () => b.last.turn === turn && b.send({ type: 'answer', risk: Math.random() < 0.3, turn }, { rush: false }),
          800 + Math.random() * 6000,
        );
    },
    { lame },
  );
  return b;
}
/* what the game asks of its guests now */
const asks = (v) => v.game && PLAY[v.game].online(v, { pool: true });
const together = ({ after: [from, to] }) => from + (to - from) * 0.3;
const scene = (turn) => {
  if (!scenes.has(turn)) scenes.set(turn, { at: 0, from: 0, to: 0, dark: false, first: new Map() });
  return scenes.get(turn);
};
/* People press at different moments. When robots are alone, three of four press within a third of a second: the worst for the server */
function finger(b, turn, move) {
  const rush = mode === 'alone' && robots.indexOf(b) % 4 !== 0,
    [from, to] = move.after,
    wait = rush ? together(move) + Math.random() * 300 : from + Math.random() * (to - from);
  setTimeout(() => {
    if (b.out || b.last.turn !== turn) return;
    b.pressed = b.send({ ...move.a(b.last.m), turn }, { rush });
  }, wait);
}
/* Whoever pressed long before the time was up did not give up the round, whatever the server said about the press. After a
   lost signal the phone needs a while to be back */
function checks(b, m) {
  const x = b.pressed;
  if (
    m.skip &&
    !b.skip &&
    x &&
    !b.lame &&
    b.turn > x.turn &&
    b.turn - x.turn < 3 &&
    now() - x.at > (x.dark ? 10000 : 3000)
  ) {
    sum.wrong++;
    say(`ผิดปกติ: กดก่อนหมดเวลานานแล้ว แต่ถูกนับว่าสละสิทธิ์ (${m.v.game}, ${m.skip})`);
  }
  b.skip = m.skip;
}

/* ---- numbers ---- */
const at = (list, share) => {
  const a = [...list].sort((x, y) => x - y);
  return a.length ? a[Math.min(a.length - 1, Math.ceil(a.length * share) - 1)] : null;
};
const ms = (x) => (x == null ? '-' : x < 1000 ? `${Math.round(x)} ms` : `${(x / 1000).toFixed(1)} วิ`),
  usual = (list) => (list.length > 1 ? [0.5, 0.95, 1] : [1]).map((x) => ms(at(list, x))).join(' / ');

/* one phone that opens the page for the first time: the page, then everything it names */
async function load() {
  const t = now(),
    get = async (u) => {
      const r = await fetch(u);
      if (!r.ok) throw new Error(`${new URL(u).pathname}: ${r.status}`);
      return r.text();
    },
    from = url + '/play',
    html = await get(from),
    files = [...html.matchAll(/(?:src|href)="([^":#?]+\.(?:js|css)[^"]*)"/g)].map((x) => new URL(x[1], from).href);
  await Promise.all(files.map(get));
  if (files.length < 5) throw new Error('/play does not look like the guest page');
  return now() - t;
}

/* ---- the evening ---- */
let desk = null,
  host,
  screen,
  robots = [],
  finished = false,
  over = false, // the report is written
  trouble = '',
  joined = null,
  opening = null;
const until = async (f, what, most = 45000) => {
  for (const end = now() + most; !f(); await nap(50)) if (now() > end) throw new Error('รอนานเกินไป: ' + what);
};
/* `robot`: the server then does it only while every guest is made up */
const order = (a) => over || host.send({ ...a, robot: true }),
  next = () => {
    const to = scene(desk.turn + 1);
    to.at = to.at || now(); // from the first press, if one was not enough
    order({ type: 'next', turn: desk.turn });
  };
const made = () => desk.d.guests.every(Engine.madeUp);

async function party() {
  host = page({ hello: 'host', key }, (m) => {
    if (!m.d && !m.empty) return;
    const was = desk;
    desk = m;
    host.phase = m.d && m.d.phase;
    if (m.d && !made()) {
      trouble =
        trouble ||
        'บนเซิร์ฟเวอร์มีรายชื่อที่หุ่นยนต์ไม่ได้สร้าง จึงหยุดและไม่แตะอะไรเลย ถ้าเป็นรายชื่อที่ไม่ใช้แล้ว ให้ล้างเองที่หน้าพิธีกร แล้วเริ่มใหม่';
      return leave();
    }
    if (m.d && m.d.phase !== 'lobby' && !scene(m.turn).from) {
      Object.assign(scene(m.turn), { from: now(), dark: blackout });
      if (was && scenes.has(was.turn)) scene(was.turn).to = now();
    }
    // real phones: how often the server lost them
    if (was && was.d && m.d)
      for (const p of m.d.guests.slice(N - real)) {
        const b = was.d.guests[p.id - 1];
        if (b && b.phone === 'on' && p.phone === 'off') sum.realDrops++;
      }
  });
  host.start();
  await until(() => desk, 'เซิร์ฟเวอร์ตอบ ตรวจที่อยู่เว็บอีกครั้ง');
  if (over) return;
  // the host may have prepared prizes and games for made-up guests. An evening that was left in the middle starts again
  const keep = mode === 'host' && desk.d && desk.d.guests.length === N && desk.d.phase === 'lobby';
  if (desk.d && !keep) {
    order({ type: 'erase', word: 'RESET' });
    await until(() => desk.empty, 'ล้างข้อมูลจำลองรอบก่อน');
  }
  if (!keep) {
    order({
      type: 'setup',
      phones: phonesOnly,
      guests: Array.from({ length: N }, (_, i) => ({ name: 'แขก ' + (i + 1) })),
      rounds: games.map((game, r) => ({
        game,
        prizes: Array.from({ length: r && r === games.length - 1 ? 4 : 7 }, (_, i) => `ของทดสอบ ${r + 1}.${i + 1}`),
      })),
      quiz: { ask: 'รวมอายุงานของทุกคนได้กี่ปี?', unit: 'ปี', answer: 512 },
    });
    await until(() => desk.d, 'ตั้งค่างาน');
  }
  const { codes } = desk;
  for (const p of desk.d.guests.slice(0, N - real)) if (!p.here) order({ type: 'here', id: p.id, on: true });
  await until(() => desk.d.guests.slice(0, N - real).every((p) => p.here), 'ลงทะเบียนครบ');
  say(`ลงทะเบียนหุ่นยนต์ ${N - real} คนแล้ว${real ? ` เหลือ ${real} คนสุดท้ายไว้ให้มือถือจริง` : ''}`);

  if (mode !== 'host') {
    screen = page({ hello: 'screen', key }, (m) => {
      const v = m.v,
        t = now(),
        moving = v && !v.paused && v.left > 1500 && !QUIET.includes(v.phase);
      if (moving && screen.moving && !blackout) took.gap.push(t - screen.at);
      screen.moving = moving;
      screen.at = t;
      screen.phase = v && v.phase;
    });
    screen.start();
  }

  const lame = Math.round(((N - real) * opt.bad) / 100);
  robots = Array.from({ length: N - real }, (_, i) => robot(codes[i + 1], i < lame));
  const here = () => robots.filter((b) => b.last).length,
    t = now();
  if (mode === 'alone') robots.forEach((b) => b.start());
  else robots.forEach((b) => setTimeout(b.start, Math.random() * 15000));
  await until(() => here() === robots.length, 'มือถือหุ่นยนต์เข้าครบ');
  joined = mode === 'alone' ? now() - t : null;
  say(`มือถือหุ่นยนต์เข้าครบ ${robots.length} เครื่อง${joined ? ' พร้อมกันใน ' + ms(joined) : ''}`);
  for (const b of robots.filter((x) => x.lame))
    (async () => {
      while (!finished) {
        await nap(15000 + Math.random() * 25000);
        if (!blackout && !finished && !b.waits) b.kill(3000 + Math.random() * 9000, took.back);
      }
    })();

  if (mode === 'play') await phones();
  if (mode === 'host') say('พร้อมแล้ว คุณเริ่มเกมได้เลยที่หน้าพิธีกร');
  await show();
}

/* the robot host waits for the real phones */
async function phones() {
  const on = () => desk.d.guests.slice(N - real).filter((p) => p.phone === 'on' || p.noPhone).length;
  if (!real) return;
  say(`รอมือถือจริง ${real} เครื่อง: เปิดหน้า /checkin แตะ แขก ${N - real + 1} ถึง แขก ${N} แล้วสแกน QR`);
  for (const [end, was] = [now() + opt.wait * 60000, { n: -1 }]; on() < real && now() < end; await nap(300))
    if (on() !== was.n) say(`มือถือจริงเข้าแล้ว ${(was.n = on())} จาก ${real}`);
  say(on() < real ? 'หมดเวลารอ เริ่มเท่าที่มี' : 'มือถือจริงครบแล้ว เริ่มใน 10 วินาที');
  await nap(10000);
}

/* how long the robot host lets a scene stand: people read, robots do not */
const pace = (phase) => (mode === 'play' ? { intro: 14000, winners: 6000, settled: 9000 }[phase] || 5000 : 1500);
async function show() {
  const end = now() + opt.minutes * 60000,
    seen = new Set();
  let was = -1,
    since = 0,
    dark = false;
  for (; desk.d && desk.d.phase !== 'end'; await nap(50)) {
    if (now() > end) throw new Error(`ครบ ${opt.minutes} นาทีแล้ว เกมยังไม่จบ อยู่ที่ ${desk.d.phase}`);
    const { d } = desk,
      { turn } = desk;
    if (turn !== was) {
      was = turn;
      since = now();
      if (d.r >= 0 && !seen.has(d.r)) {
        seen.add(d.r);
        say(`รอบ ${d.r + 1} จาก ${d.rounds.length}: ${Text.t(d.rounds[d.r].game + '_name')}`);
      }
    }
    // the whole room loses its signal once, a second before most of them press, in a scene that leaves time to come back
    const move = mode === 'alone' && !dark && asks(d.view);
    if (move && d.view.left > 12000 && now() - since > together(move) - 1000) {
      dark = true;
      await noSignal();
      since = now();
      continue;
    }
    if (mode === 'host' || !d.todo || d.paused || d.view.left != null) continue;
    if (now() - since < pace(d.phase)) continue;
    next();
    // the desk hears of it, or the press came too late: then look again
    for (const wait = now() + 3000; now() < wait && desk.d && desk.turn === turn; ) await nap(20);
  }
  if (!desk.d) throw new Error('มีคนล้างข้อมูลที่หน้าพิธีกร');
  await nap(1500);
  if (mode === 'host') return;
  const won = desk.d.guests.filter((p) => p.won),
    prizes = desk.d.rounds.reduce((n, r) => n + r.prizes.length, 0),
    total = Math.min(prizes, desk.d.guests.filter((p) => p.here).length); // a small party has a prize for everyone
  if (won.length !== total || new Set(won.map((p) => p.won.r + '/' + p.won.prize)).size !== total)
    throw new Error(`ควรมีผู้ชนะ ${total} คน แต่มี ${won.length} คน`);
}
async function noSignal() {
  say('ทดสอบเน็ตหลุดทั้งห้อง 3 วินาที');
  blackout = scene(desk.turn).dark = true;
  for (const b of robots) b.kill(3000, took.room);
  await until(() => robots.every((b) => !b.waits), 'ทั้งห้องกลับมาออนไลน์');
  await until(() => desk.d.guests.every((p) => p.phone === 'on'), 'เซิร์ฟเวอร์เห็นทุกเครื่อง');
  say(`กลับมาครบทุกเครื่อง เครื่องสุดท้ายใช้ ${ms(at(took.room, 1))} หลังเน็ตกลับมา`);
  await nap(1000);
  blackout = false;
}

/* ---- the report ---- */
function report() {
  const spread = [],
    whole = [];
  const alone = mode === 'alone';
  let missed = 0;
  for (const { at: pressed, from, to, dark, first } of scenes.values()) {
    if (dark || !from) continue; // the room had no signal
    const t = [...first.values()].filter((x) => x != null);
    if (t.length > 1) spread.push(Math.max(...t) - Math.min(...t));
    if (t.length && pressed) whole.push(Math.max(...t) - pressed);
    // a scene that stood for a while must have reached every phone that was in and had a signal
    if ((to || now()) - from > 1500) missed += robots.filter((b) => !b.lame && b.joined < from && !first.has(b)).length;
  }
  // pressed long ago, and the server never said that it came
  const lost = robots.flatMap((b) => [...b.own.values()]).filter((x) => !x.ok && now() - x.at > 15000).length;
  const stuck = robots.filter((b) => b.waits && now() - b.waits.from > 15000).length;
  const row = [];
  /* limit: slower than this is worth a look. hard: more than this is broken, and the run fails */
  const add = (what, list, limit, share = 0.95, none = 'ไม่ได้วัด ควรดู') =>
      row.push([
        what,
        list.length ? usual(list) : '-',
        'ไม่เกิน ' + ms(limit),
        !list.length ? none : at(list, share) <= limit ? 'ดี' : 'ช้า ควรดู',
      ]),
    hard = (what, n) => row.push([what, n + '', '0', n ? 'ผิดปกติ' : 'ดี']);
  add('เปิดหน้าแขกครั้งแรก', opening ? [opening] : [], 3000);
  if (alone) add('ทุกเครื่องเข้าพร้อมกัน จนครบ', joined ? [joined] : [], 5000);
  add('ไปกลับเปล่าๆ จากเครื่องหุ่นยนต์ถึงเซิร์ฟเวอร์', took.ping, 400);
  add('กดแล้วเซิร์ฟเวอร์รับ', took.ack, 500);
  if (alone) add(`${Math.floor((robots.length * 3) / 4)} เครื่องกดพร้อมกัน แล้วเซิร์ฟเวอร์รับ`, took.rush, 1000);
  if (mode !== 'host') add('พิธีกรกด จนเครื่องสุดท้ายเปลี่ยนฉาก', whole, 1000);
  add('เปลี่ยนฉาก เครื่องแรกถึงเครื่องสุดท้าย', spread, 500);
  if (mode !== 'host') add('จอใหญ่ได้ข้อมูลใหม่ทุก', took.gap, 1000, 1);
  if (alone) add('เน็ตหลุดทั้งห้อง กลับมาครบใน', took.room, 10000, 1, 'ไม่ได้ทดสอบ เกมที่เลือกสั้นไป');
  add('เครื่องเน็ตแย่ กลับมาใน', took.back, 10000, 0.95, 'ไม่ได้ทดสอบ');
  hard('เครื่องที่ต่อกลับไม่ได้', stuck);
  hard('เครื่องที่ไม่ได้รับฉากใหม่', missed);
  row.push(['การกดที่หาย', `${lost} จาก ${sum.sent}`, '0', lost || !sum.sent ? 'ผิดปกติ' : 'ดี']);
  hard('กดทันแต่ถูกนับว่าสละสิทธิ์', sum.wrong);
  row.push(['สายที่ต้องต่อใหม่ โดยไม่ได้สั่งให้หลุด', sum.again + '', '0', sum.again ? 'ควรดู' : 'ดี']);
  if (real) row.push(['มือถือจริงหลุดระหว่างงาน', sum.realDrops + ' ครั้ง', '', '']);
  const lag = busy.percentile(99) / 1e6,
    s = Math.round((now() - began) / 1000),
    bad = !!trouble || row.some((r) => r[3] === 'ผิดปกติ'),
    begun = robots.length > 0;
  const numbers = [
    `หุ่นยนต์ ${robots.length} เครื่อง${real ? ` กับที่เว้นไว้ให้มือถือจริง ${real} เครื่อง` : ''}, ${games.length} เกม, ${phonesOnly ? 'ไม่มีจอใหญ่' : 'มีจอใหญ่'}, ใช้เวลา ${Math.floor(s / 60)} นาที ${s % 60} วินาที`,
    '',
    '| เรื่อง | ครึ่งหนึ่ง / 95% / ช้าสุด | เกณฑ์ | ผล |',
    '|---|---|---|---|',
    ...row.map((r) => `| ${r.join(' | ')} |`),
    '',
    `โควตาฟรีที่ใช้โดยประมาณ: ${Math.ceil(sum.messages / 20 + sum.lines)} จาก 100,000 ครั้งต่อวัน (ยอดจริงดูใน Cloudflare)`,
    ...(lag > 60 ? ['', `เครื่องที่รันหุ่นยนต์ทำงานหนัก (ค้าง ${ms(lag)}) ตัวเลขข้างบนอาจช้ากว่าจริง`] : []),
  ];
  const out = [
    `## ผลซ้อม: ${trouble ? 'ไม่จบ' : bad ? 'พบข้อผิดปกติ' : row.some((r) => /ควรดู/.test(r[3])) ? 'เล่นจบครบ แต่มีจุดที่ควรดู' : 'ผ่าน'}`,
    '',
    ...(trouble ? [`**หยุดเพราะ:** ${trouble}`, ''] : []),
    ...(begun ? numbers : []),
  ].join('\n');
  console.log('\n' + out);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out + '\n');
  return bad ? 1 : 0;
}

async function leave() {
  if (over) return;
  over = finished = true;
  const code = report();
  // robots alone leave an empty server. After a rehearsal with people the winners stay, to look at
  if (mode === 'alone' && desk && desk.d && made()) {
    host.send({ type: 'erase', word: 'RESET', robot: true });
    for (const end = now() + 3000; now() < end && !desk.empty; ) await nap(50);
  }
  process.exit(code);
}
for (const sign of ['SIGINT', 'SIGTERM'])
  process.on(sign, () => {
    trouble = trouble || 'มีคนสั่งหยุด';
    leave();
  });
(async () => {
  opening = await load().catch((e) => {
    throw new Error(`เปิดหน้าแขกไม่ได้ ตรวจที่อยู่เว็บ (${e.message})`);
  });
  say(`เปิดหน้าแขกได้ ใช้ ${ms(opening)}`);
  await party();
})()
  .catch((e) => (trouble = e.message))
  .then(leave);
