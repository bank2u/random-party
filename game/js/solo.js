/* A guest's phone. The whole display is the game, and each moment has its own shape under the thumb:
   "full" the display itself is the button, "act" one large button below the picture, "hero" the moment is about this guest, "watch" it is about everyone.
   With no big screen it also carries the show, from Engine.show. With one (shown is null, `lean` below) it is only the hand.
   What happens inside a round is drawn by games/<name>/view.js, with the helpers in `kit`.
   The colour of the whole phone tells how that guest stands, so phones held up in the air can take the place of a big screen. */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a),
    { esc, fit, ground, hop } = root.Screen,
    SHARED = ['lobby', 'intro', 'winners', 'settled', 'end'],
    { calm } = root.Fx;
  const OVER = ['winners', 'settled'];
  /* what is on the phone right now, told to the styles as data-has. `:has()` would say the same, but older phones do not know it,
     and the others would look for it again at every change */
  const PARTS = ['prize', 'keys', 'heads', 'soon', 'gifts6', 'split', 'told', 'candles', 'halt'];
  const BURST = `<svg class="burst" viewBox="-100 -100 200 200" aria-hidden="true"><path d="M${Array.from(
    { length: 32 },
    (_, i) => {
      const a = (i * Math.PI) / 16,
        k = i % 2 ? 66 : 92 + ((i * 7) % 5) * 2;
      return `${(Math.sin(a) * k).toFixed(1)} ${(-Math.cos(a) * k).toFixed(1)}`;
    },
  ).join(' L')}Z"/></svg>`; // the paper star behind a winner
  function make(el, act, own) {
    // own: false for a phone that is only watched
    let key = '',
      low = '',
      m = null,
      sure = null, // the same without what we only hope
      v = null,
      was = null,
      wish = null, // what a press will change, until the server has answered
      since = 0,
      drawn = 0, // how old the scene was when it was last drawn
      built = '', // the scene that stands on the stage
      late = true,
      tickAt = 0,
      shape = '';
    const $ = (q) => el.querySelector(q),
      put = (q, x) => {
        const e = $(q);
        if (e && e.textContent !== String(x)) e.textContent = x;
      };
    el.classList.add('solo');
    el.innerHTML =
      '<header><b></b><i></i><strong></strong></header><div class="star"></div><section class="stage"></section><section class="dock" aria-live="polite"></section><div class="hush"></div><div class="bits" aria-hidden="true"></div>';
    const stage = $('.stage'),
      dock = $('.dock');
    if (root.ResizeObserver && !(root.CSS && CSS.supports('width:1cqw')))
      new ResizeObserver(() => {
        el.style.setProperty('--cw', el.clientWidth / 100 + 'px');
        el.style.setProperty('--ch', el.clientHeight / 100 + 'px');
      }).observe(el);
    const hide = (e, on) => {
      if (e.hidden !== on) e.hidden = on; // saying it again makes the browser look at the whole page again
    };

    /* ---- pieces ---- */
    const view = () => root.Games.views[v.game];
    const playing = () => (SHARED.includes(v.phase) ? null : view().phone);
    const name = (id) => esc(v.names[id] || '');
    const heads = (ids, mood, wide) => {
      const n = ids.length,
        cols =
          wide && n > 6 && n < 9
            ? 4
            : n === 1
              ? 1
              : n <= 4
                ? 2
                : n <= 9
                  ? 3
                  : n <= 16
                    ? 4
                    : n <= 30
                      ? 6
                      : n <= 56
                        ? 8
                        : 10;
      return `<ul class="heads ${n > 16 ? 'tiny' : ''}" style="--n:${cols};--rows:${Math.ceil(n / cols)}">${ids.map((id) => `<li data-id="${id}" class="${id === m.id ? 'mine' : ''}">${root.Cast.svg(id, mood || 'idle')}<b>${name(id)}</b></li>`).join('')}</ul>`;
    };
    const first = (ids) => (ids.includes(m.id) ? [m.id, ...ids.filter((x) => x !== m.id)] : ids);
    /* the best, one row each. A row without an id keeps its name for later */
    const board = ({ value, diff }) =>
      (v.board || [])
        .map((x, i) => {
          const known = x.id != null;
          return `<li class="${known ? 'told' : ''} ${x.id === m.id ? 'mine' : ''}"><i>${i + 1}</i>${known ? root.Cast.svg(x.id, 'happy') : '<u></u>'}<b>${known ? name(x.id) : '?'}</b><strong>${value(x.n, x, v)}</strong>${diff ? `<small>${known ? esc(diff(x, v)) : '?'}</small>` : ''}</li>`;
        })
        .join('');
    const gift = (x) => esc(T.two(x));
    const got = (x, small) =>
      `<div class="prize"><b style="--fs:${Math.max(24, fit(T.two(x), 44, 600, 600))}">${gift(x)}</b>${small ? `<span>${small}</span>` : ''}</div>`;
    /* how to play, without reading */
    const few = (list) => list.map((id) => root.Cast.svg(id, 'idle')).join('');
    /* ---- the stage: one idea at a time ---- */
    const swarm = (ids) =>
      `<div class="swarm">${ids.map((id) => `<i data-id="${id}" class="${id === m.id ? 'mine' : ''}">${root.Cast.svg(id, 'idle')}</i>`).join('')}</div>`;
    /* how a prize was won, in the words of the game */
    const how = (w) => (w.extra ? t('luckyExtra') : w.mark != null && view().mark ? view().mark(w.mark) : '');
    const row = (id, right, small) =>
      `<li class="${id === m.id ? 'mine' : ''} ${small ? 'two' : ''}">${root.Cast.svg(id, 'happy')}<b>${name(id)}</b><span>${right}</span>${small ? `<small>${esc(small)}</small>` : ''}</li>`;
    const kit = {
      esc,
      fit, // (text, largest size, width, weight): the font size that fits
      svg: root.Cast.svg, // (guest, mood, from head to foot)
      few, // small characters for the picture of how to play
      first, // this guest before the others
      heads, // everyone still in, as heads with names
      swarm, // the same for a crowd: small heads without names
      $,
      put, // (selector, words): writes only when the words changed
      stage,
      /* (parts, change): they take their new sizes at once and then slide there. A size that grows step by step makes the
         browser lay out and paint every step again, and a slow phone cannot keep up; a slide costs it nothing */
      slide(parts, change) {
        const was = parts.map((x) => x.getBoundingClientRect().top);
        change();
        if (calm.matches || !stage.animate) return;
        parts.forEach((x, i) => {
          const d = was[i] - x.getBoundingClientRect().top;
          if (Math.abs(d) > 1)
            x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], {
              duration: 380,
              easing: 'cubic-bezier(.2,.8,.2,1)',
            });
        });
      },
      own: own !== false,
      act: (a) => act({ ...a, id: m.id }),
      again: () => live(1e9),
    };
    /* the presenter speaks to everyone, and this guest's own part below stays theirs */
    const presents = (pose, line, more) =>
      `<div class="presents2">${root.Presenter.svg(pose)}<div><h2>${esc(line)}</h2>${more ? `<p>${esc(more)}</p>` : ''}</div></div>`;
    /* prizes that open one by one, the same moments as on the big screen: `oneByOne` in js/screen.js */
    function turn(hero) {
      const ids = (list) => first(list.map((w) => w.id)),
        n = v.winners.length;
      if (v.at === 'who') {
        const [line, more] = root.Screen.theyWin(v);
        return `<div class="title2"><h1>${line}</h1><p class="lead">${more}</p></div>${heads(ids(v.winners), 'happy', true)}`;
      }
      if (v.at === 'host') return presents('wait', t('prizesNext'), n > 1 ? t('whoGetsWhich') : '');
      if (hero || !v.turn) return ''; // the whole phone is about this guest
      const prize = T.two(v.turn.prize),
        size = (text, most, h) => root.Screen.room(text, most, 320, h);
      if (v.at === 'ask')
        return `<div class="plate2"><p>${root.Screen.nth(v)}</p><b style="--fs:${size(prize, 40, 110)}">${esc(prize)}</b></div>${heads(ids(v.winners.filter((w) => !w.prize)), 'nervous', true)}`;
      const w = v.winners.find((x) => x.id === v.turn.id),
        who = v.names[w.id] || '';
      return `<div class="poster2"><p>${t('congrats')}</p><h1 style="--fs:${size(who, 72, 100)}">${esc(who)}</h1><div>${root.Cast.svg(w.id, 'happy', true)}</div><section><b style="--fs:${size(prize, 36, 90)}">${esc(prize)}</b>${how(w) ? `<small>${esc(how(w))}</small>` : ''}</section></div>`;
    }
    function scene() {
      const p = v.phase,
        hero = shape === 'hero';
      if (soon()) return root.Screen.countdown(soon());
      if (playing()) return playing().scene(v, m, { ...kit, shape });
      if (v.lean) return '';
      if (p === 'lobby') return `<p class="lead"><strong class="n">${v.here}</strong> ${t('guestsHere')}</p>`;
      if (p === 'intro')
        return `<div class="poster"><p>${t('round', v.r + 1, v.rounds)}</p><h1 style="--fs:${fit(t(v.game + '_name'), 64, 345, 600)}">${t(v.game + '_name')}</h1><p class="lead">${t(v.game + '_how')}</p></div>${view().phone.demo(kit)}<ul class="gifts2" aria-label="${t('prizesTonight')}">${v.prizes.map((x) => `<li>${gift(x)}</li>`).join('')}</ul>`;
      if (v.at) return turn(hero);
      if (OVER.includes(p)) {
        const open = v.winners.filter((w) => w.prize),
          each = v.slow && p === 'winners',
          now = each ? open[open.length - 1] : null,
          rest = v.winners.filter((w) => !w.prize);
        const list = v.winners
          .filter((w) => w.prize && w !== now && !(hero && w.id === m.id))
          .map((w) => {
            return row(w.id, gift(w.prize), how(w));
          })
          .join('');
        return (
          (hero ? '' : `<h2>${t('winners')}</h2>`) +
          (each && !(hero && now && now.id === m.id)
            ? `<div class="spot" data-at="${open.length}">${now ? `${root.Cast.svg(now.id, 'happy', true)}<b>${name(now.id)}</b><strong>${gift(now.prize)}</strong>${how(now) ? `<small>${esc(how(now))}</small>` : ''}` : '<strong class="ask1">?</strong>'}</div>`
            : '') +
          (each && rest.length
            ? `<p class="lead">${t('stillShut', rest.length)}</p>${swarm(rest.map((w) => w.id))}`
            : '') +
          (list ? `<ul class="luck">${list}</ul>` : '')
        );
      }
      return `${hero ? '' : presents('cheer', t('say_end'))}<h2>${t('allWinners')}</h2><ul class="luck">${v.taken
        .filter((w) => !(hero && w.id === m.id))
        .map((w) => row(w.id, gift(w.prize)))
        .join('')}</ul>`;
    }
    /* a game about to start counts down in big numbers, on every phone */
    const soon = () => !!playing() && !!view().countdown && view().countdown(v);
    /* which of the four shapes this moment has for this guest */
    function form() {
      const p = v.phase,
        own = soon() ? 'full' : playing() && playing().shape(v, m);
      if (own) return own;
      if (v.at && !(v.turn && v.turn.id === m.id)) return 'watch'; // only the winner of this prize has the whole phone
      return v.lean || p === 'lobby' || (OVER.includes(p) && m.w) || (p === 'end' && m.won) ? 'hero' : 'watch';
    }

    /* what changes without building the stage again */
    function live(age) {
      if (soon()) root.Screen.count($('.soon b'), m.v.left);
      if (playing()) playing().live(v, m, { ...kit, shape, age });
      const top = $('.top');
      if (top) {
        const rows = board(view()) || `<li class="none">${view().empty(v, true)}</li>`;
        if (top.dataset.now !== rows) {
          top.dataset.now = rows;
          top.style.setProperty('--rows', (v.board || []).length);
          stage.classList.toggle('many', (v.board || []).length > 7);
          top.innerHTML = rows;
        }
      }
    }

    /* ---- you: [mood, colour, headline, small print, a button] ---- */
    function you(age) {
      const p = v.phase,
        more = m.v.demo ? t('realNext') : v.last ? '' : t('backNext'),
        lost = `${t('outThisRound')} ${more}`.trim(),
        gaveUp = [t('gaveUp'), `${t(m.skip === 'lost' ? 'gaveUp_lost' : 'gaveUp_late')}<br>${more}`], // headline and small print
        look = t('lookUp'),
        left = v.lean ? '' : t('leftFor', v.in, v.n);
      if (!m.p.here && !m.won) return ['idle', '', t('notHere')];
      if (OVER.includes(p) && m.w) {
        const prize = m.w.prize && gift(m.w.prize);
        if (prize && shape === 'watch') return ['happy', 'gold', `${t('youWon')} ${prize}`, t('cheer')];
        return prize
          ? [
              'happy',
              'gold',
              t('gotIt'),
              '',
              got(m.w.prize, p === 'settled' ? t('collect') : v.lean ? '' : t('holdUp')),
            ]
          : ['happy', 'gold', t('youWin'), v.lean ? t('prizeOpensOnScreen') : t('prizeOpensSoon')];
      }
      if (m.won && shape === 'hero' && (p === 'end' || p === 'settled'))
        return ['happy', 'gold', t('gotIt'), '', got(m.won, t('collect'))];
      if (m.won)
        return [
          'happy',
          '',
          `${t('youWon')} ${gift(m.won)}`,
          p === 'lobby' || p === 'settled' ? t('collect') : t('cheer'),
        ];
      if (p === 'lobby') return ['happy', '', t('youAreIn'), v.lean ? look : t('keepSoundOn')];
      if (p === 'end') return ['idle', '', t('noPrizeTonight')];
      if (OVER.includes(p)) return ['out', '', t('outThisRound'), more];
      if (!m.pool) return ['idle', '', t('joinNext')];
      if (p === 'intro')
        return v.lean
          ? ['idle', '', t(v.game + '_name'), t(v.game + '_how')]
          : ['idle', '', t('getReady'), t('hostStarts')];
      const own = playing().you(v, m, { ...kit, age, more, lost, gaveUp, left, look });
      if (m.v.demo && own[2] === t('youWin')) own[2] = t('youWinDemo'); // nobody may think they have a prize
      return own;
    }

    /* Only this guest's own moments sound and shake: in the room, the ringing phones are the winners. */
    function feel(tone, drum) {
      if (own === false || !was) return;
      const sound = v.lean ? new Proxy({}, { get: () => () => {} }) : root.Fx.sound; // the hall has its own loudspeakers
      const shake = (x) => {
        try {
          if (navigator.vibrate && !calm.matches) navigator.vibrate(x);
        } catch (e) {
          /* not on this phone */
        }
      };
      if (tone === 'gold' && was.tone !== 'gold' && !(m.w && was.won)) {
        const big = m.w && m.w.prize;
        (big ? sound.grand : sound.good)();
        shake(big ? [120, 60, 120, 60, 300] : 80);
        if (m.w || (playing() && playing().cheer && playing().cheer(v))) bits();
      } else if (m.w && m.w.prize && !was.won) {
        sound.grand();
        shake([120, 60, 120, 60, 300]);
        bits();
      }
      if (tone === 'dark' && was.tone !== 'dark') {
        sound.off();
        shake(200);
      }
      const s = m.v.left == null ? 9 : Math.ceil(m.v.left / 1000),
        starts = soon(),
        todo = starts || (playing() && playing().todo && playing().todo(v, m));
      if (was.starts && !starts && playing()) sound.open();
      if (todo && s <= (starts ? 9 : 3) && s > 0 && s !== tickAt) {
        tickAt = s;
        sound.tick();
        shake(20);
      }
      if (!todo) tickAt = 0;
    }
    function bits() {
      if (calm.matches) return;
      $('.bits').innerHTML = Array.from(
        { length: 34 },
        (_, i) =>
          `<i style="left:${Math.random() * 100}%;--c:${['#d93a1e', '#fff', '#1f7a5a', '#8fc8f4', '#1b1a1e'][i % 5]};--d:${(Math.random() * 0.7).toFixed(2)}s;--t:${(1.8 + Math.random() * 1.6).toFixed(2)}s;--x:${Math.round(Math.random() * 120 - 60)}px"></i>`,
      ).join('');
      setTimeout(() => {
        $('.bits').innerHTML = '';
      }, 4500);
    }

    function render(mine, shown) {
      if (!mine) return;
      if (m && m.id !== mine.id) {
        was = null;
        key = '';
      }
      v = shown || { ...mine.v, lean: true, names: {}, final: [], out: [] };
      const step = [v.r, v.phase, v.q, mine.id].join('/');
      if (el.dataset.step !== step) wish = null;
      sure = { ...mine, alive: mine.v.alive.length > 0 };
      m = { ...sure, ...wish };
      shape = form();
      if (el.dataset.l !== shape) el.dataset.l = shape;
      el.classList.toggle('lean', !!v.lean);
      if (el.dataset.step !== step) {
        late = !el.dataset.step || !was;
        el.dataset.step = step;
        since = performance.now();
      }
      drawn = performance.now() - since;
      const age = late || calm.matches || v.lean ? 1e9 : drawn; // a page that opens in the middle gets the result at once
      const now = [
        T.lang,
        step,
        shape,
        !!v.lean,
        v.phase === 'lobby' && !v.lean && v.pool.join(),
        v.winners && !v.lean && JSON.stringify([v.winners, v.at]),
      ].join('|');
      let fresh = now !== key;
      if (fresh) {
        key = now;
        stage.dataset.p = v.phase;
        stage.dataset.g = v.game || '';
        // the same scene again, because the phone was turned round: what is typed but not sent stays
        const typed = built === step + shape ? Array.from(stage.querySelectorAll('input'), (x) => x.value) : [];
        built = step + shape;
        stage.innerHTML = scene();
        typed.forEach((x, i) => (stage.querySelectorAll('input')[i].value = x));
        stage.classList.remove('many');
        stage.scrollTop = 0;
        hide(stage, !stage.firstChild);
        if (v.at === 'ask') {
          const list = [...stage.querySelectorAll('.heads li')];
          hop(
            list[0],
            list.length,
            (i) => list.forEach((x, j) => x.classList.toggle('lit', i === j)),
            () => v.paused,
          );
        }
      }
      const [mood, tone, big, small, button] = you(age),
        html = `<div class="me2 ${mood}">${root.Cast.svg(m.id, mood)}</div><div class="say">${big ? `<h2>${big}</h2>` : ''}${small ? `<p>${small}</p>` : ''}</div>${button || ''}`;
      if (html !== low) {
        const at =
          document.activeElement && dock.contains(document.activeElement) ? document.activeElement.dataset.a : '';
        low = html;
        fresh = true;
        dock.innerHTML = html;
        dock.classList.toggle('busy', !!button);
        if (at) {
          const b = dock.querySelector(`[data-a="${at}"]`);
          if (b) b.focus();
        }
      }
      {
        const s = $('.star'),
          k = shape === 'hero' || (v.lean && shape === 'act') ? m.id + mood : '';
        if (s.dataset.k !== k) {
          s.dataset.k = k;
          s.className = 'star me2 ' + mood;
          s.innerHTML = k ? BURST + root.Cast.svg(m.id, mood, true) : '';
        }
      }
      hide(dock, !big && !button);
      if (fresh) {
        const has = PARTS.filter((k) => $(k === 'gifts6' ? '.gifts2 li:nth-child(6)' : '.' + k)).join(' ');
        if (el.dataset.has !== has) el.dataset.has = has;
      }
      live(age); // after the lower half, because a game may write into its own button there
      if (el.dataset.tone !== tone) el.dataset.tone = tone;
      {
        const own = playing() && playing().ground && playing().ground(v),
          // the winners stand on the colour of their game, also on the phone of a guest who is out: only the lower part is dark
          over = OVER.includes(v.phase),
          game = over && view().screen.ground(v),
          g =
            v.lean && (mood === 'out' || over)
              ? 'ink'
              : v.at
                ? ground(v)
                : over
                  ? game === 'ink'
                    ? 'sky'
                    : game
                  : own || ground(v);
        if (el.dataset.ground !== g) el.dataset.ground = g;
      }
      {
        const b = $('header b'),
          size = v.phase === 'lobby' ? Math.max(28, fit(m.p.name, 60, 340, 600)) : 18;
        put('header b', m.p.name);
        if (b.dataset.s !== String(size)) {
          b.dataset.s = size;
          b.style.setProperty('--fs', size);
        }
      }
      put('header i', m.v.demo ? t('practice') : '');
      put(
        'header strong',
        v.phase !== 'lobby' && v.phase !== 'end' && m.v.left != null ? Math.ceil(m.v.left / 1000) : '',
      );
      el.classList.toggle('hot', m.v.left != null && m.v.left < 5500);
      put('.hush', v.paused ? t('paused') : '');
      hide($('.hush'), !v.paused);
      feel(tone);
      was = { tone, starts: !!soon(), won: !!(m.w && m.w.prize) || !!m.won };
    }

    if (own !== false) {
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button'),
          k = b && b.dataset.a,
          f = k && playing() && playing().does && playing().does[k];
        if (f) act({ ...f(b, m), id: m.id });
      });
      for (const x of Object.values(root.Games.views)) if (x.phone.wire) x.phone.wire(el, kit);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    } else el.inert = true;
    return {
      render,
      /* what this press will change for this guest, shown until the server has answered. The game says it in `hope` */
      expect(a) {
        const f = m && playing() && playing().hope;
        wish = (f && f(a, m)) || null;
        return wish;
      },
      forget(x) {
        if (x === wish) wish = null;
      },
      /* true while a button waits for this guest and the server has no press yet */
      owes() {
        const g = v && !v.paused && !soon() && playing();
        return !!g && ['full', 'act'].includes(g.shape(v, sure)) && (!g.todo || !!g.todo(v, sure));
      },
      /* True while the scene changes by its age alone, such as a drum roll, until it was drawn once after that. A page in the
         background is woken once a second at most, and may miss the end. Otherwise only news and the seconds draw it again */
      moving() {
        const ms = v && playing() && (playing().lasts || {})[v.phase];
        return !!ms && drawn < ms + 300;
      },
      relang() {
        key = low = '';
      },
    };
  }
  root.Solo = { make };
})(globalThis);
