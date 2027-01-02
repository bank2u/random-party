/* Odd ones in: everyone picks a side and the smaller side stays in. When few enough are left, lights go out one by one.
   When the time is up every pick counts as it stands, and whoever did not pick gives up the round.
   Phases: pick, reveal (and round again), cut. */
(function (root) {
  'use strict';
  const { byBoard, giveUp, lost, shuffle, lights, need, note } = root.Engine;
  const TIME = { pick: 20000, hold: 1500 }; // hold: a look at the last ones before the first light goes out
  const READ = { reveal: 6500, cut: 1700 }; // how long the last scene stands before the prizes
  const QUESTIONS = 12; // as many as words.js holds. The first one always opens the night

  function pick(s, rng) {
    const g = s.g,
      all = Array.from({ length: QUESTIONS }, (_, i) => i),
      opener = !g.demo && !s.asked.includes(0);
    Object.assign(g, { picks: {}, auto: {}, res: null, endsAt: s.t + TIME.pick });
    let left = all.filter((i) => i && !s.asked.includes(i)); // a practice leaves the first one for the real round
    if (!left.length) {
      s.asked = s.asked.filter((i) => !i);
      left = all.slice(1);
    }
    g.q = opener ? 0 : left[Math.floor(rng() * left.length)];
    s.asked.push(g.q);
    s.phase = 'pick';
  }

  /* Time is up. The whole result is settled and saved here, before anything is shown.
     The board picks only for a guest without a phone. */
  function reveal(s, rng) {
    const g = s.g,
      n = need(s);
    for (const id of g.alive)
      if (g.picks[id] == null && byBoard(s, id)) {
        g.picks[id] = Math.floor(rng() * 2);
        g.auto[id] = true;
      }
    g.endsAt = null;
    g.toldAt = s.t;
    s.phase = 'reveal';
    const picked = g.alive.filter((id) => g.picks[id] != null),
      skipped = g.alive.filter((id) => g.picks[id] == null),
      sides = [0, 1].map((i) => picked.filter((id) => g.picks[id] === i)),
      [a, b] = sides.map((x) => x.length);
    // Nobody picked at all: nobody is out, ask again. The same when only the board did, for those without a phone:
    // the wifi of the whole room was away, and nobody may win by that
    const none = picked.every((id) => g.auto[id]) && (!picked.length || skipped.some((id) => !lost(s, id)));
    g.res = { stay: null, none };
    if (none) return Object.assign(g, { picks: {}, auto: {} });
    note(s, 'minority_log_timeUp', skipped.length);
    giveUp(s, skipped);
    g.quit.unshift(...shuffle(skipped, rng));
    g.alive = picked;
    const behind = () => [...g.gone.flatMap((x) => shuffle(x, rng)), ...g.quit]; // who gave up stands last of all
    if (!a || !b) {
      // everyone agreed: ask again, unless there is a prize for each of them
      if (picked.length > n) return;
      g.line = [...shuffle(picked, rng), ...behind()];
      g.last = picked.length;
      return;
    }
    const tie = a === b,
      stay = tie ? Math.floor(rng() * 2) : a < b ? 0 : 1;
    g.res = { stay, tie };
    if (sides[stay].length <= 2 * n) {
      // few enough: lights out decides the rest
      g.line = [...shuffle(sides[stay], rng), ...shuffle(sides[1 - stay], rng), ...behind()];
      g.last = sides[stay].length;
    }
    g.gone.unshift(sides[1 - stay]);
    g.alive = sides[stay];
  }

  const cutTotal = (s) => Math.max(0, s.g.last - need(s));
  const since = (s) => s.t - s.g.cutAt - TIME.hold;
  const cutEnd = (s) => lights(cutTotal(s))[cutTotal(s) - 1].dark;

  root.Games.add('minority', {
    time: TIME,
    questions: QUESTIONS,
    round: () => ({ picks: {}, gone: [], quit: [], cut: 0 }),

    step(s) {
      const g = s.g;
      switch (s.phase) {
        case 'intro':
          return 'pick';
        case 'reveal':
          return !g.line ? 'pick' : cutTotal(s) ? 'cut' : s.t - g.toldAt >= READ.reveal ? 'winners' : null;
        case 'cut':
          return since(s) >= cutEnd(s) + READ.cut ? 'winners' : null;
      }
    },
    go: {
      pick,
      cut(s) {
        s.phase = 'cut';
        s.g.cutAt = s.t;
      },
    },
    tick(s, rng) {
      const g = s.g;
      if (s.phase === 'pick' && s.t >= g.endsAt) reveal(s, rng);
      else if (s.phase === 'cut') g.cut = lights(cutTotal(s)).filter((x) => since(s) >= x.dark).length;
    },
    moves: {
      pick(s, a) {
        if (s.phase !== 'pick' || ![0, 1].includes(a.choice)) return false;
        s.g.picks[a.id] = a.choice;
        return true;
      },
    },

    view(s, v) {
      const g = s.g;
      v.q = g.q;
      v.done = g.alive.filter((id) => g.picks[id] != null);
      if (s.phase === 'reveal') {
        const quit = g.quit.filter((id) => !(id in g.picks) && v.pool.includes(id));
        Object.assign(v, { picks: { ...g.picks }, stay: g.res.stay, tie: !!g.res.tie, none: !!g.res.none, quit });
        // no more people than prizes: all of them win, and this many prizes go to the side that lost
        if (g.line && !cutTotal(s)) v.spare = need(s) - g.last;
      }
      if (s.phase === 'cut') {
        const out = g.line.slice(need(s), g.last).reverse().slice(0, g.cut);
        Object.assign(v, {
          final: v.alive,
          out,
          alive: v.alive.filter((id) => !out.includes(id)),
          cutDone: g.cut >= cutTotal(s),
          tense: g.cut === cutTotal(s) - 1 && since(s) >= lights(cutTotal(s))[g.cut].at, // the last light: who is it?
        });
      }
    },
    show: (v) =>
      ['stay', 'tie', 'none', 'spare', 'cutDone', 'tense', 'final', 'out'].concat(
        v.phase === 'reveal' ? ['pool', 'picks', 'alive'] : [],
      ),
    own: ['stay', 'spare', 'cutDone'],
    mine: (s, id, v) => ({ pick: (s.g.picks || {})[id], quit: !!v.quit && v.quit.includes(id) }),
    desk: () => ['picks'],
  });
})(globalThis);
