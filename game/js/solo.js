/* A guest's phone. The whole display is the game, and each moment has its own shape under the thumb:
   "full" the display itself is the button, "act" one large button below the picture, "hero" the moment is about this guest, "watch" it is about everyone.
   With no big screen it also carries the show, from Engine.show. With one (shown is null, `lean` below) it is only the hand.
   The colour of the whole phone tells how that guest stands, so phones held up in the air can take the place of a big screen. */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a),
    { esc, fit, ground } = root.Screen,
    { calm } = root.Fx;
  const DRUM = 1700,
    OVER = ['winners', 'offer', 'settled'];
  const BURST = `<svg class="burst" viewBox="-100 -100 200 200" aria-hidden="true"><path d="M${Array.from(
    { length: 32 },
    (_, i) => {
      const a = (i * Math.PI) / 16,
        k = i % 2 ? 66 : 92 + ((i * 7) % 5) * 2;
      return `${(Math.sin(a) * k).toFixed(1)} ${(-Math.cos(a) * k).toFixed(1)}`;
    },
  ).join(' L')}Z"/></svg>`; // the paper star behind a winner
  const W = 390,
    TOP = 34; // the price chart. A fixed scale, so its size hints at nothing

  function make(el, act, own) {
    // own: false for a phone that is only watched
    let H = 250,
      key = '',
      low = '',
      m = null,
      v = null,
      was = null,
      since = 0,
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
      '<header><b></b><strong></strong></header><div class="star"></div><section class="stage"></section><section class="dock" aria-live="polite"></section><div class="hush"></div><div class="bits" aria-hidden="true"></div>';
    const stage = $('.stage'),
      dock = $('.dock');

    /* ---- pieces ---- */
    const name = (id) => esc(v.names[id] || '');
    const heads = (ids, mood) => {
      const n = ids.length,
        cols = n === 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 30 ? 6 : n <= 56 ? 8 : 10;
      return `<ul class="heads ${n > 16 ? 'tiny' : ''}" style="--n:${cols};--rows:${Math.ceil(n / cols)}">${ids.map((id) => `<li data-id="${id}" class="${id === m.id ? 'mine' : ''}">${root.Cast.svg(id, mood || 'idle')}<b>${name(id)}</b></li>`).join('')}</ul>`;
    };
    const first = (ids) => (ids.includes(m.id) ? [m.id, ...ids.filter((x) => x !== m.id)] : ids);
    const board = (f) =>
      (v.board || [])
        .map(
          (x, i) =>
            `<li class="${x.id === m.id ? 'mine' : ''}"><i>${i + 1}</i>${root.Cast.svg(x.id, 'happy')}<b>${name(x.id)}</b><strong>${f(x.n)}</strong></li>`,
        )
        .join('');
    const gift = (x) => esc(T.two(x));
    const got = (x, small) =>
      `<div class="prize"><b style="--fs:${Math.max(24, fit(T.two(x), 44, 600, 600))}">${gift(x)}</b>${small ? `<span>${small}</span>` : ''}</div>`;
    /* an answer on its half of the display: "Floor 7" is one huge number, and longer words fill about two lines */
    const word = (x) => {
      const n = /^(.*\D)\s(\d{1,2})$/.exec(x);
      return n
        ? `<b class="num"><small>${esc(n[1])} </small>${n[2]}</b>`
        : `<b style="--fs:${Math.max(32, fit(x, 60, 560, 600))}">${esc(x)}</b>`;
    };
    const xy = (i, n) => [(i / v.beats) * (W - 36) + 26, H - 8 - (Math.min(TOP, n) / TOP) * (H - 16)];
    const count = (side) =>
      v.pool.filter((id) => v.picks[id] === side && (v.stay == null || v.alive.includes(id) || side !== v.stay));

    /* how to play, without reading */
    const few = (list) => list.map((id) => root.Cast.svg(id, 'idle')).join('');
    const DEMO = {
      minority: () =>
        `<div class="demo sides2"><span>${few([5, 14, 23, 32, 41])}</span><span class="win">${few([2, 11, 20])}</span></div>`,
      sell: () =>
        '<svg class="demo" viewBox="0 0 300 150"><path d="M-30 150 V118 C40 128 62 60 104 74 S150 40 186 46 S236 136 330 122 V150Z" fill="#1f7a5a"/><path d="M-30 118 C40 128 62 60 104 74 S150 40 186 46 S236 136 330 122" fill="none" stroke="#1b1a1e" stroke-width="6"/><g transform="translate(142 -22) scale(.36)">' +
        few([1]) +
        '</g></svg>',
      guess: () =>
        `<div class="demo ruler"><span style="left:14%">${few([7])}</span><span class="win" style="left:58%">${few([3])}</span><span style="left:88%">${few([9])}</span><i></i></div>`,
    };

    /* ---- the stage: one idea at a time ---- */
    const swarm = (ids) =>
      `<div class="swarm">${ids.map((id) => `<i class="${id === m.id ? 'mine' : ''}">${root.Cast.svg(id, 'idle')}</i>`).join('')}</div>`;
    const row = (id, right, small, cls) =>
      `<li class="${id === m.id ? 'mine' : ''} ${cls || ''}">${root.Cast.svg(id, cls === 'risk' ? 'nervous' : 'happy')}<b>${name(id)}</b><span>${right}</span>${small ? `<small>${esc(small)}</small>` : ''}</li>`;
    const told = (h) => h.replace('class="split"', 'class="split told"');
    const halves = (inside, mid) =>
      `<div class="split">${[0, 1].map(inside).join(`<div class="mid2">${mid}</div>`)}</div>`;
    function scene() {
      const p = v.phase,
        hero = shape === 'hero';
      H = v.game === 'sell' && shape === 'watch' && p !== 'bell' ? (v.n > 5 ? 130 : 170) : 250;
      if (v.game === 'minority' && shape === 'full') {
        if (p === 'reveal')
          return told(
            halves((s) => {
              const who = count(s);
              return `<div class="half s${s}" data-s="${s}" data-n="${who.length}"><b>${esc(T.side(v, s))}</b><strong class="n">0</strong><div class="pile">${first(
                who,
              )
                .slice(0, 30)
                .map((id) => `<i class="${id === m.id ? 'mine' : ''}">${root.Cast.svg(id, 'idle')}</i>`)
                .join('')}</div></div>`;
            }, '<h2 class="said2"></h2>'),
          );
        return halves(
          (s) =>
            `<button class="half s${s}" data-a="pick" data-c="${s}">${word(T.side(v, s))}<i class="here">${root.Cast.svg(m.id, 'happy', true)}</i></button>`,
          `<h2 class="said2">${t('askMinority')}</h2><p class="tally2"></p>`,
        );
      }
      if (p === 'guess')
        return shape === 'full'
          ? `<form class="ask2" autocomplete="off"><h2>${esc(T.two(v.ask))}</h2><p class="tally2"></p><label><input name="n" inputmode="none" autocomplete="off" maxlength="9" aria-label="${t('yourGuess')}" placeholder="?" value="${m.guess ? m.guess.n : ''}"><span>${esc(T.two(v.unit))}</span></label><div class="keys9">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" data-k="del" aria-label="${t('rub')}"><svg viewBox="0 0 32 24" width="32"><path d="M11 2h17a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H11L2 12Z M15 8l8 8 M23 8l-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg></button><button type="button" data-k="0">0</button><button class="go2" data-a="guess">${t('sendIt')}</button></div></form>`
          : `<div class="mid"><h2 class="ask3">${esc(T.two(v.ask))}</h2><p class="lead tally2"></p></div>`;
      if (v.game === 'sell' && ['bell', 'trade', 'closed'].includes(p))
        return v.lean
          ? shape === 'act'
            ? '<h1 class="price"></h1>'
            : ''
          : `<h1 class="price"></h1>${shape === 'act' ? '<p class="lead now2"></p>' : '<ol class="top"></ol>'}<svg class="plot2" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax">${[
              10, 20, 30,
            ]
              .map((n) => {
                const y = xy(0, n)[1];
                return `<path d="M0 ${y} H${W}" class="rule"/><text x="8" y="${y - 5}">${n}</text>`;
              })
              .join(
                '',
              )}<path class="hill"/><path class="ln"/><g></g><circle class="tip" r="7"/>${m.pool ? `<g class="climb">${root.Cast.svg(m.id, 'nervous').replace('<svg', '<svg width="68" height="61"')}</g>` : ''}</svg>`;
      if (v.lean) return '';
      if (p === 'lobby') return `<p class="lead"><strong class="n">${v.here}</strong> ${t('here')}</p>`;
      if (p === 'intro')
        return `<div class="poster"><p>${t('round', v.r + 1, v.rounds)}</p><h1 style="--fs:${fit(t(v.game), 64, 345, 600)}">${t(v.game)}</h1><p class="lead">${t(v.game + 'How')}</p></div>${DEMO[v.game] ? DEMO[v.game]() : ''}<ul class="gifts2" aria-label="${t('prizesTonight')}">${v.prizes.map((x) => `<li>${gift(x)}</li>`).join('')}</ul>`;
      if (OVER.includes(p)) {
        const open = v.winners.filter((w) => w.prize),
          turn = v.slow && p === 'winners',
          now = turn ? open[open.length - 1] : null,
          rest = v.winners.filter((w) => !w.prize);
        const list = v.winners
          .filter((w) => w.prize && w !== now && !(hero && w.id === m.id))
          .map((w) => {
            const swap = v.swaps.find((x) => x.to === w.id);
            return row(
              w.id,
              gift(w.prize),
              p === 'offer'
                ? w.risk
                  ? t('risking')
                  : w.risk === false
                    ? t('keeping')
                    : t('thinking')
                : swap
                  ? t('tookOver', v.names[swap.from])
                  : w.extra
                    ? t('lucky')
                    : '',
              w.risk ? 'risk' : '',
            );
          })
          .join('');
        return (
          (hero ? '' : `<h2>${p === 'offer' ? t('keepOrRisk') : t('winners')}</h2>`) +
          (turn && !(hero && now && now.id === m.id)
            ? `<div class="spot" data-at="${open.length}">${now ? `${root.Cast.svg(now.id, 'happy', true)}<b>${name(now.id)}</b><strong>${gift(now.prize)}</strong>` : '<strong class="ask1">?</strong>'}</div>`
            : '') +
          (turn && rest.length
            ? `<p class="lead">${t('stillShut', rest.length)}</p>${swarm(rest.map((w) => w.id))}`
            : '') +
          (list ? `<ul class="luck">${list}</ul>` : '')
        );
      }
      if (p === 'end')
        return `<h2>${t('allWinners')}</h2><ul class="luck">${v.taken
          .filter((w) => !(hero && w.id === m.id))
          .map((w) => row(w.id, gift(w.prize)))
          .join('')}</ul>`;
      if (p === 'cut') return (hero ? '' : `<h2>${t('lightsOut')}</h2>`) + heads(first(v.final), 'nervous');
      if (p === 'locked')
        return `<div class="mid"><h2 class="ask3">${esc(T.two(v.ask))}</h2><p class="lead">${t('locked')}</p></div>`;
      return `<p class="lead">${esc(T.two(v.ask))}</p><p class="ans"><strong class="sum"></strong> ${esc(T.two(v.unit))}</p><h3>${t('closest')}</h3><ol class="top"></ol>`;
    }
    /* which of the four shapes this moment has for this guest */
    function form() {
      const p = v.phase,
        g = v.game;
      if (g === 'minority' && (p === 'pick' || (!v.lean && ['locked', 'reveal'].includes(p))))
        return !v.lean || m.alive ? 'full' : 'hero';
      if (p === 'guess' && m.pool) return 'full';
      if (p === 'trade' && m.pool && !m.sale && !m.auto) return 'act';
      if (
        v.lean ||
        p === 'lobby' ||
        (OVER.includes(p) && m.w) ||
        (p === 'end' && m.won) ||
        (p === 'cut' && v.final.includes(m.id))
      )
        return 'hero';
      return 'watch';
    }

    /* what changes without building the stage again */
    function live(age) {
      const p = v.phase,
        drum = p === 'reveal' && age < DRUM,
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
        const tiles = [...stage.querySelectorAll('.half')],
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
            x.firstChild.outerHTML = root.Cast.svg(+x.dataset.id, off ? 'out' : 'nervous');
          }
        }
      const price = v.chart ? v.chart[v.chart.length - 1] : m.v.price;
      if ($('.price') && price != null) {
        put('.price', p === 'closed' ? t('marketEnd', T.baht(Math.max(...v.chart))) : T.baht(price));
        $('.price').classList.toggle('long', p === 'closed');
      }
      if ($('.ln')) {
        const c = v.chart,
          end = xy(c.length - 1, price);
        const way =
          `M0 ${xy(0, c[0])[1].toFixed(1)} L` +
          c
            .map((n, i) =>
              xy(i, n)
                .map((x) => x.toFixed(1))
                .join(' '),
            )
            .join(' L');
        $('.ln').setAttribute('d', way);
        $('.hill').setAttribute('d', `${way} L${end[0].toFixed(1)} ${H} L0 ${H}Z`);
        const me = $('.climb'),
          at = m.sale && m.sale.i != null ? xy(m.sale.i, m.sale.p) : end;
        if (me)
          me.setAttribute(
            'transform',
            `translate(${(Math.min(W - 40, Math.max(36, at[0])) - 34).toFixed(1)} ${(at[1] - 60).toFixed(1)})`,
          );
        $('.tip').setAttribute('cx', end[0]);
        $('.tip').setAttribute('cy', end[1]);
        const dots =
          (v.dots || [])
            .map(([i, n]) => {
              const [a, b] = xy(i, n);
              return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="4"/>`;
            })
            .join('') +
          (m.sale && m.sale.i != null
            ? (([a, b]) => `<circle class="mine" cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="10"/>`)(
                xy(m.sale.i, m.sale.p),
              )
            : '');
        if ($('.plot2 g').dataset.now !== dots) {
          $('.plot2 g').dataset.now = dots;
          $('.plot2 g').innerHTML = dots;
        }
        const best = v.board && v.board[0];
        put('.now2', best ? t('bestNow', v.names[best.id], T.baht(best.n), v.sold) : p === 'trade' ? t('noSales') : '');
      }
      if (v.count != null) put('.sum', T.num(v.count));
      if (p === 'guess') {
        put(
          '.tally2',
          shape === 'full' && m.guess ? t('sentMe', T.num(m.guess.n)) : v.lean ? '' : t('sent', v.acted, v.in),
        );
        const f = $('.ask2');
        if (f && own === false && m.guess && f.n.value !== String(m.guess.n)) f.n.value = m.guess.n;
        if (f) f.classList.toggle('sent', !!m.guess && f.n.value.replace(/[,\s]/g, '') === String(m.guess.n));
      }
      const top = $('.top');
      if (top) {
        const rows =
          board(v.game === 'sell' ? T.baht : T.num) ||
          `<li class="none">${v.game === 'sell' && p === 'trade' ? t('noSales') : ''}</li>`;
        if (top.dataset.now !== rows) {
          top.dataset.now = rows;
          top.innerHTML = rows;
        }
      }
    }

    /* ---- you: [mood, colour, headline, small print, a button] ---- */
    function you(age) {
      const p = v.phase,
        more = v.last ? '' : t('backNext'),
        look = t('lookUp'),
        left = v.lean ? '' : t('leftFor', v.in, v.n);
      if (!m.p.here && !m.won) return ['idle', '', t('notHere')];
      if (OVER.includes(p) && m.w) {
        const prize = m.w.prize && gift(m.w.prize);
        if (p === 'offer')
          return m.w.risk == null
            ? [
                'happy',
                'gold',
                t('gotIt'),
                '',
                got(m.w.prize, t('riskNote')) +
                  `<div class="keys two"><button data-a="keep" class="k ink">${t('keep')}</button><button data-a="risk" class="k line">${t('risk')}</button></div>`,
              ]
            : [
                m.w.risk ? 'nervous' : 'happy',
                m.w.risk ? 'coral' : 'gold',
                m.w.risk ? t('risking') : t('keeping'),
                t('change'),
                `<div class="keys two"><button data-a="keep" class="k ink">${t('keep')}</button><button data-a="risk" class="k line">${t('risk')}</button></div>`,
              ];
        return prize
          ? [
              'happy',
              'gold',
              t('gotIt'),
              '',
              got(m.w.prize, p === 'settled' ? t('collect') : v.lean ? '' : t('holdUp')),
            ]
          : ['happy', 'gold', t('youWin'), v.lean ? t('boxOpens') : t('boxSoon')];
      }
      if (m.won && (p === 'end' || p === 'settled')) return ['happy', 'gold', t('gotIt'), '', got(m.won, t('collect'))];
      if (m.won) return ['happy', '', `${t('youWon')} ${gift(m.won)}`, p === 'lobby' ? t('collect') : t('cheer')];
      if (p === 'lobby') return ['happy', '', t('ready2'), v.lean ? look : t('ready2How')];
      if (p === 'end') return ['idle', '', t('outEnd')];
      if (m.risked) return ['nervous', '', t('riskedMe'), t('backNext')];
      if (OVER.includes(p)) return ['out', '', t('outNow'), more];
      if (!m.pool) return ['idle', '', t('joinNext')];
      if (p === 'intro')
        return v.lean ? ['idle', '', t(v.game), t(v.game + 'How')] : ['idle', '', t('getSet'), t('hostStarts')];
      if (p === 'bell') return ['idle', '', t('oneShare'), t('sellOnce')];
      if (v.game === 'sell') {
        if (!m.sale)
          return m.auto
            ? ['nervous', '', t('boardPlays')]
            : [
                'nervous',
                '',
                '',
                '',
                `<button data-a="sell" class="k sell"><b>${t('sellNow')}</b><span class="px"></span></button>`,
              ];
        const at = t('soldAt', T.baht(m.sale.p));
        return p === 'closed'
          ? m.top
            ? ['happy', 'gold', t('youWin'), at]
            : ['out', '', at, t('outNow') + (more ? '. ' + more : '')]
          : [
              m.top ? 'happy' : 'out',
              m.top ? 'gold' : '',
              at,
              m.rank ? t('rankNow', m.rank, v.sold) : m.top ? t('soldTop') : t('soldLow'),
            ];
      }
      if (v.game === 'guess') {
        if (p === 'guess') return m.guess ? ['happy', '', ''] : ['idle', '', ''];
        const g = m.guess ? t('youGuessed', T.num(m.guess.n)) : '';
        return p === 'locked'
          ? ['nervous', '', g, v.lean ? look : t('watchCount')]
          : m.top
            ? ['happy', 'gold', g, p === 'answer' ? t('youWin') : t('closeNow')]
            : [p === 'answer' ? 'out' : 'nervous', '', g, p === 'answer' ? t('outNow') : t('closeNot')];
      }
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
      if (p === 'reveal' && age < DRUM && m.pick != null)
        return ['nervous', '', `${t(m.auto ? 'boardPicked' : 'youPicked')} ${esc(T.side(v, m.pick))}`];
      if (!m.alive) return ['out', p === 'reveal' && m.pick != null ? 'dark' : '', t('outNow'), more];
      if (p === 'reveal') return ['happy', 'gold', t('stillThere'), left || look];
      if (p === 'locked')
        return ['nervous', '', `${t(m.auto ? 'boardPicked' : 'youPicked')} ${esc(T.side(v, m.pick))}`, left || look];
      return m.pick == null
        ? ['idle', '', t('tapSide'), left]
        : ['happy', '', `${t('youPicked')} ${esc(T.side(v, m.pick))}`, t('change')];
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
        if (m.w || v.cutDone) bits();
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
        todo = (v.phase === 'pick' && m.alive && m.pick == null) || (v.phase === 'guess' && m.pool && !m.guess);
      if (todo && s <= 3 && s > 0 && s !== tickAt) {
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
      m = { ...mine, alive: mine.v.alive.length > 0 };
      v = shown || { ...mine.v, lean: true, names: {}, final: [], out: [], swaps: [] };
      shape = form();
      if (el.dataset.l !== shape) el.dataset.l = shape;
      el.classList.toggle('lean', !!v.lean);
      const step = [v.r, v.phase, v.q, m.id].join('/');
      if (el.dataset.step !== step) {
        late = !el.dataset.step || !was;
        el.dataset.step = step;
        since = performance.now();
      }
      const age = late || calm.matches || v.lean ? 1e9 : performance.now() - since; // a page that opens in the middle gets the result at once
      const now = [
        T.lang,
        step,
        shape,
        !!v.lean,
        v.phase === 'lobby' && !v.lean && v.pool.join(),
        v.winners && !v.lean && JSON.stringify([v.winners, v.swaps]),
      ].join('|');
      if (now !== key) {
        key = now;
        stage.dataset.p = v.phase;
        stage.dataset.g = v.game || '';
        stage.innerHTML = scene();
        stage.scrollTop = 0;
        stage.hidden = !stage.firstChild;
      }
      live(age);
      const [mood, tone, big, small, button] = you(age),
        html = `<div class="me2 ${mood}">${root.Cast.svg(m.id, mood)}</div><div class="say">${big ? `<h2>${big}</h2>` : ''}${small ? `<p>${small}</p>` : ''}</div>${button || ''}`;
      if (html !== low) {
        const at =
          document.activeElement && dock.contains(document.activeElement) ? document.activeElement.dataset.a : '';
        low = html;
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
      dock.hidden = !big && !button;
      put('.px', m.v.price != null ? t('atPrice', T.baht(m.v.price)) : '');
      if (el.dataset.tone !== tone) el.dataset.tone = tone;
      {
        const g =
          v.lean && mood === 'out'
            ? 'ink'
            : OVER.includes(v.phase)
              ? 'ink'
              : v.game === 'minority' && ['pick', 'locked', 'reveal'].includes(v.phase)
                ? 'sky'
                : ground(v);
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
      put(
        'header strong',
        v.phase !== 'lobby' && v.phase !== 'end' && m.v.left != null ? Math.ceil(m.v.left / 1000) : '',
      );
      el.classList.toggle('hot', m.v.left != null && m.v.left < 5500);
      put('.hush', v.paused ? t('paused') : '');
      $('.hush').hidden = !v.paused;
      feel(tone);
      was = { tone, won: !!(m.w && m.w.prize) || !!m.won };
    }

    const does = {
      sell: () => ({ type: 'sell', beat: m.v.beat }),
      pick: (b) => ({ type: 'pick', choice: +b.dataset.c }),
      keep: () => ({ type: 'answer', risk: false }),
      risk: () => ({ type: 'answer', risk: true }),
    };
    if (own !== false) {
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button'),
          f = b && does[b.dataset.a];
        if (f) act({ ...f(b), id: m.id });
      });
      const keyed = (b) => {
        const n = $('.ask2').n;
        n.value = b.dataset.k === 'del' ? n.value.slice(0, -1) : (n.value + b.dataset.k).slice(0, 9);
        live(1e9);
      };
      el.addEventListener('pointerdown', (e) => {
        const k = e.target.closest('[data-k]');
        if (k) {
          e.preventDefault();
          keyed(k);
          return;
        }
      });
      el.addEventListener('keydown', (e) => {
        {
          const k = e.target.closest('[data-k]');
          if (k && (e.key === ' ' || e.key === 'Enter')) {
            e.preventDefault();
            keyed(k);
            return;
          }
        }
      });
      el.addEventListener('submit', (e) => {
        e.preventDefault();
        if (
          act({ type: 'guess', id: m.id, n: e.target.n.value.replace(/[,\s]/g, '') }) !== false &&
          document.activeElement === e.target.n
        )
          e.target.n.blur();
      });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    } else el.inert = true;
    return {
      render,
      relang() {
        key = low = '';
      },
    };
  }
  root.Solo = { make };
})(globalThis);
