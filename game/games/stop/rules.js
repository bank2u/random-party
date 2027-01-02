/* Stop the clock: everyone presses once, as close as they can to the same time. The clock hides after 3 seconds.
   Each phone measures its own time, so a slow signal does not matter. Whoever never presses gives up the round.
   Phases: ready, run, locked, times. In times everyone is still in at first. Then a line closes in, and whoever missed by
   more goes out, all together; the last few go one by one, until only as many stand as there are prizes. */
(function (root) {
  'use strict';
  const { byBoard, giveUp, lights, lost, need, note, shuffle, spread } = root.Engine;
  const TIME = { ready: 3000, over: 5000, lost: 4000 }; // how long the clock runs past the target: for whoever has not pressed, and for a lost phone
  const LEAST = 8000,
    MOST = 13000,
    SEEN = 3000, // the target is between these, and the clock can be seen for this long
    MOST_TURNS = 8,
    FEW = 4, // about this many more than the prizes are left for the end, and never fewer than LEFT: one light alone is no end
    LEFT = 3,
    SHOW = { hold: 3000, line: 3000, read: 1400, rest: 1700 }; // read: how long a line is up before the lights go out

  const ran = (s) => s.t - s.g.runAt;
  const miss = (g, id) => g.stops[id] - g.target; // below 0 is too early
  const closest = (g, ids) => ids.sort((a, b) => Math.abs(miss(g, a)) - Math.abs(miss(g, b)) || a - b);
  /* also for a phone that lost its signal: it may be back before the time is up, with a press that counts */
  const waiting = (s) => s.g.alive.filter((id) => !(id in s.g.stops) && !byBoard(s, id));
  /* The clock stops as soon as everyone has pressed. When only a few lost phones are missing it stops a little sooner
     than else: one of them may hold a press that was right on time. When many are lost the wifi of the room is away, and then they get the whole time */
  function isUp(s) {
    const left = waiting(s),
      past = ran(s) - s.g.target;
    if (!left.length || past >= TIME.over) return true;
    return past >= TIME.lost && left.length * 4 <= s.g.alive.length && left.every((id) => lost(s, id));
  }

  /* The whole result is settled here, before anything is shown. */
  function lock(s, rng) {
    const g = s.g;
    for (const id of g.alive)
      if (!(id in g.stops) && byBoard(s, id)) {
        g.stops[id] = Math.round(g.target + spread(rng, -1, 1) * spread(rng, 0, 2500)); // the board presses about as well as people do
        g.auto[id] = true;
      }
    const pressed = g.alive.filter((id) => id in g.stops),
      gaveUp = g.alive.filter((id) => !(id in g.stops));
    g.line = [...closest(g, pressed), ...shuffle(gaveUp, rng)];
    g.last = pressed.length;
    giveUp(s, gaveUp);
    g.pressed = Object.fromEntries(pressed.map((id) => [id, true]));
    s.phase = 'locked';
    note(s, 'stop_log_stopped', gaveUp.length);
  }

  /* ---- who is still in: first a line that closes in on everyone at once, then the last few one by one ---- */
  const places = (s) => Math.min(need(s), s.g.last); // fewer than the prizes when too few pressed
  /* The roundest line that lets about `want` people through, or null when they cannot be told apart. A round number is easy
     to compare with one's own, and that matters more than how many go out */
  const lineFor = (off, want, least, left) => {
    for (const x of [500, 100, 50, 10, 1]) {
      const line = Math.max(1, Math.round(off[want - 1] / x)) * x,
        keep = off.filter((ms) => ms <= line).length;
      if (keep >= least && keep < left && keep >= want * 0.75 && keep <= Math.max(want * 1.25, want + 2))
        return { line, keep };
    }
    return null;
  };
  /* Every step: when it starts, when the lights go out, who stands there and how many of them stay. From the result alone,
     so nothing more is saved. Each line lets about the same share through, and equal misses stay or go together */
  function steps(s) {
    const g = s.g,
      off = g.line.slice(0, g.last).map((id) => Math.abs(miss(g, id))),
      n = places(s),
      few = Math.min(off.length, n + FEW),
      lines = off.length > few ? Math.min(3, Math.ceil(Math.log(off.length / few) / Math.log(1.8))) : 0,
      list = [];
    let at = SHOW.hold,
      left = off.length;
    for (let i = 1; i <= lines; i++) {
      const cut = lineFor(off, Math.round(off.length * Math.pow(few / off.length, i / lines)), n + LEFT, left);
      if (!cut) continue;
      list.push({ at, dark: at + SHOW.read, stand: left, ...cut });
      at += SHOW.line;
      left = cut.keep;
    }
    // one by one, or a few at a time when many are equally close and no line could part them
    const stand = left,
      turns = Math.min(left - n, MOST_TURNS);
    lights(turns).forEach((x, i) =>
      list.push({
        at: at + x.at,
        dark: at + x.dark,
        stand,
        keep: n + Math.floor(((stand - n) * (turns - 1 - i)) / turns),
        last: i === turns - 1,
      }),
    );
    const done = list.length ? list[list.length - 1].dark : at;
    return { list, done, over: done + SHOW.rest };
  }

  root.Games.add('stop', {
    time: TIME,
    seen: SEEN,

    mark: (s, id) => (id in (s.g.stops || {}) ? miss(s.g, id) : null),

    step: (s) =>
      s.phase === 'times'
        ? s.t - s.g.timesAt >= steps(s).over && 'winners'
        : { intro: 'ready', locked: 'times' }[s.phase],
    go: {
      ready(s, rng) {
        Object.assign(s.g, {
          target: LEAST + Math.floor(rng() * (MOST - LEAST + 1)),
          stops: {},
          pressed: {},
          endsAt: s.t + TIME.ready,
        });
        s.phase = 'ready';
      },
      times(s) {
        s.phase = 'times';
        s.g.timesAt = s.t;
      },
    },
    tick(s, rng) {
      const g = s.g;
      if (s.phase === 'ready' && s.t >= g.endsAt) {
        g.runAt = g.endsAt;
        g.endsAt = null;
        s.phase = 'run';
      }
      if (s.phase === 'run' && isUp(s)) lock(s, rng);
    },
    moves: {
      /* a.ms: what the phone's own clock said, and that is what counts. It may come long after, when the signal was lost,
         and be ahead of ours, when the host held the game and the phone did not hear of it */
      stop(s, a) {
        const g = s.g;
        if (s.phase !== 'run' || a.id in g.stops) return false;
        const said = Number.isFinite(a.ms) && a.ms >= 0 && (a.ms <= ran(s) + 400 || g.held);
        g.stops[a.id] = Math.round(said ? a.ms : ran(s));
        g.pressed[a.id] = true;
        return true;
      },
    },

    view(s, v) {
      const g = s.g;
      if (!['ready', 'run', 'locked', 'times'].includes(s.phase)) return;
      v.target = g.target;
      if (s.phase === 'run') v.ran = Math.min(SEEN, ran(s)); // the big screen may not know more than the room
      if (s.phase === 'run') v.done = Object.keys(g.pressed).map(Number);
      if (s.phase === 'locked') v.nobody = !g.last;
      if (s.phase !== 'times') return;
      const ms = s.t - g.timesAt,
        { list, done } = steps(s),
        now = list.filter((x) => ms >= x.at),
        x = now[now.length - 1],
        stay = now.reduce((n, y) => (ms >= y.dark ? y.keep : n), g.last),
        sorted = (ids) => ids.slice().sort((a, b) => a - b); // the order of the line would tell who wins
      Object.assign(v, {
        q: now.filter((y) => y.line).length + (x && !x.line ? 1 : 0), // the page is drawn again when they stand closer together
        limit: x ? x.line || null : null, // whoever missed by more goes out
        few: !!x && !x.line,
        tense: !!x && !!x.last && ms < x.dark, // the last light: who is it?
        final: sorted(x ? g.line.slice(0, x.stand) : g.line),
        out: sorted(x ? g.line.slice(stay, x.stand) : g.line.slice(stay)),
        alive: sorted(g.line.slice(0, stay)),
        cutDone: ms >= done,
      });
    },
    show: () => ['target', 'nobody', 'limit', 'few', 'tense', 'final', 'out', 'cutDone'],
    own: ['target', 'cutDone'],
    mine(s, id, v, own) {
      const g = s.g,
        on = s.phase === 'times' && id in g.stops;
      if (s.phase === 'run') own.ran = s.t - g.runAt; // for a phone that joins in the middle
      return {
        stopped: !!(g.pressed || {})[id],
        time: on ? g.stops[id] : null,
        by: on ? miss(g, id) : null,
      };
    },
    // once the times are told, each phone knows its own, so the desk may see them too
    desk: (s) => ['pressed', 'runAt', ...(s.phase === 'times' ? ['stops', 'target'] : [])],
  });
})(globalThis);
