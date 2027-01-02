/* The line to the server. It joins, notices by itself when the line is dead, joins again, and never loses a press.
   No page and no timers in here, only `tick`, so tests/line.test.js can run it with a made-up clock and a made-up line.

   A phone's line often dies without a word: the wifi hands over, the screen was off, a lift. The browser then says nothing for
   minutes. So we ask (`ping`), and when no answer comes in time we open a second line next to the first. Whichever speaks first
   is the line. So a wrong guess costs nothing, and a slow network keeps the time it needs. */
(function (root) {
  'use strict';
  const PLAY = 2000, // silence before we ask, while a game runs
    REST = 5000, // and while nothing does: a phone must know about the next question in time
    HERE = 15000, // how often we show the server that we are still here, however much it says
    PATIENCE = [1500, 5000], // how long an answer may take: four times what it usually takes, between these two
    MORE = [2500, 6000, 12000], // how long a new line may take before we try another: the first try, the later ones, and the most on a slow network
    MOST = 4, // so many open ones that say nothing at once, then the oldest is given up
    NEVER = 4000, // a page that never had a line says so after this
    AGAIN = [250, 3000, 15000], // the pause after a line that was refused. Doubles up to the second. Differs a little, so that 80 phones do not come at once
    WEARY = 60, // so many refusals in a row, about three minutes: then the third, because 80 phones asking all evening would use up what a day allows
    ASLEEP = 4000, // no tick for so long: the phone was asleep, and its line is not to be trusted
    SAY = 1200, // a line that is back sooner is not worth a word
    LONG = 10000; // and after this the guest had better look at the wifi

  /* io: { socket(): a new WebSocket, hello(): what to say first or null when nobody is signed in, news(m), refused(why),
     trouble(word key or ''), busy(): a game runs, keep(a): how many ms this press may wait for a line, now, rand } */
  function make(io) {
    const now = io.now || Date.now,
      rand = io.rand || Math.random,
      some = () => Math.floor(rand() * 1e9).toString(36),
      me = some() + some(); // this page, so the server can tell a second try from a second press
    let ws = null, // the line that speaks
      tries = [], // new ones that have said nothing yet, the oldest first
      dialled = 0, // when the last one was opened
      dials = 0, // how many since the server last spoke
      woke = 0, // when `wake` last opened one
      heard = 0,
      asked = 0, // when we asked and have no answer yet
      pinged = 0,
      rtt = 300,
      fails = 0,
      due = 0, // when to try again
      down = 0, // since when the line is gone or in doubt, 0 while all is well
      beat = 0,
      ever = false,
      told = '',
      count = 0,
      owed = []; // presses that the server has not confirmed: { n, a, at, sent, done }

    function drop(w) {
      tries = tries.filter((x) => x !== w);
      if (ws === w) ws = null;
      w.onopen = w.onmessage = w.onclose = null;
      try {
        w.close();
      } catch (e) {
        /* it never opened */
      }
    }
    function dial() {
      const t = (dialled = now());
      if (!down) down = t;
      dials++;
      // a browser opens one line to a server at a time: behind one that is stuck, all others would wait
      for (const x of tries.slice()) if (!x.open) drop(x);
      if (tries.length >= MOST) drop(tries[0]);
      let w;
      try {
        w = io.socket();
      } catch (e) {
        return lost();
      }
      tries.push(w);
      w.onopen = () => {
        w.open = true;
        w.send(JSON.stringify({ ...io.hello(), me }));
      };
      w.onmessage = (e) => hear(w, e.data);
      w.onclose = (e) => {
        drop(w);
        if (e.code === 4001) io.refused('code');
        else lost();
      };
    }
    /* a line was closed. The next one comes a little later, unless another is on its way */
    function lost() {
      if (tries.length) return;
      if (!ws && !down) down = now();
      due =
        now() + Math.min(fails < WEARY ? AGAIN[1] : AGAIN[2], AGAIN[0] * 2 ** Math.min(fails, WEARY)) * (0.5 + rand());
      fails++;
    }
    function hear(w, text) {
      const t = now(),
        first = w !== ws;
      if (first) {
        for (const x of [ws, ...tries]) if (x && x !== w) drop(x);
        tries = [];
        ws = w;
        pinged = t;
        asked = 0;
      } else for (const x of tries.slice()) if (!x.open) drop(x); // it lives after all. One that has said hello takes over in a moment
      heard = t;
      down = dials = 0;
      if (text === 'pong') {
        if (asked) took(t - asked);
        asked = 0;
        return tell(t);
      }
      asked = 0;
      const m = JSON.parse(text);
      if (m.no) return io.refused(m.no);
      if (m.ok) {
        const x = owed.find((y) => y.n === m.ok);
        owed = owed.filter((y) => y !== x);
        if (x) took(t - x.sent);
        if (x && x.done) x.done();
        return tell(t);
      }
      if (first) {
        ever = true;
        for (const x of owed) say(x); // what was pressed meanwhile, in the same order
      }
      tell(t);
      io.news(m);
    }
    /* how long an answer took: slower counts at once, faster bit by bit */
    function took(ms) {
      rtt = Math.max(ms, rtt * 0.7 + ms * 0.3);
    }
    /* longer each time. A page that never had a line may be on a very slow network. Later we know how slow it is */
    const enough = () =>
      Math.max(Math.min(MORE[ever ? 1 : 2], MORE[0] * 1.5 ** (dials - 1)), Math.min(MORE[2], rtt * 6));
    function say(x) {
      x.sent = now();
      ws.send(JSON.stringify({ a: x.a, n: x.n }));
    }
    function ping(t) {
      if (asked) return;
      asked = pinged = t;
      ws.send('ping');
    }
    function tell(t) {
      const late = down ? t - down > SAY : owed.length && t - owed[0].at > 2 * SAY,
        word = ever
          ? late
            ? down && t - down > LONG
              ? 'offline_long'
              : 'offline'
            : ''
          : fails || (late && t - down > NEVER)
            ? 'noServer'
            : '';
      if (word !== told) io.trouble((told = word));
    }
    /* call it about four times a second */
    function tick() {
      const t = now();
      if (t < beat - 1000) {
        // somebody set the clock of the phone back
        dialled = pinged = heard = woke = t;
        if (asked) asked = t;
        if (down) down = t;
        due = Math.min(due, t);
        for (const x of owed) x.at = x.sent = t;
      }
      beat = t;
      if (!io.hello()) return;
      const old = owed.filter((x) => t - x.at > (io.keep ? io.keep(x.a) : 10000));
      owed = owed.filter((x) => !old.includes(x));
      for (const x of old) if (x.done) x.done();

      const patience = Math.min(PATIENCE[1], Math.max(PATIENCE[0], rtt * 4));
      if (!ws) {
        if (tries.length ? t - dialled > enough() : t >= due) dial();
      } else {
        if (fails && !asked && t - dialled > 5000) fails = 0; // this one holds
        if ((asked && t - asked > patience) || owed.some((x) => x.sent && t - x.sent > patience)) {
          if (tries.length ? t - dialled > enough() : t >= due) dial();
        } else if (t - Math.max(heard, pinged) > (io.busy() ? PLAY : REST) || t - pinged > HERE) ping(t);
      }
      tell(t);
    }
    return {
      tick,
      start() {
        fails = due = dials = 0;
        dial();
      },
      stop() {
        for (const x of [ws, ...tries]) if (x) drop(x);
        const old = owed;
        owed = [];
        fails = due = down = asked = dials = 0;
        ever = false;
        for (const x of old) if (x.done) x.done();
        if (told) io.trouble((told = ''));
      },
      /* the page is looked at again, or the network is back (`fresh`) */
      wake(fresh) {
        const t = now(),
          slept = t - beat > ASLEEP;
        if (!io.hello()) return;
        if (ws) ping(t);
        // several of these come together, and one new line is enough. But one from before the network was back is worth nothing
        if (fresh ? t - woke > 1000 : (slept || !ws) && t - dialled > 1000) {
          woke = t;
          fails = dials = 0;
          dial();
        }
        tick();
      },
      /* somebody taps the page. While it waits between two tries the next one comes now. A line that is being opened is left
         alone: on a slow network a guest who keeps tapping would close each one before it opens */
      touch() {
        if (!down || tries.length || !io.hello() || now() - dialled < 1000) return;
        fails = dials = 0;
        dial();
      },
      /* false when nobody is signed in. Without a line it waits for one. `done`: the server has it, or it is too late */
      send(a, done) {
        if (!io.hello()) return false;
        const x = { n: ++count, a, at: now(), sent: 0, done };
        owed.push(x);
        if (ws) say(x);
        return true;
      },
    };
  }
  /* What a phone is told again and again differs in a word or two, and the line in the room is shared by everyone. So after a
     first whole message, { turn, m, v }, only what changed is sent: { part, m, own, v }, where `own` is m.v. In each of
     the three: set (new values), add (what a list got at its end), no (what is not there any more).
     One side cuts a message into texts and compares them, the other puts the changes into the last one. */
  const cut = (o) => {
    const out = {};
    for (const k in o) if (o[k] !== undefined) out[k] = JSON.stringify(o[k]);
    return out;
  };
  function changes(was, now) {
    const set = [],
      add = [],
      no = [];
    for (const k in now) {
      const a = was[k],
        b = now[k];
      if (a === b) continue;
      if (a && a[0] === '[' && a.length > 2 && b.startsWith(a.slice(0, -1) + ','))
        add.push(`${JSON.stringify(k)}:[${b.slice(a.length)}`);
      else set.push(`${JSON.stringify(k)}:${b}`);
    }
    for (const k in was) if (!(k in now)) no.push(k);
    const out = [];
    if (set.length) out.push(`"set":{${set}}`);
    if (add.length) out.push(`"add":{${add}}`);
    if (no.length) out.push(`"no":${JSON.stringify(no)}`);
    return out.length ? `{${out}}` : '';
  }
  function patch(was, by) {
    if (!by) return was;
    const now = { ...was, ...by.set };
    for (const k in by.add) now[k] = was[k].concat(by.add[k]);
    for (const k of by.no || []) delete now[k];
    return now;
  }
  /* The same for whatever is large and told to one page: the desk, the big screen, the door, and the names on a phone. It looks
     into lists and objects as deep as they go. What differs between two plain values: [the new one], or { key: what differs
     there }, where 0 is a key that is gone. Nothing (undefined) when they are equal. */
  const inside = (x) => x !== null && typeof x === 'object';
  function differ(a, b) {
    if (a === b) return undefined;
    if (!inside(a) || !inside(b) || Array.isArray(a) !== Array.isArray(b) || (Array.isArray(a) && b.length < a.length))
      return [b];
    const out = {};
    let any = false;
    for (const k of Object.keys(b)) {
      const d = k in a ? differ(a[k], b[k]) : [b[k]];
      if (d === undefined) continue;
      out[k] = d;
      any = true;
    }
    for (const k of Object.keys(a))
      if (!(k in b)) {
        out[k] = 0;
        any = true;
      }
    return any ? out : undefined;
  }
  /* what did not change stays the same object, and what the page holds already is never written into */
  function join(was, d) {
    if (Array.isArray(d)) return d[0];
    const now = Array.isArray(was) ? was.slice() : { ...was };
    for (const k of Object.keys(d)) {
      if (d[k] === 0) delete now[k];
      else now[k] = join(now[k], d[k]);
    }
    return now;
  }
  /* the last whole message and a new one: what the page knows now */
  function whole(was, m) {
    if (m.by) return join(was, m.by);
    const names = m.called ? join(was.names, m.called) : m.names || (was && was.names);
    if (!m.part) return names ? { ...m, names } : m;
    return { turn: was.turn, m: { ...patch(was.m, m.m), v: patch(was.m.v, m.own) }, v: patch(was.v, m.v), names };
  }
  /* Did this message set the clock? One in pieces says nothing about it while the clock of the page is right */
  const timed = (m) => !m.part || !!(m.own && m.own.set && 'left' in m.own.set);
  root.Line = { make, cut, changes, differ, whole, timed };
})(globalThis);
