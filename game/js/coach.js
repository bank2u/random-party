/* Try one game: a strip that says what to do now, what is going on, and why you won or lost. Only for the trial. */
(function (root) {
  'use strict';
  const T = root.Text,
    E = root.Engine,
    t = (...a) => T.t(...a),
    { esc } = root.Screen;
  const PRIZES = [
    'Earbuds|หูฟังไร้สาย',
    'Kettle|กาต้มน้ำ',
    'Speaker|ลำโพง',
    'Buffet for two|บุฟเฟต์สองที่',
    'Keyboard|คีย์บอร์ด',
  ];
  const after = (g) => E.GAMES[(E.GAMES.indexOf(g) + 1) % E.GAMES.length];
  let el,
    key = '';

  function make(game) {
    const d = root.Sample.make();
    d.rounds = [{ game, prizes: PRIZES }];
    const s = E.create(d);
    E.act(s, { type: 'next' }, Math.random);
    return s;
  }

  const coach = (v) => root.Games.views[v.game].coach;
  const SHARED = ['lobby', 'intro', 'winners', 'settled', 'end'];
  /* a question waits until you have answered it */
  function pace(s, me) {
    if (SHARED.includes(s.phase)) return;
    const v = E.view(s),
      { waits } = coach(v);
    if (waits && waits(v, s.g, me)) s.g.endsAt = s.t + root.Games.rules[v.game].time[s.phase];
  }

  /* [headline, explanation, label of the button that moves on, or nothing when it is your turn] */
  function say(s, me) {
    const v = E.view(s),
      g = s.g,
      n = v.n,
      todo = E.step(s),
      { goal, waits } = coach(v),
      on = { lock: 'coach_lock', winners: 'coach_show', ...coach(v).go }[todo],
      go = on && t(on);
    if (v.phase === 'intro') return [t(goal[0]), t(goal[1], n), t('coach_start')];
    if (!SHARED.includes(v.phase)) {
      const own = coach(v).say(v, g, me, go);
      if (own) return own;
      if (v.phase === 'locked') return [t('coach_lockedAll'), t(goal[1], n), go];
      return waits(v, g, me)
        ? [t('coach_pickNow'), t('coach_pickWait')]
        : [t('coach_picked'), t('coach_pickedMore'), t('coach_lock')];
    }
    const w = v.winners && v.winners.find((x) => x.id === me);
    if (v.at === 'host') return [t(w ? 'youWin' : 'coach_lost'), t('prizesNext'), t('do_present')];
    return [
      w ? (w.prize ? t('coach_won', T.two(w.prize)) : t('youWin')) : t('coach_lost'),
      t(w && w.extra ? 'coach_extra' : 'coach_tryAgain'),
    ];
  }

  function render(s, me) {
    const v = E.view(s),
      [head, more, go] = say(s, me),
      end = !!v.winners && !['who', 'host'].includes(v.at),
      now = JSON.stringify([T.lang, head, more, go, end]);
    if (now === key) return;
    key = now;
    const had = el.contains(document.activeElement) && document.activeElement.dataset.c;
    el.innerHTML = `<div><h2>${esc(head)}</h2><p>${esc(more)}</p></div><div class="moves">${end ? `<button class="btn main" data-c="again">${t('coach_again')}</button><button class="btn" data-c="other">${t('coach_nextGame')}<span>: ${t(after(v.game) + '_name')}</span></button>` : go ? `<button class="btn main" data-c="next">${esc(go)}</button>` : ''}<button class="btn" data-c="leave">${t('coach_leave')}</button></div>`;
    if (had) {
      const b = el.querySelector('.main');
      if (b) b.focus();
    }
  }
  function attach(node, does) {
    el = node;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) does(b.dataset.c);
    });
  }
  root.Coach = {
    after,
    attach,
    make,
    pace,
    render,
    reset() {
      key = '';
    },
    go() {
      const b = el.querySelector('.main');
      if (b) b.click();
    },
  };
})(globalThis);
