/* Stop the clock: everyone presses once, as close as they can to the same time. The clock hides after 3 seconds.
   Each phone measures its own time, so a slow signal does not matter. Whoever never presses gives up the round.
   Phases: ready, run, locked, times. The best times show without their last digits: 9.xxx.
   The rest, how far off they were and the names come up one by one, the last place first. */
(function (root) {
  'use strict';
  const { byBoard, giveUp, named: names, need, note, shuffle, spread } = root.Engine;
  const TIME = { ready: 3000, over: 4000 }; // over: how long the clock runs past the target
  const LEAST = 8000,
    MOST = 13000,
    SEEN = 3000; // the target is between these, and the clock can be seen for this long

  const ran = (s) => s.t - s.g.runAt;
  const miss = (g, id) => g.stops[id] - g.target; // below 0 is too early
  const closest = (g, ids) => ids.sort((a, b) => Math.abs(miss(g, a)) - Math.abs(miss(g, b)) || a - b);
  /* also for a phone that lost its signal: it may be back before the time is up, with a press that counts */
  const waiting = (s) => s.g.alive.some((id) => !(id in s.g.stops) && !byBoard(s, id));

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

  /* the places that have a time: fewer than the prizes when too few pressed */
  const places = (s) => Math.min(need(s), s.g.last);
  const named = (s) => names(places(s), s.t - s.g.timesAt);

  root.Games.add('stop', {
    time: TIME,
    seen: SEEN,

    step: (s) =>
      s.phase === 'times' ? named(s) === places(s) && 'winners' : { intro: 'ready', locked: 'times' }[s.phase],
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
      if (s.phase === 'run' && (ran(s) >= g.target + TIME.over || !waiting(s))) lock(s, rng);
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
      if (s.phase !== 'times') return;
      const k = places(s),
        known = named(s);
      Object.assign(v, {
        named: known,
        board: g.line
          .slice(0, k)
          .map((id, i) =>
            i >= k - known
              ? { id, n: g.stops[id], by: miss(g, id) }
              : { id: null, n: Math.floor(g.stops[id] / 1000) * 1000 },
          ),
      });
    },
    show: () => ['target', 'board', 'named'],
    own: ['target'],
    mine(s, id, v, own) {
      const g = s.g,
        on = s.phase === 'times' && id in g.stops;
      if (s.phase === 'run') own.ran = s.t - g.runAt; // for a phone that joins in the middle
      return {
        stopped: !!(g.pressed || {})[id],
        time: on ? g.stops[id] : null,
        by: on ? miss(g, id) : null,
        // the first name settles who is in: its time is the one to beat
        stand: !on
          ? null
          : !v.named
            ? 'close'
            : closest(g, Object.keys(g.stops).map(Number)).indexOf(id) < v.n
              ? 'in'
              : 'out',
        told: on && v.board.some((x) => x.id === id),
      };
    },
    // once the times are told, each phone knows its own, so the desk may see them too
    desk: (s) => ['pressed', 'runAt', ...(s.phase === 'times' ? ['stops', 'target'] : [])],
  });
})(globalThis);
