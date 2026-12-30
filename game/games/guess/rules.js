/* Closest guess: one question from the host, answered with a number. The nearest numbers win, the earlier one on a tie.
   Phases: guess, locked, roll, answer. */
(function (root) {
  'use strict';
  const { need, note, plain, spread } = root.Engine;
  /* a practice must not give the host's question away */
  const DEMO = { ask: 'How many seconds are in one day?|หนึ่งวันมีกี่วินาที?', unit: 'seconds|วินาที', answer: 86400 };
  const question = (s) => (s.g.demo ? DEMO : s.quiz);
  const TIME = { guess: 30000, roll: 9000 };

  const nearest = (s, n) =>
    Object.entries(s.g.guess)
      .map(([id, x]) => ({ id: +id, n: x.n, at: x.at }))
      .sort((a, b) => Math.abs(a.n - n) - Math.abs(b.n - n) || a.at - b.at || a.id - b.id);

  function lock(s, rng) {
    const g = s.g,
      sent = Object.values(g.guess).map((x) => x.n);
    // nothing sent: the board guesses near someone else's guess, never near the answer
    for (const id of g.alive)
      if (!g.guess[id]) {
        g.guess[id] = {
          n: Math.round(
            (sent.length ? sent[Math.floor(rng() * sent.length)] : spread(rng, 1, 1000)) * spread(rng, 0.8, 1.2),
          ),
          at: s.t,
        };
        g.auto[id] = true;
      }
    g.goal = question(s).answer;
    g.line = nearest(s, g.goal).map((x) => x.id);
    g.endsAt = null;
    s.phase = 'locked';
    note(s, 'log_locked', Object.keys(g.auto).length);
  }
  const rolled = (s) => Math.round(s.g.goal * (1 - (1 - Math.min(1, (s.t - s.g.rollAt) / TIME.roll)) ** 3));

  root.Games.add('guess', {
    time: TIME,
    quiz: true, // this game asks the host's own question, s.quiz
    question,

    step: (s) => ({ intro: 'ask', guess: 'lock', locked: 'roll', answer: 'winners' })[s.phase],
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
      if (n != null) Object.assign(v, { count: n, board: nearest(s, n).slice(0, need(s)) });
    },
    show: () => ['ask', 'unit', 'board', 'count'],
    own: ['ask', 'unit'],
    mine: (s, id, v) => ({
      guess: (s.g.guess || {})[id],
      top: !!v.board && v.board.some((x) => x.id === id),
    }),
    desk: ['guess'],
  });
})(globalThis);
