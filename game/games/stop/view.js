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

  /* what is going on while the lights go out */
  const now = (v) =>
    v.cutDone
      ? t(v.final.length > v.out.length ? 'stop_all_theseWereClosest' : 'stop_all_nobodyPressed')
      : v.tense
        ? t('lastLight', (v.in || v.alive.length) - v.n)
        : v.limit
          ? t('stop_all_line', v.limit / 1000)
          : t(v.few ? 'stop_all_oneByOne' : 'stop_all_howClose');

  /* ---- a clock that runs by itself between two messages. One for the big screen and one for each phone ---- */
  const clocks = new WeakMap();
  function clock(owner) {
    if (!clocks.has(owner)) clocks.set(owner, { from: 0, on: false, msg: null, node: null });
    return clocks.get(owner);
  }
  const read = (c) => performance.now() - c.from;
  /* then: what stands there once the clock hides */
  function run(owner, node, msg, paused, then = HIDDEN) {
    const c = clock(owner);
    if (c.msg !== msg) {
      // the first message starts it, and later ones only mend it, so that the network cannot make it jump
      const from = performance.now() - msg.ran;
      if (!c.on || c.paused || Math.abs(from - c.from) > 1500) c.from = from;
      c.msg = msg;
    }
    c.paused = paused;
    c.node = node;
    c.then = then;
    c.on = true;
    if (!c.loop) step(c);
  }
  /* 30 pictures a second, which looks the same as 60. Once the clock hides there is nothing to draw, so the phone rests */
  function step(c, now) {
    c.loop = false;
    if (!c.on || !c.node) return;
    const ms = c.paused ? c.msg.ran : read(c),
      seen = ms < rules.seen;
    if (!seen || !now || now - c.drew > 25) {
      const text = seen ? secs(Math.max(0, ms)) : c.then;
      if (c.node.textContent !== text) c.node.textContent = text;
      if (c.then !== HIDDEN && c.node.classList.contains('ask') === seen) c.node.classList.toggle('ask', !seen); // words are smaller
      c.drew = now || 0;
    }
    if (!seen || c.paused) return;
    c.loop = true;
    requestAnimationFrame((at) => step(c, at));
  }
  const rest = (owner) => {
    clock(owner).on = false;
  };

  /* ---- the big screen ---- */
  const BIG = {};
  const screen = {
    ground: (v) => (v.phase === 'times' ? 'ink' : 'red'),
    place(v, { crowd, grid }) {
      if (v.phase === 'times') {
        const all = grid(v.final, { x: 70, y: 350, w: 1780, h: 700 }, 1.9);
        for (const id in all)
          Object.assign(
            all[id],
            v.out.includes(+id)
              ? { mood: 'out', cls: 'dark' }
              : { mood: v.cutDone ? 'happy' : 'nervous', cls: v.tense ? 'flick' : '' },
          );
        return all;
      }
      return crowd(v.alive, { mood: v.phase === 'ready' ? 'idle' : 'nervous' });
    },
    build(v, { head }) {
      if (v.phase === 'times')
        return head(v, '') + `<p class="closing ${v.limit ? 'line' : ''}"></p><p class="still"></p>`;
      const over = v.phase === 'locked'; // it waits for the host
      return (
        head(v, t(over ? 'stop_all_timeIsUp' : 'stop_all_stopAt')) +
        `<div class="goal noclock"><b>${secs(v.target)}</b><span>${t('stop_all_seconds')}</span></div><p class="watch ${over ? 'ask' : ''}">${over ? t(v.nobody ? 'stop_all_nobodyPressed' : 'stop_all_whoWasClosest') : HIDDEN}</p>`
      );
    },
    live(v, { $, text }) {
      if (v.phase === 'times') {
        text('.closing', now(v));
        text('.still', v.cutDone ? '' : t('leftFor', v.alive.length, v.n));
      }
      if (v.phase === 'run') run(BIG, $('.watch'), v, v.paused);
      else rest(BIG);
    },
    sound(v, was, { sound, burst, entered }) {
      if (entered && v.phase === 'run') sound.open();
      if (entered && v.phase === 'locked') sound.lock();
      if (v.phase !== 'times' || was.phase !== 'times') return; // entered, or the page was opened in the middle
      if (v.q !== was.q) sound.tap(); // a new line
      if (v.tense && !was.tense) sound.lock();
      if (v.alive.length < was.alive.length) sound.off();
      if (v.cutDone && !was.cutDone) {
        sound.good();
        burst(960, 900, 120, 1500, 2.4);
      }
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
    ground: (v) => (v.phase === 'times' ? 'sky' : null),
    scene(v, m, { shape, first, heads, swarm }) {
      if (shape === 'full')
        return `<button class="halt" data-halt><span>${t('stop_all_stopAt')}</span><b>${secs(v.target)}</b><i class="watch2">${HIDDEN}</i><strong></strong></button>`;
      if (v.lean) return '';
      if (v.phase === 'times')
        return `<div><h2 class="closing2"></h2><p class="lead still2"></p></div>${v.final.length > 16 ? `<div style="--i:${Math.min(34, Math.sqrt(66000 / v.final.length) - 3).toFixed(1)}">${swarm(first(v.final))}</div>` : heads(first(v.final), 'nervous')}`;
      return `<p class="lead goal2">${t('stop_all_stopAt')} <b>${secs(v.target)}</b></p>`; // not in the lights: two times on one phone are easily mixed up
    },
    live(v, m, { $, put, stage, svg }) {
      const halt = $('.halt');
      if (v.phase === 'run') run(stage, halt && $('.watch2'), m.v, v.paused, t('stop_phone_pressToStop'));
      else rest(stage);
      if (halt) {
        const seen = v.phase !== 'run' || read(clock(stage)) < rules.seen;
        put('.halt strong', seen ? t('stop_phone_tapToStop') : t('stop_phone_keepCounting'));
      }
      stage.classList.toggle('tense', !!v.tense);
      if (v.phase !== 'times' || v.lean) return;
      put('.closing2', now(v));
      put('.still2', v.cutDone ? '' : t('leftFor', v.in, v.n));
      for (const x of stage.querySelectorAll('[data-id]')) {
        const off = v.out.includes(+x.dataset.id);
        if (off === x.classList.contains('off')) continue;
        x.classList.toggle('off', off);
        x.firstChild.outerHTML = svg(+x.dataset.id, off ? 'out' : 'nervous');
      }
    },
    you(v, m, { lost, gaveUp }) {
      if (m.auto && v.phase !== 'times') return ['nervous', '', t('boardPlays')];
      if (['locked', 'times'].includes(v.phase) && !m.stopped) return ['out', '', ...gaveUp];
      if (v.phase !== 'times')
        return m.stopped
          ? [
              'nervous',
              '',
              t(v.phase === 'locked' ? 'stop_all_timeIsUp' : 'stop_phone_youStopped'),
              t('stop_all_howClose'),
            ]
          : ['idle', '', ''];
      const at = t('stop_phone_youStoppedAt', secs(m.time));
      if (!m.alive) return ['out', 'dark', t('stop_phone_yourLightWentOut'), `${missed(m.by)}<br>${lost}`];
      if (m.v.cutDone) return ['happy', 'gold', t('youWin'), `${at}<br>${missed(m.by)}`];
      return ['nervous', '', t('stop_phone_youAreStillIn'), `${at}<br><b class="miss">${missed(m.by)}</b>`];
    },
    cheer: (v) => v.cutDone,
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
      if (v.nobody) return ['stop_all_nobodyPressed'];
      if (v.phase !== 'times') return;
      if (v.cutDone) return [v.alive.length ? 'stop_say_over' : 'stop_all_nobodyPressed'];
      if (v.tense) return ['lastLight', v.alive.length - v.n];
      if (v.limit) return ['stop_say_line', v.limit / 1000];
      if (v.few) return ['stop_say_few'];
    },
    then: { ready: 'run', run: 'locked' },
    acted: (v) => (v.phase === 'run' ? v.done.length : null),
    status(id, v, g) {
      if (v.phase === 'run') return g.pressed[id] ? ['done', t('status_done')] : ['todo', t('status_todo')];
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
      const inn = v.alive.includes(me);
      if (!v.cutDone) return [inn ? t('stop_phone_youAreStillIn') : t('coach_lost'), by];
      return [t(inn ? 'stop_coach_won' : 'coach_lost'), by, go];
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
    mark: missed,
  });
})(globalThis);
