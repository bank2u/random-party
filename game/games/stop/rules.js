/* Stop the clock: everyone presses once, as close as they can to the same time. The clock hides after 3 seconds.
   Each phone measures its own time, so a slow signal does not matter. Whoever never presses gives up the round.
   Phases: ready, run, locked, misses (the furthest miss goes out first). */
(function (root) {
  'use strict';
  const { guest, need, note, shuffle, spread } = root.Engine;
  const TIME = { ready: 3000, over: 4000, misses: 14000, last: 1200 }; // over: how long the clock runs past the target
  const LEAST = 8000,
    MOST = 13000,
    SEEN = 3000; // the target is between these, and the clock can be seen for this long

  const ran = (s) => s.t - s.g.runAt;
  const miss = (g, id) => g.stops[id] - g.target; // below 0 is too early
  const waiting = (s) => s.g.alive.some((id) => !(id in s.g.stops) && guest(s, id).phone === 'on');

  /* The whole result is settled here, before anything is shown. */
  function lock(s, rng) {
    const g = s.g;
    for (const id of g.alive)
      if (!(id in g.stops) && guest(s, id).phone !== 'on') {
        g.stops[id] = Math.round(g.target + spread(rng, -1, 1) * spread(rng, 0, 2500)); // the board presses about as well as people do
        g.auto[id] = true;
      }
    const pressed = g.alive.filter((id) => id in g.stops),
      gaveUp = g.alive.filter((id) => !(id in g.stops));
    pressed.sort((a, b) => Math.abs(miss(g, a)) - Math.abs(miss(g, b)) || a - b);
    g.line = [...pressed, ...shuffle(gaveUp, rng)];
    g.last = pressed.length;
    g.pressed = Object.fromEntries(pressed.map((id) => [id, true]));
    s.phase = 'locked';
    note(s, 'stop_log_stopped', gaveUp.length);
  }

  /* who is out so far. Quick at first, and slower as it gets close */
  const losers = (s) => s.g.line.slice(need(s)).reverse();
  const span = (s) => Math.min(TIME.misses, losers(s).length * 450);
  const over = (s) => s.t - s.g.missAt >= span(s) + TIME.last;
  function gone(s) {
    const all = losers(s),
      part = span(s) ? Math.min(1, (s.t - s.g.missAt) / span(s)) : 1;
    return all.slice(0, Math.floor(all.length * (1 - (1 - part) ** 2)));
  }

  root.Games.add('stop', {
    time: TIME,
    seen: SEEN,

    step: (s) => (s.phase === 'misses' ? over(s) && 'winners' : { intro: 'ready', locked: 'misses' }[s.phase]),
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
      misses(s) {
        s.phase = 'misses';
        s.g.missAt = s.t;
      },
    },
    tick(s, rng) {
      const g = s.g;
      if (s.phase === 'ready' && s.t >= g.endsAt) {
        g.runAt = g.endsAt;
        g.endsAt = null;
        s.phase = 'run';
      }
      if (s.phase === 'run' && (ran(s) >= g.target + TIME.over || !waiting(s))) lock(s, rng);
    },
    moves: {
      /* a.ms: what the phone's own clock said. Believed when it fits the server's clock, give or take a slow signal */
      stop(s, a) {
        const g = s.g;
        if (s.phase !== 'run' || a.id in g.stops) return false;
        const now = ran(s),
          said = Number.isFinite(a.ms) && a.ms >= 0 && a.ms <= now + 400 && a.ms >= now - TIME.over;
        g.stops[a.id] = Math.round(said ? a.ms : now);
        g.pressed[a.id] = true;
        return true;
      },
    },

    view(s, v) {
      const g = s.g;
      if (!['ready', 'run', 'locked', 'misses'].includes(s.phase)) return;
      v.target = g.target;
      if (s.phase === 'run') v.ran = Math.min(SEEN, ran(s)); // the big screen may not know more than the room
      if (s.phase === 'run') v.done = Object.keys(g.pressed).map(Number);
      if (s.phase !== 'misses') return;
      const out = gone(s),
        last = out[out.length - 1],
        by = (id) => (id in g.stops ? miss(g, id) : null);
      Object.assign(v, {
        final: v.alive,
        out,
        missed: Object.fromEntries(out.map((id) => [id, by(id)])),
        latest: last ? { id: last, by: by(last) } : null,
        over: over(s),
        alive: v.alive.filter((id) => !out.includes(id)),
      });
      v.q = v.over ? 1 : 0; // the page is drawn again, with the winners on a board
      if (v.over)
        v.board = g.line.slice(0, Math.min(need(s), g.last)).map((id) => ({ id, n: Math.abs(by(id)), by: by(id) }));
    },
    show: () => ['target', 'latest', 'over', 'board'],
    own: ['target', 'over'],
    mine(s, id, v, own) {
      const g = s.g,
        best = (v.board || []).find((x) => x.id === id);
      if (s.phase === 'run') own.ran = s.t - g.runAt; // for a phone that joins in the middle
      return {
        stopped: !!(g.pressed || {})[id],
        out: !!v.out && v.out.includes(id),
        by: best ? best.by : ((v.missed || {})[id] ?? null),
        top: !!best,
      };
    },
    desk: ['pressed', 'runAt'],
  });
})(globalThis);
