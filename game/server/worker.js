/* The real party. One Durable Object holds the only state and runs the same rules as the trial (js/engine.js).
   Phones and screens say what they want over a WebSocket; this decides, and sends each of them only what it may know. */
import { DurableObject } from 'cloudflare:workers';
import '../js/games.js';
import '../js/engine.js';
import '../js/line.js';
/* games: written by tools/games.js */
import '../games/minority/rules.js';
import '../games/sell/rules.js';
import '../games/guess/rules.js';
import '../games/stop/rules.js';
/* end games */
const { cut, changes, differ } = globalThis.Line;
const E = globalThis.Engine,
  MOVES = Object.values(globalThis.Games.rules).flatMap((g) => Object.keys(g.moves)),
  PHONE = MOVES,
  HOST = ['next', 'pause', 'more', 'mode', 'game', 'plan', 'dummy', 'add', 'here', 'got', 'quiz', 'redraw', ...MOVES];
const CHECKIN = ['here', 'add']; // the check-in page can do no more than this
const AWAY = 5000, // a phone that drops may come back within this time
  SOON = 200,
  CLOCK = 150,
  BACK = 3000, // what comes this soon on a new line was pressed on the one that died
  SILENT = 75000; // a phone asks every few seconds, or every minute while its page is hidden. After this it is gone
const ASKS = 100; // staff numbers looked up in a minute, by everybody together: guests need far fewer, a list of all names far more
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // no 0/O, 1/I/L or U
const newCode = () => Array.from({ length: 8 }, () => LETTERS[Math.floor(rng() * LETTERS.length)]).join('');
const clean = (x) =>
  String(x || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
const line = (x, n) =>
  String(x == null ? '' : x)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
const person = (x) => {
  const p = typeof x === 'string' ? { name: x } : x || {};
  return { staff: line(p.staff, 20), name: line(p.name, 40), dept: line(p.dept, 40) };
};
async function same(a, b) {
  // compares in constant time
  const [x, y] = await Promise.all(
    [a, b].map((v) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(v)))),
  );
  return crypto.subtle.timingSafeEqual(x, y);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/') return Response.redirect(url.origin + '/play', 302);
    if (url.pathname !== '/ws') return env.ASSETS.fetch(req);
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket only', { status: 426 });
    const from = req.headers.get('Origin');
    if (!from || new URL(from).host !== url.host) return new Response('Wrong origin', { status: 403 });
    return env.PARTY.get(env.PARTY.idFromName('party'), { locationHint: 'apac' }).fetch(req); // near the guests, whoever opens it first
  },
};

export class Party extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.d = null;
    this.sent = new Map();
    this.named = new Map();
    this.parts = new Map(); // what each page was told last: a phone in pieces, the others as plain values
    this.acted = {}; // how many have pressed, as it was told last
    this.later = null;
    this.byCode = { of: null, map: new Map() };
    this.clock = null;
    this.last = Date.now();
    this.beats = 0;
    this.saved = 0;
    this.asks = { n: 0, since: 0 };
    this.told = -1; // the turn that everyone has heard of
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.d = (await ctx.storage.get('party')) || null;
      const d = this.d;
      const lost = d && d.setup.rounds.filter((r) => !E.GAMES.includes(r.game)); // a game that was taken out since
      if (lost) for (const r of lost) r.game = E.GAMES[0];
      if (d && (d.s.v !== E.VERSION || lost.length)) this.fresh(d.s.guests); // the rules changed shape: keep the guests, start the draw again
      if (d)
        setTimeout(() => {
          for (const p of d.s.guests) if (p.phone === 'on' && !this.online(p.id)) this.away(p.id);
          this.push(true);
        }, AWAY);
      this.run(); // a restart in the middle of a game carries on
    });
  }

  /* d: { setup: { guests, rounds, quiz }, codes: { id: code }, s, turn, heard: { page: number } } */
  fresh(old) {
    const d = this.d;
    d.s = E.create({
      guests: d.setup.guests.map((x) => ({ ...person(x), here: false, phone: 'none' })),
      rounds: d.setup.rounds,
      quiz: d.setup.quiz,
      phones: d.setup.phones,
      dummy: d.setup.dummy,
    });
    const codes = {},
      pool = (old || []).slice();
    for (const p of d.s.guests) {
      // the same person keeps the code, and is still checked in. The staff number says who it is, else the name does
      const tests = [
        (x) => p.staff && x.staff === p.staff,
        (x) => !(p.staff && x.staff) && x.name === p.name && x.dept === p.dept,
        (x) => !(p.staff && x.staff) && x.name === p.name,
      ];
      const i = tests.reduce((at, f) => (at < 0 ? pool.findIndex(f) : at), -1);
      if (i < 0) continue;
      const [was] = pool.splice(i, 1);
      p.here = was.here;
      p.phone = was.phone;
      p.noPhone = !!was.noPhone;
      if (d.codes[was.id]) codes[p.id] = d.codes[was.id];
    }
    d.codes = codes;
    d.turn = (d.turn || 0) + 1;
    this.fillCodes();
  }
  fillCodes() {
    for (const p of this.d.s.guests) if (!this.d.codes[p.id]) this.d.codes[p.id] = newCode();
  }
  /* who has this code. Asked for every phone at every message, so the list is turned round once and kept */
  idOf(code) {
    if (!this.d || !code) return null;
    const { codes } = this.d;
    if (this.byCode.of !== codes || !this.byCode.map.has(code))
      this.byCode = { of: codes, map: new Map(Object.entries(codes).map(([id, c]) => [c, +id])) };
    return this.byCode.map.get(code) || null;
  }
  /* who a guest means by what they typed: a staff number, or the code of somebody who has none */
  typed(text) {
    if (!this.d) return null;
    const { guests } = this.d.s;
    return E.byStaff(guests, line(text, 40)) || guests.find((p) => p.id === this.idOf(clean(text))) || null;
  }
  who(ws) {
    return ws.deserializeAttachment() || {};
  }
  /* the number of the last press of each page, so that one sent twice counts once */
  heard() {
    return this.d ? (this.d.heard = this.d.heard || {}) : {};
  }
  /* saved together with what the press changes, so it holds even if the server starts again. The pages heard last are kept */
  hear(me, n) {
    const h = this.heard();
    delete h[me];
    h[me] = n;
    for (const old of Object.keys(h).slice(0, -300)) delete h[old];
  }
  online(id) {
    return this.ctx.getWebSockets().some((w) => {
      const a = this.who(w);
      return a.role === 'phone' && w.readyState === 1 && this.idOf(a.code) === id;
    });
  }
  away(id) {
    const p = this.d && E.guest(this.d.s, id);
    if (p && p.phone === 'on') E.act(this.d.s, { type: 'phone', id, on: 'off' }, rng);
  }
  save() {
    this.saved = Date.now();
    return this.d ? this.ctx.storage.put('party', this.d) : this.ctx.storage.deleteAll();
  }

  /* ---- time: it runs only while something on the screen is counting ---- */
  moving() {
    return !!this.d && E.moving(this.d.s);
  }
  run() {
    if (this.clock || !this.moving()) return;
    this.last = Date.now();
    this.clock = setInterval(() => {
      const s = this.d && this.d.s;
      if (s) {
        this.tick();
        this.beats++;
        const turned = this.told !== this.d.turn; // here, or when a press found the time to be up
        if (Date.now() - this.saved > 2000) this.save();
        if (this.beats % 100 === 0) this.sweep();
        if (turned || this.beats % 2 === 0) this.push(turned || this.beats % 6 === 0);
      }
      if (!this.moving()) {
        clearInterval(this.clock);
        this.clock = null;
        this.push(true);
        this.save();
      }
    }, 100);
  }
  tick() {
    const s = this.d.s,
      now = Date.now(),
      was = s.phase;
    if (this.clock) E.tick(s, Math.min(1000, Math.max(0, now - this.last)), rng);
    this.last = now;
    if (s.phase === was) return;
    this.d.turn++;
    this.save(); // before anybody hears of it: what is sent waits until this is written
  }

  /* ---- people ---- */
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ since: Date.now() });
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, text) {
    const at = this.who(ws);
    if (typeof text !== 'string' || text.length > (at.role === 'host' ? 60000 : 1000))
      return ws.close(1009, 'Too long');
    let m;
    try {
      m = JSON.parse(text);
    } catch (e) {
      return;
    }
    if (!m || typeof m !== 'object') return;
    if (m.hello) return this.hello(ws, m);
    if (!at.role || !m.a || typeof m.a !== 'object') return;
    // a page numbers its presses and sends one again when it had no answer: the line may have died before or after it came
    const n = Number.isInteger(m.n) && at.me ? m.n : 0;
    if (!n || n > (this.heard()[at.me] || 0)) {
      if (n) this.hear(at.me, n);
      try {
        await this.does(at, m.a, ws);
      } catch (e) {
        console.error('Action failed', m.a.type, e);
      }
    }
    if (n && ws.readyState === 1) ws.send(`{"ok":${n}}`); // also when it was refused: asking again would not help
  }
  /* A phone without power says no goodbye. Every page asks (js/line.js), so whoever has not done so for a long time is gone.
     Also a line that died before it said who it is, and a desk or a screen */
  sweep() {
    for (const ws of this.ctx.getWebSockets()) {
      const { since } = this.who(ws),
        asked = this.ctx.getWebSocketAutoResponseTimestamp(ws);
      if (ws.readyState !== 1 || Date.now() - Math.max(since || 0, +asked || 0) < SILENT) continue;
      ws.close(4002, 'Silent');
      this.gone(ws);
    }
  }
  async hello(ws, m) {
    if (this.who(ws).role) return;
    const me = line(m.me, 20),
      since = Date.now();
    const no = async (why) => {
      await new Promise((r) => setTimeout(r, 800));
      ws.send(JSON.stringify({ no: why }));
      ws.close(4001, why);
    };
    if (m.hello === 'who') {
      // before a phone joins with a typed number: whose is it? It joins with the code only after its owner said "that is me"
      if (since - this.asks.since > 60000) this.asks = { n: 0, since };
      if (++this.asks.n > ASKS) return no('busy');
      const p = this.typed(m.code);
      if (!p) return no('code');
      if (!p.here) return no('away');
      ws.send(JSON.stringify({ who: p.name, code: this.d.codes[p.id], used: this.online(p.id) }));
      return ws.close(1000, 'Told');
    }
    if (m.hello === 'phone') {
      const code = clean(m.code),
        id = this.idOf(code);
      if (!id) return no('code');
      ws.serializeAttachment({ role: 'phone', code, me, since, parts: m.parts === 2 });
      E.act(this.d.s, { type: 'phone', id, on: 'on' }, rng);
      this.save();
    } else if (['host', 'screen', 'checkin'].includes(m.hello)) {
      const { HOST_KEY, CHECKIN_KEY } = this.env;
      if (!HOST_KEY) return no('nokey');
      // the host's password opens every page, the one for check-in only its own
      const ok =
        (await same(m.key, HOST_KEY)) || (m.hello === 'checkin' && !!CHECKIN_KEY && (await same(m.key, CHECKIN_KEY)));
      if (!ok) return no('key');
      ws.serializeAttachment({ role: m.hello, me, since, parts: m.parts === 2 });
    } else return no('code');
    // the same page on a new line: its old one is dead, even if nobody told us
    for (const w of this.ctx.getWebSockets()) {
      if (me && w !== ws && this.who(w).me === me) w.close(4000, 'Joined again');
    }
    this.sweep();
    this.push(true, ws);
    this.soon();
  }
  webSocketClose(ws, code) {
    this.gone(ws);
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch (e) {
      /* closed already */
    }
  }
  webSocketError(ws) {
    this.gone(ws);
  }
  gone(ws) {
    this.sent.delete(ws);
    this.named.delete(ws);
    this.parts.delete(ws);
    const { role, code } = this.who(ws);
    if (role === 'phone')
      setTimeout(() => {
        const id = this.idOf(code);
        if (id && !this.online(id)) {
          this.away(id);
          this.save();
          this.soon();
        }
      }, AWAY); // a short drop is forgiven
  }

  async does(at, a, ws) {
    const d = this.d;
    if (at.role === 'phone') {
      const id = this.idOf(at.code);
      if (!id || !PHONE.includes(a.type)) return;
      this.tick();
      if (a.turn != null && a.turn !== d.turn) return; // sent again after the scene changed: it was meant for another question
      if (!E.act(d.s, { ...a, id, late: Date.now() - at.since < BACK }, rng)) return;
      this.save();
      // while time runs everyone hears it at the next beat, a fifth of a second away at most, but whoever pressed hears it now.
      // Seventy presses in one moment were seventy rounds of messages to seventy phones
      this.push(false, ws);
      if (!this.clock) this.soon(); // the host holds the game: no beat comes, and the desk waits for exactly this press
      return;
    }
    // a robot says that it is one. The real list may arrive at any moment, so this is decided here and not by the robot
    if (a.robot && d && !d.s.guests.every(E.madeUp)) return;
    if (at.role === 'host' && ['setup', 'again', 'erase'].includes(a.type)) return this.manage(a);
    const may = { host: HOST, checkin: CHECKIN, screen: d && d.s.phase === 'lobby' ? [] : ['next'] }; // the host's desk opens the evening
    if (!d || !may[at.role].includes(a.type)) return;
    this.tick();
    if (a.type === 'next' && a.turn !== d.turn) return; // two hosts, or a double press: only the first counts
    if (!E.act(d.s, a, rng)) return this.push(true);
    if (a.type === 'next') {
      d.turn++;
      this.sweep(); // so that the host sees who is missing before the game begins
    }
    if (a.type === 'mode') d.setup.phones = d.s.phones;
    if (a.type === 'quiz') d.setup.quiz = d.s.quiz;
    if (a.type === 'dummy') d.setup.dummy = d.s.dummy;
    if (a.type === 'plan') d.setup.rounds[a.round].demo = d.s.rounds[a.round].demo;
    if (a.type === 'game') d.setup.rounds[a.round].game = a.game;
    if (a.type === 'add') {
      this.fillCodes();
      d.setup.guests.push(person(d.s.guests[d.s.guests.length - 1]));
    }
    this.last = Date.now();
    this.run();
    this.save();
    this.push(true);
  }
  manage(a) {
    if (a.type === 'setup') {
      if (this.d && this.d.s.phase !== 'lobby') return;
      const guests = (Array.isArray(a.guests) ? a.guests : [])
        .map(person)
        .filter((p) => p.name)
        .slice(0, 150);
      const rounds = (Array.isArray(a.rounds) ? a.rounds : [])
        .slice(0, 12)
        .map((r) => ({
          game: E.GAMES.includes(r.game) ? r.game : E.GAMES[0],
          slow: !!r.slow,
          demo: !!r.demo,
          prizes: (Array.isArray(r.prizes) ? r.prizes : [])
            .map((x) => line(x, 60))
            .filter(Boolean)
            .slice(0, 10),
        }))
        .filter((r) => r.prizes.length);
      const q = a.quiz || {};
      if (!guests.length || !rounds.length || (E.asks(rounds) && !line(q.ask, 120))) return;
      const old = this.d;
      this.d = {
        codes: old ? old.codes : {},
        heard: old ? old.heard : {},
        turn: old ? old.turn : 0,
        setup: {
          guests,
          rounds,
          phones: !!a.phones,
          dummy: E.dummies(a.dummy),
          quiz: {
            ask: line(q.ask, 120),
            unit: line(q.unit, 24),
            answer: Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 999999999 ? q.answer : 0,
          },
        },
      };
      this.fresh(old && old.s.guests);
    } else {
      if (a.word !== 'RESET' || !this.d) return;
      if (a.type === 'again') this.fresh(this.d.s.guests);
      else {
        this.d = null;
      }
    }
    this.sent.clear();
    this.named.clear();
    this.parts.clear();
    this.save();
    this.push(true);
    if (!this.d) for (const w of this.ctx.getWebSockets()) if (this.who(w).role === 'phone') w.close(4001, 'code');
  }

  /* the check-in page: who is coming and their codes, and nothing about the draw */
  door() {
    const { s, codes } = this.d;
    return {
      c: s.guests.map(({ id, name, staff, dept, here, phone, noPhone, won }) => ({
        id,
        name,
        staff,
        dept,
        here,
        phone,
        noPhone,
        won: !!won,
      })),
      codes,
    };
  }

  /* Who came or went is told a little later. When the wifi is back after a break the whole room joins in one moment, and the
     desk was drawn again for each of them */
  soon() {
    if (!this.later)
      this.later = setTimeout(() => {
        this.later = null;
        this.push(true);
      }, SOON);
  }
  /* ---- each one gets its own view, and only when it changed ---- */
  push(all, only) {
    const d = this.d,
      v = d && E.view(d.s),
      show = d && d.s.phones ? E.show(v) : null,
      now = Date.now();
    // while time runs, how many have pressed is told to the whole room twice a second and not at every beat
    if (show && show.acted != null) {
      const { turn, half, n } = this.acted,
        at = Math.floor(now / 500);
      if (this.clock && turn === d.turn && half === at) show.acted = n;
      else this.acted = { turn: d.turn, half: at, n: show.acted };
    }
    const stage = show && JSON.stringify(show),
      pieces = show && cut(show),
      since = new Map(), // what changed on the stage, for all who were told the same
      names = stage && JSON.stringify(v.names),
      texts = {}, // for the desk, the big screen and the door: the same for all of a kind
      plain = {},
      news = (was, now) => {
        if (!since.has(was)) since.set(was, JSON.stringify(differ(was, now)) || ''); // '' when only the order differs
        return since.get(was);
      };
    /* the same as plain values, a copy: the state itself goes on changing */
    const copy = (k, text) => (plain[k] = plain[k] || JSON.parse(text));
    if (all && !only) this.told = d && d.turn;
    for (const ws of only ? [only] : this.ctx.getWebSockets()) {
      const { role, code, parts } = this.who(ws);
      let out, same;
      if (!role || ws.readyState !== 1) continue;
      if (role === 'phone') {
        const id = this.idOf(code);
        if (!id) continue;
        const m = E.mine(d.s, id, v);
        same = JSON.stringify({ ...m, v: { ...m.v, left: 0, ran: 0 } }) + d.turn + stage + names;
        if (this.sent.get(ws) === same) continue; // the phone counts down by itself
        const was = this.parts.get(ws),
          knew = this.named.get(ws);
        // no big screen: the stage goes along, and of the names what changed
        let called = '';
        if (stage && (!knew || knew.text !== names))
          called = parts && knew ? news(knew.all, copy('names', names)) : names;
        if (called) called = `,"${parts && knew ? 'called' : 'names'}":${called}`;
        const next = {
          turn: d.turn,
          m: cut({ ...m, v: undefined }),
          own: cut(m.v),
          v: pieces,
          at: now,
          left: m.v.left,
          paused: m.v.paused,
        };
        if (parts) this.parts.set(ws, next);
        // every scene begins with a whole message, and so does every line
        if (was && was.turn === d.turn && !was.v === !pieces) {
          // its clock runs by itself: the time that is left goes along when the two differ, and now and then
          const gone = next.at - was.at;
          if (next.left == null || was.left == null) {
            /* no clock: said once, like everything else */
          } else if (!was.paused && !next.paused && gone < 5000 && Math.abs(was.left - gone - next.left) < CLOCK) {
            next.own.left = was.own.left;
            Object.assign(next, { left: was.left, at: was.at });
          } else was.own.left = '';
          if (pieces && !since.has(was.v)) since.set(was.v, changes(was.v, pieces));
          const some = [
            ['m', changes(was.m, next.m)],
            ['own', changes(was.own, next.own)],
            ['v', since.get(was.v)],
          ].filter((x) => x[1]);
          out = `{"part":1${some.map(([k, x]) => `,"${k}":${x}`).join('')}${called}}`;
        } else out = `{"turn":${d.turn},"m":${JSON.stringify(m)}${stage ? `,"v":${stage}` : ''}${called}}`;
        if (stage)
          this.named.set(ws, knew && knew.text === names ? knew : { text: names, all: parts && copy('names', names) });
      } else {
        if (role !== 'screen' && !all) continue;
        same = texts[role] =
          texts[role] ||
          JSON.stringify(
            !d
              ? { empty: true }
              : role === 'screen'
                ? { v, turn: d.turn }
                : role === 'checkin'
                  ? this.door()
                  : { d: E.desk(d.s), codes: d.codes, turn: d.turn },
          );
        if (this.sent.get(ws) === same) continue;
        const was = this.parts.get(ws);
        if (parts) this.parts.set(ws, copy(role, same));
        const by = was && news(was, copy(role, same));
        out = was ? by && `{"part":1,"by":${by}}` : same;
      }
      if (this.sent.get(ws) === same) continue;
      this.sent.set(ws, same);
      if (!out) continue;
      try {
        ws.send(out);
      } catch (e) {
        // it is going away. If not, the next message is a whole one
        for (const x of [this.sent, this.named, this.parts]) x.delete(ws);
      }
    }
  }
}
