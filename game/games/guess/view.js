/* Closest guess, as people see it. What each part is for: docs/new-game.md */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a);
  const typed = (x) => x.replace(/[,\s]/g, '');

  /* ---- the big screen ---- */
  const screen = {
    ground: () => 'pink',
    place(v, { crowd, beside }) {
      if (v.board) return beside(v, () => v.phase === 'answer');
      const all = crowd(v.alive);
      for (const id in all) all[id].mood = v.phase === 'locked' ? 'nervous' : v.done.includes(+id) ? 'happy' : 'idle';
      return all;
    },
    build(v, { head, board, esc, fit }) {
      const ask = T.two(v.ask),
        big = `<div class="asked"><h2 style="font-size:${fit(ask, 92, 3000)}px">${esc(ask)}</h2></div>`;
      if (v.phase === 'guess') return head(v, t('guess_name')) + big + '<p class="tally"></p>';
      if (v.phase === 'locked') return head(v, t('locked')) + big;
      return (
        head(v, v.phase === 'roll' ? t('guess_screen_countingUp') : t('guess_screen_theAnswer')) +
        `<div class="rolling"><p style="font-size:${fit(ask, 44, 2200)}px">${esc(ask)}</p><strong></strong><span>${esc(T.two(v.unit))}</span></div>` +
        board(t('guess_all_closestList'))
      );
    },
    live(v, { $, text }) {
      if (v.phase === 'guess') text('.tally', t('guess_all_answeredCount', v.done.length, v.alive.length));
      if (v.phase === 'answer')
        text('.board h3', v.named === v.board.length - 1 ? root.Screen.naming(v) : t('guess_all_closestList'));
      if (v.count != null) {
        text('.rolling strong', T.num(v.count));
        $('.rolling strong').style.fontSize = Math.min(330, 2100 / T.num(v.count).length) + 'px';
      }
    },
    sound(v, was, { sound, entered }) {
      if (entered && v.phase === 'locked') sound.lock();
      if (entered && v.phase === 'answer') sound.good();
    },
  };

  /* ---- a phone: numbers, with keys of our own so nothing slides over the question ---- */
  const RUB =
    '<svg viewBox="0 0 32 24" width="32"><path d="M11 2h17a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H11L2 12Z M15 8l8 8 M23 8l-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  const phone = {
    demo: ({ few }) =>
      `<div class="demo ruler"><span style="left:14%">${few([7])}</span><span class="win" style="left:58%">${few([3])}</span><span style="left:88%">${few([9])}</span><i></i></div>`,
    shape: (v, m) => (v.phase === 'guess' && m.pool ? 'full' : null),
    scene(v, m, { esc, shape }) {
      const ask = esc(T.two(v.ask));
      if (v.phase === 'guess')
        return shape === 'full'
          ? `<form class="ask2" autocomplete="off"><h2>${ask}</h2><p class="tally2"></p><label><input name="n" inputmode="none" autocomplete="off" maxlength="9" aria-label="${t('guess_all_numberField')}" placeholder="?" value="${m.guess ? m.guess.n : ''}"><span>${esc(T.two(v.unit))}</span></label><div class="keys9">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" data-k="del" aria-label="${t('guess_phone_deleteDigit')}">${RUB}</button><button type="button" data-k="0">0</button><button class="go2" data-a="guess">${t('guess_phone_send')}</button></div></form>`
          : `<div class="mid"><h2 class="ask3">${ask}</h2><p class="lead tally2"></p></div>`;
      if (v.lean) return '';
      if (v.phase === 'locked')
        return `<div class="mid"><h2 class="ask3">${ask}</h2><p class="lead">${t('locked')}</p></div>`;
      return `<p class="lead">${ask}</p><p class="ans"><strong class="sum"></strong> ${esc(T.two(v.unit))}</p><p class="lead whose"></p><ol class="top"></ol>`;
    },
    live(v, m, { $, put, shape, own }) {
      if (v.count != null) put('.sum', T.num(v.count));
      if (v.board)
        put(
          '.whose',
          v.phase === 'answer' && v.named < v.board.length ? root.Screen.naming(v) : t('guess_all_closestList'),
        );
      if (v.phase !== 'guess') return;
      put(
        '.tally2',
        shape === 'full' && m.guess
          ? t('guess_phone_youSent', T.num(m.guess.n))
          : v.lean
            ? ''
            : t('guess_all_answeredCount', v.acted, v.in),
      );
      const f = $('.ask2');
      if (f && !own && m.guess && f.n.value !== String(m.guess.n)) f.n.value = m.guess.n;
      if (f) f.classList.toggle('sent', !!m.guess && typed(f.n.value) === String(m.guess.n));
    },
    you(v, m, { look, lost, gaveUp }) {
      const p = v.phase,
        said = m.guess ? t('guess_all_youGuessed', T.num(m.guess.n)) : '';
      if (p === 'guess') return m.guess ? ['happy', '', ''] : ['idle', '', ''];
      if (!m.guess) return ['out', '', ...gaveUp];
      if (p === 'locked') return ['nervous', '', said, v.lean ? look : t('watchCount')];
      if (p === 'roll')
        return m.top
          ? ['happy', 'gold', said, t('guess_all_youAreClose')]
          : ['nervous', '', said, t('guess_all_othersAreCloser')];
      if (m.told) return ['happy', 'gold', t('youWin'), said];
      return m.top ? ['nervous', '', said, t('yourNameSoon')] : ['out', '', said, lost];
    },
    todo: (v, m) => v.phase === 'guess' && m.pool && !m.guess,
    hope: (a) => (/^\d+$/.test(a.n) ? { guess: { n: +a.n } } : null),
    wire(el, { act, again }) {
      const key = (b) => {
        const n = el.querySelector('.ask2').n;
        n.value = b.dataset.k === 'del' ? n.value.slice(0, -1) : (n.value + b.dataset.k).slice(0, 9);
        again();
      };
      el.addEventListener('pointerdown', (e) => {
        const k = e.target.closest('[data-k]');
        if (!k) return;
        e.preventDefault();
        key(k);
      });
      el.addEventListener('keydown', (e) => {
        const k = e.target.closest('[data-k]');
        if (!k || (e.key !== ' ' && e.key !== 'Enter')) return;
        e.preventDefault();
        key(k);
      });
      el.addEventListener('submit', (e) => {
        if (!e.target.matches('.ask2')) return;
        e.preventDefault();
        const n = e.target.n;
        if (act({ type: 'guess', n: typed(n.value) }) !== false && document.activeElement === n) n.blur();
      });
    },
  };

  /* ---- the host's desk ---- */
  const host = {
    say(v) {
      if (v.phase === 'guess') return ['guess_say_guess', T.two(v.ask)];
      if (v.phase === 'answer') return ['guess_say_answer', T.num(v.count), T.two(v.unit)];
    },
    then: { guess: 'locked' },
    acted: (v) => (v.phase === 'guess' ? v.done.length : null),
    status: (id, v, g) => (g.guess[id] ? ['done', T.num(g.guess[id].n)] : ['todo', t('status_todo')]),
    playFor: (id, v, g) =>
      v.phase === 'guess' && v.alive.includes(id)
        ? `<form id="for" data-do="guess"><input name="n" inputmode="numeric" aria-label="${t('guess_all_numberField')}" value="${g.guess[id] ? g.guess[id].n : ''}"><button class="btn">${t('guess_desk_send')}</button></form>`
        : '',
    does: { guess: (form) => ({ type: 'guess', n: typed(form.n.value) }) },
  };

  /* ---- the trial ---- */
  const coach = {
    goal: ['guess_coach_goal', 'guess_coach_goalMore'],
    go: { roll: 'guess_do_roll' },
    waits: (v, g, id) => v.phase === 'guess' && !g.guess[id],
    say(v, g, me, go) {
      if (v.phase !== 'roll' && v.phase !== 'answer') return;
      const top = root.Games.rules.guess.top(g, me, v.count, v.n),
        mine = g.guess[me] ? T.num(g.guess[me].n) : '–';
      return v.phase === 'roll'
        ? [t(top ? 'guess_all_youAreClose' : 'guess_all_othersAreCloser'), t('guess_all_youGuessed', mine)]
        : v.named < v.board.length
          ? [t('namesComing'), t('guess_all_youGuessed', mine)]
          : [t(top ? 'guess_coach_won' : 'coach_lost'), t('guess_coach_result', mine, T.num(v.count)), go];
    },
  };
  const bot = {
    plan: (s, v, ids, rand) =>
      s.phase === 'guess' ? ids(v.alive).map((id) => [id, { at: s.t + 2500 + rand() * 22000 }]) : [],
    // stand-ins for people who have a rough idea
    move: (s, p, rand) => ({
      type: 'guess',
      n: Math.round(root.Games.rules.guess.question(s).answer * Math.exp((rand() + rand() - 1) * 1.1)),
    }),
  };

  root.Games.view('guess', {
    screen,
    phone,
    host,
    coach,
    bot,
    mark: (n) => t('guess_all_offBy', T.num(n)),
    value: (n) => T.num(n),
    diff: (x, v) => t('guess_all_offBy', T.num(Math.abs(x.n - v.count))),
    empty: () => '',
  });
})(globalThis);
