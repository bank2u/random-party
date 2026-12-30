/* Stop the clock, as people see it. What each part is for: docs/new-game.md */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a);
  const rules = root.Games.rules.stop;
  const secs = (ms) => (ms / 1000).toFixed(3);
  const HIDDEN = '?.???';
  const count = (v) => Math.max(1, Math.ceil((v.left || 0) / 1000)); // 3, 2, 1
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
    if (c.on) return;
    c.on = true;
    const step = () => {
      if (!c.on) return;
      const ms = read(c);
      if (c.node && !c.paused) {
        const now = ms < rules.seen ? secs(Math.max(0, ms)) : HIDDEN;
        if (c.node.textContent !== now) c.node.textContent = now;
      }
      requestAnimationFrame(step);
    };
    step();
  }
  const rest = (owner) => {
    clock(owner).on = false;
  };

  /* ---- the big screen ---- */
  const BIG = {};
  const screen = {
    ground: () => 'red',
    place(v, { crowd, grid, beside }) {
      if (v.over) return beside(v, () => true);
      if (v.phase === 'misses') {
        const all = grid(v.final, { x: 90, y: 330, w: 1740, h: 710 }, 1.5);
        for (const id in all)
          Object.assign(all[id], v.out.includes(+id) ? { mood: 'out', cls: 'dark' } : { mood: 'nervous' });
        return all;
      }
      return crowd(v.alive, { mood: v.phase === 'ready' ? 'idle' : 'nervous' });
    },
    build(v, { head, board }) {
      if (v.over)
        return (
          head(v, t('stop_say_over')) +
          `<div class="goal won"><b>${secs(v.target)}</b><span>${t('stop_screen_seconds')}</span></div>` +
          board(t('stop_screen_closestList'))
        );
      if (v.phase === 'misses') return head(v, t('stop_all_whoIsFurthest')) + '<p class="latest"></p>';
      return (
        head(v, v.phase === 'locked' ? t('locked') : t('stop_all_stopAt')) +
        `<div class="goal"><b>${secs(v.target)}</b><span>${t('stop_screen_seconds')}</span></div><p class="watch">${HIDDEN}</p>`
      );
    },
    live(v, { $, text }) {
      if (v.phase === 'run') run(BIG, $('.watch'), v, v.paused);
      else rest(BIG);
      if (v.phase === 'ready') text('.watch', count(v));
      if (v.latest && !v.over)
        text(
          '.latest',
          `${v.names[v.latest.id]}: ${v.latest.by == null ? t('status_skip') : t('stop_all_missedBy', secs(Math.abs(v.latest.by)))}`,
        );
    },
    sound(v, was, { sound, entered }) {
      if ((v.out || []).length > (was.out || []).length) sound.off();
      if (entered && v.phase === 'run') sound.open();
      if (entered && v.phase === 'locked') sound.lock();
      if (v.over && !was.over) sound.good();
    },
  };

  /* ---- a phone: the whole display is the button ---- */
  const phone = {
    demo: ({ few }) =>
      `<div class="demo dial"><b>9.347</b><span>${few([4])}</span><i>9.<u>?</u><u>?</u><u>?</u></i></div>`,
    shape(v, m) {
      if (['ready', 'run'].includes(v.phase) && m.pool && !m.auto && !m.stopped) return 'full';
      if (['run', 'locked'].includes(v.phase) && m.pool) return 'hero';
      if (v.phase === 'misses' && m.pool && (!v.over || m.top)) return 'hero';
    },
    scene(v, m, { shape }) {
      if (shape === 'full')
        return `<button class="halt" data-halt ${v.phase === 'ready' ? 'disabled' : ''}><span>${t('stop_all_stopAt')}</span><b>${secs(v.target)}</b><i class="watch2">${HIDDEN}</i><strong></strong></button>`;
      if (v.lean) return '';
      if (v.over && shape === 'watch')
        return `<h2>${t('stop_phone_closestTo', secs(v.target))}</h2><ol class="top"></ol>`;
      if (v.phase === 'misses') return '<p class="lead latest2"></p>';
      return `<p class="lead goal2">${t('stop_all_stopAt')} <b>${secs(v.target)}</b></p>`;
    },
    live(v, m, { $, put, stage, svg }) {
      const halt = $('.halt');
      if (v.phase === 'run') run(stage, halt && $('.watch2'), m.v, v.paused);
      else rest(stage);
      if (halt && v.phase === 'ready') put('.watch2', count(m.v));
      if (halt)
        put(
          '.halt strong',
          v.phase === 'ready'
            ? t('stop_phone_getReady')
            : read(clock(stage)) < rules.seen
              ? t('stop_phone_tapToStop')
              : t('stop_phone_keepCounting'),
        );
      const line = $('.latest2');
      if (!line) return;
      const now = v.latest && !v.over ? `${v.latest.id} ${v.in}` : '';
      if (line.dataset.now === now) return;
      line.dataset.now = now;
      line.innerHTML = now ? `${svg(v.latest.id, 'out')}<b></b><span></span>` : '';
      if (!now) return;
      line.children[1].textContent = v.names[v.latest.id];
      line.children[2].textContent =
        v.latest.by == null ? t('status_skip') : t('stop_all_missedBy', secs(Math.abs(v.latest.by)));
    },
    you(v, m, { more, left, look }) {
      if (m.auto && v.phase !== 'misses') return ['nervous', '', t('boardPlays')];
      if (v.phase === 'locked' && !m.stopped) return ['out', '', t('status_skip'), more];
      if (v.phase !== 'misses')
        return m.stopped ? ['nervous', '', t('stop_phone_youStopped'), t('stop_all_howClose')] : ['idle', '', ''];
      if (m.top) return ['happy', 'gold', t('youWin'), missed(m.by)];
      if (m.out) return ['out', 'dark', m.by == null ? t('status_skip') : missed(m.by), more];
      return ['happy', 'gold', t('stop_phone_youAreStillIn'), left || look];
    },
    cheer: (v) => v.over,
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
      if (v.over) return ['stop_say_over'];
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
    go: { misses: 'stop_do_misses' },
    say(v, g, me, go) {
      if (v.phase === 'ready' || v.phase === 'run')
        return g.pressed[me]
          ? [t('stop_coach_waitForOthers'), t('stop_all_howClose')]
          : [t('stop_coach_press', secs(v.target)), t('stop_coach_pressMore')];
      if (v.phase !== 'misses') return;
      const best = (v.board || []).find((x) => x.id === me);
      if (best) return [t('stop_coach_won'), missed(best.by), go];
      if (me in v.missed) return [t('coach_lost'), missed(v.missed[me]), go];
      return [t('stop_all_whoIsFurthest'), t('stop_say_misses')];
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

  root.Games.view('stop', { screen, phone, host, coach, bot, value: secs, empty: () => t('status_skip') });
})(globalThis);
