/* Stop the clock, as people see it. What each part is for: docs/new-game.md */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a);
  const rules = root.Games.rules.stop;
  const secs = (ms) => (ms / 1000).toFixed(3);
  const HIDDEN = '?.???';
  /* "0.082 seconds too early" */
  const missed = (by) =>
    by == null
      ? t('status_skip')
      : by === 0
        ? t('stop_all_exactlyOnTime')
        : t(by < 0 ? 'stop_all_tooEarly' : 'stop_all_tooLate', secs(Math.abs(by)));

  /* ---- a clock that runs by itself between two messages. One for the big screen and one for each phone ---- */
  const clocks = new WeakMap();
  function clock(owner) {
    if (!clocks.has(owner)) clocks.set(owner, { from: 0, on: false, msg: null, node: null });
    return clocks.get(owner);
  }
  const read = (c) => performance.now() - c.from;
  function run(owner, node, msg, paused) {
    const c = clock(owner);
    if (c.msg !== msg) {
      // the first message starts it, and later ones only mend it, so that the network cannot make it jump
      const from = performance.now() - msg.ran;
      if (!c.on || c.paused || Math.abs(from - c.from) > 1500) c.from = from;
      c.msg = msg;
    }
    c.paused = paused;
    c.node = node;
    c.on = true;
    if (!c.loop) step(c);
  }
  /* 30 pictures a second, which looks the same as 60. Once the clock hides there is nothing to draw, so the phone rests */
  function step(c, now) {
    c.loop = false;
    if (!c.on || !c.node || c.paused) return;
    const ms = read(c),
      seen = ms < rules.seen;
    if (!seen || !now || now - c.drew > 25) {
      const text = seen ? secs(Math.max(0, ms)) : HIDDEN;
      if (c.node.textContent !== text) c.node.textContent = text;
      c.drew = now || 0;
    }
    if (!seen) return;
    c.loop = true;
    requestAnimationFrame((at) => step(c, at));
  }
  const rest = (owner) => {
    clock(owner).on = false;
  };

  /* ---- the big screen ---- */
  const BIG = {};
  const screen = {
    ground: () => 'red',
    place(v, { crowd, beside }) {
      if (v.phase === 'times') return beside(v, () => true);
      return crowd(v.alive, { mood: v.phase === 'ready' ? 'idle' : 'nervous' });
    },
    build(v, { head, board }) {
      if (v.phase === 'times')
        return (
          head(v, t('stop_all_whoIsClosest')) +
          `<div class="goal won noclock"><b>${secs(v.target)}</b><span>${t('stop_all_seconds')}</span></div>` +
          board(t('stop_screen_closestList'))
        );
      return (
        head(v, v.phase === 'locked' ? t('locked') : t('stop_all_stopAt')) +
        `<div class="goal noclock"><b>${secs(v.target)}</b><span>${t('stop_all_seconds')}</span></div><p class="watch">${HIDDEN}</p>`
      );
    },
    live(v, { $ }) {
      if (v.phase === 'run') run(BIG, $('.watch'), v, v.paused);
      else rest(BIG);
    },
    sound(v, was, { sound, entered }) {
      if (entered && v.phase === 'run') sound.open();
      if (entered && v.phase === 'locked') sound.lock();
    },
  };

  /* ---- a phone: the whole display is the button ---- */
  const phone = {
    lasts: { run: rules.seen },
    demo: ({ few }) =>
      `<div class="demo dial"><b>9.347</b><span>${few([4])}</span><i>9.<u>?</u><u>?</u><u>?</u></i></div>`,
    shape(v, m) {
      if (['ready', 'run'].includes(v.phase) && m.pool && !m.auto && !m.stopped) return 'full';
      if (['run', 'locked'].includes(v.phase) && m.pool) return 'hero';
    },
    scene(v, m, { shape }) {
      if (shape === 'full')
        return `<button class="halt" data-halt><span>${t('stop_all_stopAt')}</span><b>${secs(v.target)}</b><i class="watch2">${HIDDEN}</i><strong></strong></button>`;
      if (v.lean) return '';
      if (v.phase === 'times')
        return `<p class="lead">${t('stop_all_stopAt')}</p><p class="ans"><strong class="sum">${secs(v.target)}</strong> ${t('stop_all_seconds')}</p><p class="lead whose"></p><ol class="top"></ol>`;
      return `<p class="lead goal2">${t('stop_all_stopAt')} <b>${secs(v.target)}</b></p>`;
    },
    live(v, m, { $, put, stage }) {
      const halt = $('.halt');
      if (v.phase === 'run') run(stage, halt && $('.watch2'), m.v, v.paused);
      else rest(stage);
      if (halt)
        put('.halt strong', read(clock(stage)) < rules.seen ? t('stop_phone_tapToStop') : t('stop_phone_keepCounting'));
      if (v.board) put('.whose', t(v.named < v.board.length ? 'namesComing' : 'stop_phone_theseWereClosest'));
    },
    you(v, m, { lost }) {
      if (m.auto && v.phase !== 'times') return ['nervous', '', t('boardPlays')];
      if (['locked', 'times'].includes(v.phase) && !m.stopped) return ['out', '', t('status_skip'), lost];
      if (v.phase !== 'times')
        return m.stopped ? ['nervous', '', t('stop_phone_youStopped'), t('stop_all_howClose')] : ['idle', '', ''];
      const at = t('stop_phone_youStoppedAt', secs(m.time));
      if (m.told) return ['happy', 'gold', t('youWin'), `${at}<br>${missed(m.by)}`];
      if (m.stand === 'out') return ['out', '', at, `${missed(m.by)}<br>${lost}`];
      return ['nervous', '', at, `${missed(m.by)}<br>${t(m.stand === 'in' ? 'yourNameSoon' : 'stop_phone_isItClose')}`];
    },
    hope: () => ({ stopped: true }),
    /* the moment of the touch counts, so not a click, which comes when the finger lifts */
    wire(el, { act, stage }) {
      const press = (e) => {
        const b = e.target.closest('[data-halt]');
        if (!b || b.disabled || clock(stage).paused || !clock(stage).on) return;
        e.preventDefault();
        act({ type: 'stop', ms: Math.round(read(clock(stage))) });
      };
      el.addEventListener('pointerdown', press);
      el.addEventListener('keydown', (e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && press(e));
    },
  };

  /* ---- the host's desk ---- */
  const host = {
    say(v) {
      if (v.phase === 'ready') return ['stop_say_ready', secs(v.target)];
      if (v.phase === 'times' && v.named === v.board.length) return ['stop_say_over'];
    },
    then: { ready: 'run', run: 'locked' },
    acted: (v) => (v.phase === 'run' ? v.done.length : null),
    status(id, v, g) {
      if (v.phase === 'run') return g.pressed[id] ? ['done', t('status_done')] : ['todo', t('status_todo')];
      if (v.phase === 'locked' && !g.pressed[id]) return ['out', t('status_skip')];
    },
    playFor: (id, v, g, { button }) =>
      v.phase === 'run' && g.pool.includes(id) && !g.pressed[id] ? button('stop', t('stop_desk_stopForGuest')) : '',
    does: { stop: () => ({ type: 'stop' }) },
  };

  /* ---- the trial ---- */
  const coach = {
    goal: ['stop_coach_goal', 'stop_coach_goalMore'],
    go: { times: 'stop_do_times' },
    say(v, g, me, go) {
      if (v.phase === 'ready' || v.phase === 'run')
        return g.pressed[me]
          ? [t('stop_coach_waitForOthers'), t('stop_all_howClose')]
          : [t('stop_coach_press', secs(v.target)), t('stop_coach_pressMore')];
      if (v.phase !== 'times') return;
      const by = me in g.stops ? missed(g.stops[me] - g.target) : t('status_skip');
      if (v.named < v.board.length) return [t('namesComing'), by];
      return [t(v.board.some((x) => x.id === me) ? 'stop_coach_won' : 'coach_lost'), by, go];
    },
  };
  const bot = {
    plan: (s, v, ids, rand) =>
      s.phase === 'run'
        ? ids(v.alive)
            .filter(() => rand() > 0.03) // someone always forgets to press
            .map((id) => [id, { at: s.g.runAt + s.g.target + (rand() + rand() - 1) * 2600 }])
        : [],
    move: (s, p) => ({ type: 'stop', ms: p.at - s.g.runAt }),
  };

  root.Games.view('stop', {
    countdown: (v) => v.phase === 'ready' && [t('stop_all_stopAt'), `${secs(v.target)} ${t('stop_all_seconds')}`],
    screen,
    phone,
    host,
    coach,
    bot,
    value: (n, x) => (x.id == null ? secs(n).replace(/\d{3}$/, 'xxx') : secs(n)),
    diff: (x) => `${x.by > 0 ? '+' : x.by < 0 ? '\u2212' : ''}${secs(Math.abs(x.by))}`,
    empty: () => t('status_skip'),
  });
})(globalThis);
