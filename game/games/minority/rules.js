/* Odd ones in: everyone picks a side and the smaller side stays in. When few enough are left, lights go out one by one.
   Phases: pick, locked, reveal (and round again), cut. */
(function (root) {
  'use strict';
  const { shuffle, need, note } = root.Engine;
  const TIME = { pick: 20000, cut: 650 }; // cut: from one light to the next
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

  /* The whole result is settled and saved here, before anything is shown. */
  function lock(s, rng) {
    const g = s.g,
      n = need(s);
    for (const id of g.alive)
      if (g.picks[id] == null) {
        g.picks[id] = Math.floor(rng() * 2);
        g.auto[id] = true;
      }
    const sides = [0, 1].map((i) => g.alive.filter((id) => g.picks[id] === i));
    const [a, b] = sides.map((x) => x.length);
    if (!a || !b)
      g.res = { stay: null }; // everyone agreed: nobody is out, ask again
    else {
      const tie = a === b,
        stay = tie ? Math.floor(rng() * 2) : a < b ? 0 : 1;
      g.res = { stay, tie };
      if (sides[stay].length <= 2 * n) {
        g.line = [
          ...shuffle(sides[stay], rng),
          ...shuffle(sides[1 - stay], rng),
          ...g.gone.flatMap((x) => shuffle(x, rng)),
        ];
        g.last = sides[stay].length;
      } // few enough: lights out decides the rest
    }
    g.endsAt = null;
    s.phase = 'locked';
    note(s, 'log_locked', Object.keys(g.auto).length);
  }

  function reveal(s) {
    const g = s.g;
    s.phase = 'reveal';
    if (g.res.stay == null) return;
    const out = g.alive.filter((id) => g.picks[id] !== g.res.stay);
    g.gone.unshift(out);
    g.alive = g.alive.filter((id) => g.picks[id] === g.res.stay);
  }

  const cutTotal = (s) => Math.max(0, s.g.last - need(s));

  root.Games.add('minority', {
    time: TIME,
    questions: QUESTIONS,
    round: () => ({ picks: {}, gone: [], cut: 0 }),

    step(s) {
      const g = s.g;
      switch (s.phase) {
        case 'intro':
          return 'pick';
        case 'pick':
          return 'lock';
        case 'locked':
          return 'reveal';
        case 'reveal':
          return !g.line ? 'pick' : cutTotal(s) ? 'cut' : 'winners';
        case 'cut':
          return g.cut < cutTotal(s) ? null : 'winners';
      }
    },
    go: {
      pick,
      lock,
      reveal,
      cut(s) {
        s.phase = 'cut';
        s.g.cutAt = s.t;
      },
    },
    tick(s, rng) {
      const g = s.g;
      if (s.phase === 'pick' && s.t >= g.endsAt) lock(s, rng);
      else if (s.phase === 'cut') g.cut = Math.min(cutTotal(s), Math.floor((s.t - g.cutAt) / TIME.cut));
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
      if (s.phase === 'reveal') Object.assign(v, { picks: { ...g.picks }, stay: g.res.stay, tie: !!g.res.tie });
      if (s.phase === 'cut') {
        const out = g.line.slice(need(s), g.last).reverse().slice(0, g.cut);
        Object.assign(v, {
          final: v.alive,
          out,
          alive: v.alive.filter((id) => !out.includes(id)),
          cutDone: g.cut >= cutTotal(s),
        });
      }
    },
    show: (v) =>
      ['stay', 'tie', 'cutDone', 'final', 'out'].concat(v.phase === 'reveal' ? ['pool', 'picks', 'alive'] : []),
    own: ['stay', 'cutDone'],
    mine: (s, id) => ({ pick: (s.g.picks || {})[id] }),
    desk: ['picks'],
  });
})(globalThis);
