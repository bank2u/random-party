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
    E.act(s, { type: 'next' }, Math.random, 1);
    return s;
  }

  /* a question waits until you have answered it */
  function pace(s, me) {
    const g = s.g;
    if (s.phase === 'pick' && g.alive.includes(me) && g.picks[me] == null) g.endsAt = s.t + E.TIME.pick;
    if (s.phase === 'guess' && !g.guess[me]) g.endsAt = s.t + E.TIME.guess;
  }

  /* [headline, explanation, label of the button that moves on, or nothing when it is your turn] */
  function say(s, me) {
    const v = E.view(s),
      g = s.g,
      n = v.n,
      todo = E.step(s),
      inn = v.alive.includes(me),
      top = v.board && v.board.some((x) => x.id === me);
    const on = {
        lock: 'c_lock',
        reveal: 'do_reveal',
        roll: 'do_roll',
        cut: 'c_dLights',
        winners: 'c_show',
        pick: 'do_again',
      }[todo],
      go = on && t(on);
    const goal = { minority: ['c_mGoal', 'c_mMore'], sell: ['c_sGoal', 'c_sMore'], guess: ['c_gGoal', 'c_gMore'] }[
      v.game
    ];
    switch (v.phase) {
      case 'intro':
        return [t(goal[0]), t(goal[1], n), t('c_start')];
      case 'pick':
      case 'guess': {
        const did = v.phase === 'guess' ? g.guess[me] : g.picks[me] != null;
        if (v.phase === 'pick' && !inn) return [t('c_out'), t('c_left', v.alive.length, n), t('c_lock')];
        return did ? [t('c_picked'), t('c_pickedMore'), t('c_lock')] : [t('c_pickNow'), t('c_pickWait')];
      }
      case 'locked':
        return [t('c_lockedAll'), t(goal[1], n), go];
      case 'reveal':
        return [t(inn ? 'c_in' : 'c_out'), t('c_left', v.alive.length, n), go];
      case 'bell':
        return [t('c_sBell'), t(goal[1], n)];
      case 'trade':
        return !g.sold[me]
          ? [t('c_sGo'), t('c_sGoMore')]
          : top
            ? [t('c_sTop', n), t('c_sTopMore')]
            : [t('soldLow'), t('soldAt', T.baht(g.sold[me].p))];
      case 'closed':
        return [
          t(top ? 'c_sWon' : 'c_lost'),
          t('c_sEnd', T.baht(g.sold[me].p), T.baht(v.board[v.board.length - 1].n)),
          go,
        ];
      case 'roll':
        return [t(top ? 'closeNow' : 'closeNot'), t('youGuessed', T.num(g.guess[me].n))];
      case 'answer':
        return [t(top ? 'c_gWon' : 'c_lost'), t('c_gEnd', T.num(g.guess[me].n), T.num(v.count)), go];
    }
    if (v.phase === 'cut')
      return v.cutDone
        ? [v.alive.includes(me) ? t('c_cutIn') : t('c_cutOut'), t('c_cutDone', n), t('c_show')]
        : [t('c_cut'), t('c_cutMore', n)];
    const w = v.winners && v.winners.find((x) => x.id === me);
    return [w ? t('c_won', w.prize ? T.two(w.prize) : '') : t('c_lost'), t(w && w.extra ? 'c_extra' : 'c_again2')];
  }

  function render(s, me) {
    const v = E.view(s),
      [head, more, go] = say(s, me),
      end = !!v.winners,
      now = JSON.stringify([T.lang, head, more, go, end]);
    if (now === key) return;
    key = now;
    const had = el.contains(document.activeElement) && document.activeElement.dataset.c;
    el.innerHTML = `<div><h2>${esc(head)}</h2><p>${esc(more)}</p></div><div class="moves">${end ? `<button class="btn main" data-c="again">${t('c_again')}</button><button class="btn" data-c="other">${t('c_nextGame')}<span>: ${t(after(v.game))}</span></button>` : go ? `<button class="btn main" data-c="next">${esc(go)}</button>` : ''}<button class="btn" data-c="leave">${t('c_leave')}</button></div>`;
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
