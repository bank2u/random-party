/* Closest guess: one question from the host, answered with a number. The nearest numbers win, the earlier one on a tie.
   Phases: guess, locked, roll, answer. The list shows the best guesses at once, and whose they are after the answer, the last place first. */
(function (root) {
  'use strict';
  const { allNamed, byBoard, giveUp, named: names, need, note, plain, shuffle, spread } = root.Engine;
  /* a practice must not give the host's question away */
  const DEMO = { ask: 'How many seconds are in one day?|หนึ่งวันมีกี่วินาที?', unit: 'seconds|วินาที', answer: 86400 };
  const question = (s) => (s.g.demo ? DEMO : s.quiz);
  const TIME = { guess: 30000, roll: 9000 };

  const nearest = (g, n) =>
    Object.entries(g.guess)
      .map(([id, x]) => ({ id: +id, n: x.n, at: x.at }))
      .sort((a, b) => Math.abs(a.n - n) - Math.abs(b.n - n) || a.at - b.at || a.id - b.id);

  function lock(s, rng) {
    const g = s.g,
      sent = Object.values(g.guess).map((x) => x.n);
    // no phone: the board guesses near someone else's guess, never near the answer
    for (const id of g.alive)
      if (!g.guess[id] && byBoard(s, id)) {
        g.guess[id] = {
          n: Math.round(
            (sent.length ? sent[Math.floor(rng() * sent.length)] : spread(rng, 1, 1000)) * spread(rng, 0.8, 1.2),
          ),
          at: s.t,
        };
        g.auto[id] = true;
      }
    // a phone that sent nothing gives up the round
    const late = g.alive.filter((id) => !g.guess[id]);
    giveUp(s, late);
    g.goal = question(s).answer;
    g.line = [...nearest(g, g.goal).map((x) => x.id), ...shuffle(late, rng)];
    g.last = g.line.length - late.length;
    g.endsAt = null;
    s.phase = 'locked';
    note(s, 'guess_log_locked', late.length);
  }
  const rolled = (s) => Math.round(s.g.goal * (1 - (1 - Math.min(1, (s.t - s.g.rollAt) / TIME.roll)) ** 3));

  /* the places that have a guess: fewer than the prizes when too few sent one */
  const places = (s) => Math.min(need(s), s.g.last);
  const named = (s) => (s.phase === 'answer' ? names(places(s), s.t - s.g.rollAt - TIME.roll) : 0);

  root.Games.add('guess', {
    time: TIME,
    mark: (s, id) => ((s.g.guess || {})[id] ? Math.abs(s.g.guess[id].n - s.g.goal) : null),
    quiz: true, // this game asks the host's own question, s.quiz
    question,
    /* is this guest among the best n, while the number stands at count? */
    top: (g, id, count, n) =>
      nearest(g, count)
        .slice(0, n)
        .some((x) => x.id === id),

    step: (s) =>
      s.phase === 'answer'
        ? allNamed(places(s), s.t - s.g.rollAt - TIME.roll) && 'winners'
        : { intro: 'ask', guess: 'lock', locked: 'roll' }[s.phase],
    go: {
      ask(s) {
        Object.assign(s.g, { guess: {}, endsAt: s.t + TIME.guess });
        s.phase = 'guess';
      },
      lock,
      roll(s) {
        s.phase = 'roll';
        s.g.rollAt = s.t;
      },
    },
    tick(s, rng) {
      if (s.phase === 'guess' && s.t >= s.g.endsAt) lock(s, rng);
      else if (s.phase === 'roll' && s.t - s.g.rollAt >= TIME.roll) s.phase = 'answer';
    },
    moves: {
      guess(s, a) {
        const n = plain(a.n);
        if (s.phase !== 'guess' || n == null || a.n === '') return false;
        s.g.guess[a.id] = { n, at: s.t };
        return true;
      },
    },

    view(s, v) {
      if (!['guess', 'locked', 'roll', 'answer'].includes(s.phase)) return;
      Object.assign(v, { ask: question(s).ask, unit: question(s).unit, done: Object.keys(s.g.guess).map(Number) });
      const n = s.phase === 'roll' ? rolled(s) : s.phase === 'answer' ? s.g.goal : null;
      if (n == null) return;
      const k = places(s),
        known = named(s);
      Object.assign(v, {
        count: n,
        named: known,
        board: nearest(s.g, n)
          .slice(0, k)
          .map((x, i) => ({ id: i >= k - known ? x.id : null, n: x.n })),
      });
    },
    show: () => ['ask', 'unit', 'board', 'count', 'named'],
    own: ['ask', 'unit'],
    mine: (s, id, v) => ({
      guess: (s.g.guess || {})[id],
      top: !!v.board && root.Games.rules.guess.top(s.g, id, v.count, v.n),
      told: !!v.board && v.board.some((x) => x.id === id), // the name is up
    }),
    desk: () => ['guess'],
  });
})(globalThis);
