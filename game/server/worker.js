/* The real party. One Durable Object holds the only state and runs the same rules as the trial (js/engine.js).
   Phones and screens say what they want over a WebSocket; this decides, and sends each of them only what it may know. */
import { DurableObject } from 'cloudflare:workers';
import '../js/engine.js';
const E = globalThis.Engine,
  QUESTIONS = 12,
  PHONE = ['pick', 'sell', 'guess', 'answer'],
  HOST = [
    'next',
    'pause',
    'more',
    'risk',
    'mode',
    'game',
    'add',
    'here',
    'got',
    'pick',
    'sell',
    'guess',
    'quiz',
    'answer',
    'redraw',
  ];
const TIMED = ['pick', 'offer', 'cut', 'bell', 'trade', 'guess', 'roll'],
  AWAY = 5000;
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
    return env.PARTY.get(env.PARTY.idFromName('party')).fetch(req);
  },
};

export class Party extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.d = null;
    this.sent = new Map();
    this.named = new Map();
    this.clock = null;
    this.last = Date.now();
    this.beats = 0;
    this.saved = 0;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.d = (await ctx.storage.get('party')) || null;
      const d = this.d;
      if (d && d.s.v !== E.VERSION) this.fresh(d.s.guests); // the rules changed shape: keep the guests, start the draw again
      if (d)
        setTimeout(() => {
          for (const p of d.s.guests) if (p.phone === 'on' && !this.online(p.id)) this.away(p.id);
          this.push(true);
        }, AWAY);
      this.run(); // a restart in the middle of a game carries on
    });
  }

  /* d: { setup: { guests, rounds, quiz }, codes: { id: code }, s, turn } */
  fresh(old) {
    const d = this.d;
    d.s = E.create({
      guests: d.setup.guests.map((name) => ({ name, here: false, phone: 'none' })),
      rounds: d.setup.rounds,
      quiz: d.setup.quiz,
      phones: d.setup.phones,
    });
    const codes = {},
      pool = (old || []).slice();
    for (const p of d.s.guests) {
      // same name, same code, still checked in
      const i = pool.findIndex((x) => x.name === p.name);
      if (i < 0) continue;
      const [was] = pool.splice(i, 1);
      p.here = was.here;
      p.phone = was.phone;
      if (d.codes[was.id]) codes[p.id] = d.codes[was.id];
    }
    d.codes = codes;
    d.turn = (d.turn || 0) + 1;
    this.fillCodes();
  }
  fillCodes() {
    for (const p of this.d.s.guests) if (!this.d.codes[p.id]) this.d.codes[p.id] = newCode();
  }
  idOf(code) {
    if (!this.d || !code) return null;
    const x = Object.entries(this.d.codes).find(([, c]) => c === code);
    return x ? +x[0] : null;
  }
  who(ws) {
    return ws.deserializeAttachment() || {};
  }
  online(id) {
    return this.ctx.getWebSockets().some((w) => {
      const a = this.who(w);
      return a.role === 'phone' && w.readyState === 1 && this.idOf(a.code) === id;
    });
  }
  away(id) {
    const p = this.d && E.guest(this.d.s, id);
    if (p && p.phone === 'on') E.act(this.d.s, { type: 'phone', id, on: 'off' }, rng, QUESTIONS);
  }
  save() {
    this.saved = Date.now();
    return this.d ? this.ctx.storage.put('party', this.d) : this.ctx.storage.deleteAll();
  }

  /* ---- time: it runs only while something on the screen is counting ---- */
  moving() {
    const s = this.d && this.d.s;
    return !!s && !s.paused && TIMED.includes(s.phase) && !(s.phase === 'cut' && E.view(s).cutDone);
  }
  run() {
    if (this.clock || !this.moving()) return;
    this.last = Date.now();
    this.clock = setInterval(() => {
      const s = this.d && this.d.s;
      if (s) {
        const { turn } = this.d;
        this.tick();
        this.beats++;
        const turned = turn !== this.d.turn;
        if (turned || this.beats % 2 === 0) this.push(turned || this.beats % 6 === 0);
        if (Date.now() - this.saved > 2000) this.save();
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
    if (s.phase !== was) this.d.turn++;
  }

  /* ---- people ---- */
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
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
    try {
      await this.does(at, m.a);
    } catch (e) {
      console.error('Action failed', m.a.type, e);
    }
  }
  async hello(ws, m) {
    if (this.who(ws).role) return;
    const no = async (why) => {
      await new Promise((r) => setTimeout(r, 800));
      ws.send(JSON.stringify({ no: why }));
      ws.close(4001, why);
    };
    if (m.hello === 'phone') {
      const code = clean(m.code),
        id = this.idOf(code);
      if (!id) return no('code');
      ws.serializeAttachment({ role: 'phone', code });
      E.act(this.d.s, { type: 'phone', id, on: 'on' }, rng, QUESTIONS);
      this.save();
    } else if (m.hello === 'host' || m.hello === 'screen') {
      if (!this.env.HOST_KEY) return no('nokey');
      if (!(await same(m.key, this.env.HOST_KEY))) return no('key');
      ws.serializeAttachment({ role: m.hello });
    } else return no('code');
    this.push(true);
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
    const { role, code } = this.who(ws);
    if (role === 'phone')
      setTimeout(() => {
        const id = this.idOf(code);
        if (id && !this.online(id)) {
          this.away(id);
          this.save();
          this.push(true);
        }
      }, AWAY); // a short drop is forgiven
  }

  async does(at, a) {
    const d = this.d;
    if (at.role === 'phone') {
      const id = this.idOf(at.code);
      if (!id || !PHONE.includes(a.type)) return;
      this.tick();
      if (!E.act(d.s, { ...a, id }, rng, QUESTIONS)) return;
      this.save();
      this.push();
      return;
    }
    if (at.role === 'host' && ['setup', 'again', 'erase'].includes(a.type)) return this.manage(a);
    if (!d || !(at.role === 'host' ? HOST : ['next']).includes(a.type)) return;
    this.tick();
    if (a.type === 'next' && a.turn !== d.turn) return; // two hosts, or a double press: only the first counts
    if (!E.act(d.s, a, rng, QUESTIONS)) return this.push(true);
    if (a.type === 'next') d.turn++;
    if (a.type === 'mode') d.setup.phones = d.s.phones;
    if (a.type === 'quiz') d.setup.quiz = d.s.quiz;
    if (a.type === 'game') d.setup.rounds[a.round].game = a.game;
    if (a.type === 'add') {
      this.fillCodes();
      d.setup.guests.push(d.s.guests[d.s.guests.length - 1].name);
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
        .map((x) => line(x, 40))
        .filter(Boolean)
        .slice(0, 150);
      const rounds = (Array.isArray(a.rounds) ? a.rounds : [])
        .slice(0, 12)
        .map((r) => ({
          game: E.GAMES.includes(r.game) ? r.game : 'minority',
          slow: !!r.slow,
          prizes: (Array.isArray(r.prizes) ? r.prizes : [])
            .map((x) => line(x, 60))
            .filter(Boolean)
            .slice(0, 10),
        }))
        .filter((r) => r.prizes.length);
      const q = a.quiz || {};
      if (!guests.length || !rounds.length || (rounds.some((r) => r.game === 'guess') && !line(q.ask, 120))) return;
      const old = this.d;
      this.d = {
        codes: old ? old.codes : {},
        turn: old ? old.turn : 0,
        setup: {
          guests,
          rounds,
          phones: !!a.phones,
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
    this.save();
    this.push(true);
    if (!this.d) for (const w of this.ctx.getWebSockets()) if (this.who(w).role === 'phone') w.close(4001, 'code');
  }

  /* ---- each one gets its own view, and only when it changed ---- */
  push(all) {
    const d = this.d,
      v = d && E.view(d.s),
      stage = d && d.s.phones ? JSON.stringify(E.show(v)) : null,
      names = stage && JSON.stringify(v.names);
    let desk;
    for (const ws of this.ctx.getWebSockets()) {
      const { role, code } = this.who(ws);
      let out, same;
      if (!role || ws.readyState !== 1) continue;
      if (role === 'phone') {
        const id = this.idOf(code);
        if (!id) continue;
        const m = E.mine(d.s, id, v);
        same = JSON.stringify({ ...m, v: { ...m.v, left: 0 } }) + stage + names;
        if (this.sent.get(ws) === same) continue; // the phone counts down by itself
        out = `{"m":${JSON.stringify(m)}${stage ? `,"v":${stage}` : ''}${stage && this.named.get(ws) !== names ? `,"names":${names}` : ''}}`; // no big screen: the stage goes along, and the names only when they change
        if (stage) this.named.set(ws, names);
      } else if (role === 'screen') out = same = JSON.stringify(d ? { v, turn: d.turn } : { empty: true });
      else if (all)
        out =
          same =
          desk =
            desk || JSON.stringify(d ? { d: E.desk(d.s), codes: d.codes, turn: d.turn } : { empty: true });
      else continue;
      if (this.sent.get(ws) === same) continue;
      this.sent.set(ws, same);
      try {
        ws.send(out);
      } catch (e) {
        /* it is going away */
      }
    }
  }
}
