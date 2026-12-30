/* Odd ones in, as people see it. What each part is for: docs/new-game.md */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a);
  const DRUM = 1700; // how long a phone counts before it tells which side stays

  /* ---- the big screen ---- */
  const screen = {
    ground: (v) => (v.phase === 'intro' ? 'red' : 'ink'),
    place(v, { grid, crowd }) {
      const all = {};
      if (v.phase === 'reveal') {
        for (const side of [0, 1]) {
          const who = v.pool.filter(
            (id) => v.picks[id] === side && (v.stay == null || v.alive.includes(id) || side !== v.stay),
          );
          const how =
            v.stay == null
              ? { cls: 'inky' }
              : side === v.stay
                ? { mood: 'happy', cls: 'inky' }
                : { mood: 'out', cls: 'gone' };
          Object.assign(all, grid(who, { x: side ? 990 : 70, y: 480, w: 860, h: 560 }, 1.1, how));
        }
      } else if (v.phase === 'cut') {
        for (const [id, p] of Object.entries(grid(v.final, { x: 90, y: 300, w: 1740, h: 740 }, 1.75)))
          all[id] = v.out.includes(+id)
            ? { ...p, mood: 'out', cls: 'dark' }
            : { ...p, mood: v.cutDone ? 'happy' : 'nervous' };
      } else
        for (const [id, p] of Object.entries(crowd(v.alive)))
          all[id] = { ...p, mood: v.phase === 'locked' ? 'nervous' : v.done.includes(+id) ? 'happy' : 'idle' };
      return all;
    },
    build(v, { head, esc, fit }) {
      if (v.phase === 'cut') return head(v, t('lightsOut')) + '<div class="hall"></div>';
      if (v.phase === 'reveal') {
        const n = [0, 1].map(
          (s) =>
            v.pool.filter((id) => v.picks[id] === s && (v.stay == null || v.alive.includes(id) || s !== v.stay)).length,
        );
        return (
          head(v, v.stay == null ? t('allSame') : v.tie ? t('tie') : T.side(v, v.stay) + ' ' + t('stays')) +
          `<div class="sides shown">${[0, 1].map((s) => `<div class="side s${s} ${v.stay == null ? '' : s === v.stay ? 'win' : 'lose'}"><b style="font-size:${fit(T.side(v, s), 84, 600)}px">${esc(T.side(v, s))}</b><strong>${n[s]}</strong></div>`).join('')}</div>`
        );
      }
      return (
        head(v, v.phase === 'pick' ? t('askMinority') : t('locked')) +
        `<div class="sides">${[0, 1].map((s) => `<div class="side s${s}"><b style="font-size:${fit(T.side(v, s), 210, 740)}px">${esc(T.side(v, s))}</b></div>`).join('')}</div><p class="tally"></p>`
      );
    },
    live(v, { text }) {
      if (v.phase === 'pick') text('.tally', t('answered', v.done.length, v.alive.length));
    },
    sound(v, was, { sound, burst, entered }) {
      if ((v.out || []).length > (was.out || []).length) sound.off();
      if (v.phase === 'cut' && v.cutDone && !was.cutDone) {
        sound.good();
        burst(960, 900, 120, 1500, 2.4);
      }
      if (entered && v.phase === 'locked') sound.lock();
      if (entered && v.phase === 'reveal') sound.good();
    },
  };

  /* ---- a phone ---- */
  /* an answer on its half of the display: "Floor 7" is one huge number, and longer words fill about two lines */
  const word = (x, { esc, fit }) => {
    const n = /^(.*\D)\s(\d{1,2})$/.exec(x);
    return n
      ? `<b class="num"><small>${esc(n[1])} </small>${n[2]}</b>`
      : `<b style="--fs:${Math.max(32, fit(x, 60, 560, 600))}">${esc(x)}</b>`;
  };
  const count = (v, side) =>
    v.pool.filter((id) => v.picks[id] === side && (v.stay == null || v.alive.includes(id) || side !== v.stay));
  const halves = (cls, inside, mid) =>
    `<div class="${cls}">${[0, 1].map(inside).join(`<div class="mid2">${mid}</div>`)}</div>`;

  const phone = {
    ground: (v) => (['pick', 'locked', 'reveal'].includes(v.phase) ? 'sky' : null),
    demo: ({ few }) =>
      `<div class="demo sides2"><span>${few([5, 14, 23, 32, 41])}</span><span class="win">${few([2, 11, 20])}</span></div>`,
    shape(v, m) {
      if (v.phase === 'pick' || (!v.lean && ['locked', 'reveal'].includes(v.phase)))
        return !v.lean || m.alive ? 'full' : 'hero';
      if (v.phase === 'cut' && v.final.includes(m.id)) return 'hero';
    },
    scene(v, m, kit) {
      const { esc, svg, first, heads, shape } = kit;
      if (shape === 'full' && v.phase === 'reveal')
        return halves(
          'split told',
          (s) => {
            const who = count(v, s);
            return `<div class="half s${s}" data-s="${s}" data-n="${who.length}"><b>${esc(T.side(v, s))}</b><strong class="n">0</strong><div class="pile">${first(
              who,
            )
              .slice(0, 30)
              .map((id) => `<i class="${id === m.id ? 'mine' : ''}">${svg(id, 'idle')}</i>`)
              .join('')}</div></div>`;
          },
          '<h2 class="said2"></h2>',
        );
      if (shape === 'full')
        return halves(
          'split',
          (s) =>
            `<button class="half s${s}" data-a="pick" data-c="${s}">${word(T.side(v, s), kit)}<i class="here">${svg(m.id, 'happy', true)}</i></button>`,
          `<h2 class="said2">${t('askMinority')}</h2><p class="tally2"></p>`,
        );
      if (v.lean) return '';
      return (shape === 'hero' ? '' : `<h2>${t('lightsOut')}</h2>`) + heads(first(v.final), 'nervous');
    },
    live(v, m, { $, put, stage, age, svg }) {
      const p = v.phase,
        split = $('.split');
      if (split && p !== 'reveal') {
        stage.querySelectorAll('.half').forEach((b) => {
          b.setAttribute('aria-pressed', m.pick === +b.dataset.c);
          b.disabled = p === 'locked' || !m.alive;
        });
        split.dataset.on = m.pick != null && m.alive ? m.pick : '';
        put('.said2', p === 'locked' ? t('locked') : t('askMinority'));
        put(
          '.tally2',
          p === 'locked'
            ? t('watchCount')
            : v.lean
              ? m.pick != null
                ? t('change')
                : ''
              : t('answered', v.acted, v.in),
        );
      }
      if (split && p === 'reveal') {
        // both sides count at one speed, and the smaller one stops first. Then the winning side takes the display
        const drum = age < DRUM,
          tiles = [...stage.querySelectorAll('.half')],
          most = Math.max(1, ...tiles.map((x) => +x.dataset.n));
        for (const x of tiles) {
          const n = drum ? Math.min(+x.dataset.n, Math.floor((age / (DRUM - 300)) * most)) : +x.dataset.n,
            side = +x.dataset.s,
            out = !drum && v.stay != null;
          const e = x.querySelector('.n');
          if (e.textContent !== String(n)) e.textContent = n;
          x.style.flexGrow = out ? (v.stay === side ? 3 : 1) : 1 + n / most;
          x.classList.toggle('win', out && v.stay === side);
          x.classList.toggle('lose', out && v.stay !== side);
        }
        put(
          '.said2',
          drum
            ? t('counting2')
            : v.stay == null
              ? t('allSame')
              : v.tie
                ? t('tie')
                : `${T.side(v, v.stay)} ${t('stays')}`,
        );
      }
      if (p === 'cut')
        for (const x of stage.querySelectorAll('.heads li')) {
          const off = v.out.includes(+x.dataset.id);
          if (off !== x.classList.contains('off')) {
            x.classList.toggle('off', off);
            x.firstChild.outerHTML = svg(+x.dataset.id, off ? 'out' : 'nervous');
          }
        }
    },
    you(v, m, { esc, age, more, left, look }) {
      const p = v.phase,
        picked = () => `${t(m.auto ? 'boardPicked' : 'youPicked')} ${esc(T.side(v, m.pick))}`;
      if (p === 'cut')
        return !v.lean && v.out.includes(m.id)
          ? ['out', 'dark', t('lightGone'), more]
          : m.alive
            ? [
                'happy',
                'gold',
                v.cutDone ? t('youWin') : t('lightOn'),
                v.cutDone ? (v.lean ? t('boxOpens') : t('boxSoon')) : v.lean ? look : t('holdUp'),
              ]
            : ['out', '', t('outNow'), more];
      if (p === 'reveal' && age < DRUM && m.pick != null) return ['nervous', '', picked()];
      if (!m.alive) return ['out', p === 'reveal' && m.pick != null ? 'dark' : '', t('outNow'), more];
      if (p === 'reveal') return ['happy', 'gold', t('stillThere'), left || look];
      if (p === 'locked') return ['nervous', '', picked(), left || look];
      return m.pick == null
        ? ['idle', '', t('tapSide'), left]
        : ['happy', '', `${t('youPicked')} ${esc(T.side(v, m.pick))}`, t('change')];
    },
    todo: (v, m) => v.phase === 'pick' && m.alive && m.pick == null,
    cheer: (v) => v.cutDone,
    does: { pick: (b) => ({ type: 'pick', choice: +b.dataset.c }) },
  };

  /* ---- the host's desk ---- */
  const host = {
    button: (todo, v) => (todo === 'pick' && v.phase === 'reveal' ? 'do_again' : null),
    say(v) {
      if (v.phase === 'pick') return ['q_minority_pick', T.side(v, 0), T.side(v, 1)];
      if (v.phase === 'locked') return ['q_minority_locked'];
      if (v.phase === 'reveal')
        return v.stay == null ? ['q_same'] : ['q_reveal', T.side(v, v.stay), v.alive.length, v.n];
    },
    then: { pick: 'locked' },
    acted: (v, g) => (v.phase === 'pick' ? v.alive.filter((id) => g.picks[id] != null).length : null),
    status(id, v, g) {
      if (!v.alive.includes(id)) return ['out', t('st_out')];
      if (v.phase === 'pick') return g.picks[id] == null ? ['todo', t('st_todo')] : ['done', t('st_done')];
    },
    playFor: (id, v, g, { button, esc }) =>
      v.phase === 'pick' && v.alive.includes(id)
        ? [0, 1]
            .map((d) => button('pick', esc(T.side(v, d)), `data-c="${d}" aria-pressed="${g.picks[id] === d}"`))
            .join('')
        : '',
    does: { pick: (b) => ({ type: 'pick', choice: +b.dataset.c }) },
  };

  /* ---- the trial: what to tell someone who practises, and what the made-up guests do ---- */
  const coach = {
    goal: ['c_mGoal', 'c_mMore'],
    go: { reveal: 'do_reveal', cut: 'c_dLights', pick: 'do_again' },
    waits: (v, g, id) => v.phase === 'pick' && v.alive.includes(id) && g.picks[id] == null,
    say(v, g, me, go) {
      const inn = v.alive.includes(me),
        left = t('c_left', v.alive.length, v.n);
      if (v.phase === 'pick') return inn ? null : [t('c_out'), left, t('c_lock')];
      if (v.phase === 'reveal') return [t(inn ? 'c_in' : 'c_out'), left, go];
      if (v.phase === 'cut')
        return v.cutDone
          ? [t(inn ? 'c_cutIn' : 'c_cutOut'), t('c_cutDone', v.n), t('c_show')]
          : [t('c_cut'), t('c_cutMore', v.n)];
    },
  };
  const bot = {
    plan(s, v, ids, rand) {
      if (s.phase !== 'pick') return [];
      const lean = 0.35 + rand() * 0.3;
      return ids(v.alive).map((id) => [id, { at: s.t + 900 + rand() * 13000, lean }]);
    },
    move: (s, p, rand) => ({ type: 'pick', choice: rand() < p.lean ? 0 : 1 }),
  };

  root.Games.view('minority', { screen, phone, host, coach, bot });
})(globalThis);
