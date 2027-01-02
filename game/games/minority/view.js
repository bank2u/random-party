/* Odd ones in, as people see it. What each part is for: docs/new-game.md */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a);
  const DRUM = 1700; // how long a phone counts before it tells which side stays
  const said = (v) =>
    v.stay == null
      ? t(v.none ? 'minority_all_nobodyPicked' : 'minority_all_everyoneAgreed')
      : v.tie
        ? t('minority_all_tie')
        : `${T.side(v, v.stay)} ${t(v.spare == null ? 'minority_all_sideStaysIn' : 'minority_all_sideWins')}`;
  /* fewer people than prizes: the rest is drawn from the side that lost, so nobody there is out yet */
  const spare = (v) =>
    v.spare > 0 && v.stay != null ? t('minority_all_spareFor', v.spare, T.side(v, 1 - v.stay)) : '';

  /* how many lights are on, and at the end that one more must go */
  const now = (v) => {
    const n = v.in || v.alive.length;
    return v.cutDone ? '' : t(...(v.tense ? ['lastLight', n - v.n] : ['leftFor', n, v.n]));
  };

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
                : v.spare
                  ? { mood: 'nervous', cls: 'inky' }
                  : { mood: 'out', cls: 'gone' };
          Object.assign(all, grid(who, { x: side ? 990 : 70, y: 480, w: 860, h: 560 }, 1.1, how));
        }
      } else if (v.phase === 'cut') {
        for (const [id, p] of Object.entries(grid(v.final, { x: 90, y: 300, w: 1740, h: 740 }, 1.75)))
          all[id] = v.out.includes(+id)
            ? { ...p, mood: 'out', cls: 'dark' }
            : { ...p, mood: v.cutDone ? 'happy' : 'nervous', cls: v.tense ? 'flick' : '' };
      } else
        for (const [id, p] of Object.entries(crowd(v.alive)))
          all[id] = { ...p, mood: v.done.includes(+id) ? 'happy' : 'idle' };
      return all;
    },
    build(v, { head, esc, fit }) {
      if (v.phase === 'cut')
        return head(v, t('minority_all_lightsOut')) + '<div class="hall"></div><p class="still"></p>';
      if (v.phase === 'reveal') {
        const n = [0, 1].map(
          (s) =>
            v.pool.filter((id) => v.picks[id] === s && (v.stay == null || v.alive.includes(id) || s !== v.stay)).length,
        );
        return (
          head(v, said(v)) +
          `<div class="sides shown ${v.stay == null || v.spare ? '' : 'lose' + (1 - v.stay)}">${[0, 1].map((s) => `<div class="side s${s} ${v.stay == null ? '' : s === v.stay ? 'win' : v.spare ? '' : 'lose'}"><b style="font-size:${fit(T.side(v, s), 84, 600)}px">${esc(T.side(v, s))}</b><strong>${n[s]}</strong>${v.spare && v.stay != null && s !== v.stay ? `<p>${t('minority_screen_spareHere', v.spare)}</p>` : ''}</div>`).join('')}</div>` +
          (v.quit.length ? `<p class="tally">${t('minority_screen_gaveUp', v.quit.length)}</p>` : '')
        );
      }
      return (
        head(v, t('minority_all_whichIsSmaller')) +
        `<div class="sides">${[0, 1].map((s) => `<div class="side s${s}"><b style="font-size:${fit(T.side(v, s), 210, 740)}px">${esc(T.side(v, s))}</b></div>`).join('')}</div><p class="tally"></p>`
      );
    },
    live(v, { text }) {
      if (v.phase === 'cut') text('.still', now(v));
      if (v.phase === 'pick') text('.tally', t('minority_all_pickedCount', v.done.length, v.alive.length));
    },
    sound(v, was, { sound, burst, entered }) {
      if ((v.out || []).length > (was.out || []).length) sound.off();
      if (v.tense && !was.tense) sound.lock();
      if (v.phase === 'cut' && v.cutDone && !was.cutDone) {
        sound.good();
        burst(960, 900, 120, 1500, 2.4);
      }
      if (entered && v.phase === 'reveal') sound.good();
    },
  };

  /* ---- a phone ---- */
  /* an answer on its half of the display: "Floor 7" is one huge number, and longer words fill about two lines */
  const SHORT = /^(.*\D)\s(\d{1,2})$/;
  const word = (x, { esc, fit }) => {
    const n = SHORT.exec(x);
    return n
      ? `<b class="num"><small>${esc(n[1])} </small>${n[2]}</b>`
      : `<b style="--fs:${Math.max(32, fit(x, 60, 560, 600))}">${esc(x)}</b>`;
  };
  const count = (v, side) =>
    v.pool.filter((id) => v.picks[id] === side && (v.stay == null || v.alive.includes(id) || side !== v.stay));
  const halves = (cls, inside, mid) =>
    `<div class="${cls}">${[0, 1].map(inside).join(`<div class="mid2">${mid}</div>`)}</div>`;

  const phone = {
    lasts: { reveal: DRUM },
    ground: (v) => (['pick', 'reveal', 'cut'].includes(v.phase) ? 'sky' : null),
    demo: ({ few }) =>
      `<div class="demo sides2"><span>${few([5, 14, 23, 32, 41])}</span><span class="win">${few([2, 11, 20])}</span></div>`,
    shape(v, m) {
      if (v.phase === 'pick' || (!v.lean && v.phase === 'reveal')) return !v.lean || m.alive ? 'full' : 'hero';
      if (v.phase === 'cut' && v.lean && v.final.includes(m.id)) return 'hero';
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
              .slice(0, 24) // three full rows
              .map((id) => `<i class="${id === m.id ? 'mine' : ''}">${svg(id, 'idle')}</i>`)
              .join('')}</div></div>`;
          },
          '<h2 class="said2"></h2><p class="tally2"></p>',
        );
      if (shape === 'full')
        return halves(
          'split',
          (s) =>
            `<button class="half s${s} ${SHORT.test(T.side(v, s)) ? 'short' : ''}" data-a="pick" data-c="${s}">${word(T.side(v, s), kit)}<i class="here">${svg(m.id, 'happy', true)}</i></button>`,
          `<h2 class="said2">${t('minority_all_whichIsSmaller')}</h2><p class="tally2"></p>`,
        );
      if (v.lean) return '';
      return `<div><h2 class="dim"></h2><p class="lead lit"></p></div>${heads(first(v.final), 'nervous')}`;
    },
    live(v, m, { $, put, stage, age, svg, slide }) {
      const p = v.phase,
        split = $('.split');
      if (split && p !== 'reveal') {
        stage.querySelectorAll('.half').forEach((b) => {
          b.setAttribute('aria-pressed', m.pick === +b.dataset.c);
          b.disabled = !m.alive;
        });
        split.dataset.on = m.pick != null && m.alive ? m.pick : '';
        put(
          '.tally2',
          v.lean ? (m.pick != null ? t('canStillChange') : '') : t('minority_all_pickedCount', v.acted, v.in),
        );
      }
      if (split && p === 'reveal') {
        // both sides count at one speed, and the smaller one stops first. Then the winning side takes the display
        const drum = age < DRUM,
          tiles = [...stage.querySelectorAll('.half')],
          most = Math.max(1, ...tiles.map((x) => +x.dataset.n));
        for (const x of tiles) {
          const n = drum ? Math.min(+x.dataset.n, Math.floor((age / (DRUM - 300)) * most)) : +x.dataset.n,
            e = x.querySelector('.n');
          if (e.textContent !== String(n)) e.textContent = n;
        }
        const tell = () => {
          split.dataset.told = 1;
          put('.said2', said(v));
          put('.tally2', spare(v));
          if (v.stay != null)
            for (const x of tiles) x.classList.add(+x.dataset.s === v.stay ? 'win' : v.spare ? 'hope' : 'lose');
        };
        if (drum) {
          put('.said2', t('minority_phone_countingSides'));
          split.dataset.drum = 1;
        } else if (!split.dataset.told) {
          if (split.dataset.drum) slide(tiles, tell);
          else tell(); // opened in the middle
        }
      }
      stage.classList.toggle('tense', !!v.tense);
      if (p === 'cut') {
        put('.dim', t(v.cutDone ? 'winners' : 'minority_all_lightsOut'));
        put('.lit', now(v));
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
    you(v, m, { esc, age, more, lost, gaveUp, left, look }) {
      const p = v.phase,
        picked = () =>
          `${t(m.auto ? 'minority_phone_boardPicked' : 'minority_phone_youPicked')} ${esc(T.side(v, m.pick))}`;
      if (p === 'cut')
        return !v.lean && v.out.includes(m.id)
          ? ['out', v.cutDone ? '' : 'dark', t('minority_phone_yourLightWentOut'), lost]
          : m.alive
            ? [
                'happy',
                'gold',
                v.cutDone ? t('youWin') : t('minority_phone_yourLightIsOn'),
                v.cutDone ? (v.lean ? t('prizeOpensOnScreen') : t('prizeOpensSoon')) : v.lean ? look : t('holdUp'),
              ]
            : ['out', '', t('outThisRound'), more];
      if (m.quit) return ['out', '', ...gaveUp];
      if (p === 'reveal' && v.none) return ['idle', '', t('minority_all_nobodyPicked')];
      if (p === 'reveal' && age < DRUM && m.pick != null) return ['nervous', '', picked()];
      if (p === 'reveal' && m.alive && v.spare != null)
        return ['happy', 'gold', t('youWin'), v.lean ? t('prizeOpensOnScreen') : t('prizeOpensSoon')];
      if (p === 'reveal' && m.pick != null && !m.alive && v.spare)
        return ['nervous', '', t('minority_all_stillAChance'), t('minority_phone_spareForYou', v.spare)];
      if (!m.alive) return ['out', p === 'reveal' && m.pick != null ? 'dark' : '', t('outThisRound'), more];
      if (p === 'reveal') return ['happy', 'gold', t('minority_phone_youStayIn'), left || look];
      return m.pick == null
        ? ['idle', '', t('minority_phone_tapASide'), left]
        : ['happy', '', `${t('minority_phone_youPicked')} ${esc(T.side(v, m.pick))}`, t('canStillChange')];
    },
    todo: (v, m) => v.phase === 'pick' && m.alive && m.pick == null,
    cheer: (v) => v.cutDone,
    does: { pick: (b) => ({ type: 'pick', choice: +b.dataset.c }) },
    hope: (a) => ({ pick: a.choice }),
  };

  /* ---- the host's desk ---- */
  const host = {
    button: (todo, v) => (todo === 'pick' && v.phase === 'reveal' ? 'minority_do_pickAgain' : null),
    say(v) {
      if (v.tense) return ['lastLight', v.alive.length - v.n];
      if (v.phase === 'pick') return ['minority_say_pick', T.side(v, 0), T.side(v, 1)];
      if (v.phase === 'reveal')
        return v.stay == null
          ? [v.none ? 'minority_all_nobodyPicked' : 'minority_all_everyoneAgreed']
          : v.spare == null
            ? ['minority_say_reveal', T.side(v, v.stay), v.alive.length, v.n]
            : v.spare
              ? ['minority_say_spare', T.side(v, v.stay), v.spare, T.side(v, 1 - v.stay)]
              : ['minority_say_allWin', T.side(v, v.stay)];
    },
    then: {}, // what is said after the pick depends on it
    acted: (v, g) => (v.phase === 'pick' ? v.alive.filter((id) => g.picks[id] != null).length : null),
    status(id, v, g) {
      if (v.spare && !v.alive.includes(id) && v.picks[id] != null) return ['wait', t('minority_all_stillAChance')];
      if (!v.alive.includes(id)) return ['out', t('status_out')];
      if (v.phase === 'pick') return g.picks[id] == null ? ['todo', t('status_todo')] : ['done', t('status_done')];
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
    goal: ['minority_coach_goal', 'minority_coach_goalMore'],
    go: { cut: 'minority_coach_startLightsOut', pick: 'minority_do_pickAgain' },
    say(v, g, me, go) {
      const inn = v.alive.includes(me),
        left = t('minority_coach_peopleLeft', v.alive.length, v.n);
      if (v.phase === 'pick')
        return !inn
          ? [t('minority_coach_youAreOut'), left]
          : g.picks[me] == null
            ? [t('coach_pickNow'), t('minority_coach_noPickIsOut')]
            : [t('coach_picked'), t('minority_coach_timeDecides')];
      if (v.phase === 'reveal' && v.spare != null && (inn || (v.spare && v.picks[me] != null)))
        return [t(inn ? 'youWin' : 'minority_all_stillAChance'), spare(v) || said(v), go];
      if (v.phase === 'reveal') return [t(inn ? 'minority_coach_youAreIn' : 'minority_coach_youAreOut'), left, go];
      if (v.phase === 'cut')
        return v.cutDone
          ? [
              t(inn ? 'minority_coach_yourLightIsOn' : 'minority_coach_yourLightWentOut'),
              t('minority_coach_lastOnesWin', v.n),
            ]
          : [t('minority_coach_lightsGoOut'), t('minority_coach_lightsGoOutMore', v.n)];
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
