/* Sell at the top, as people see it. What each part is for: docs/new-game.md */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a);
  const now = (v) => v.chart[v.chart.length - 1];

  /* ---- the big screen: the picture has a fixed scale, so its size never hints at what is coming ---- */
  const BOX = [1240, 520, 0, 34];
  const spot = (v, i, n) => {
    const [w, h, lo, hi] = BOX;
    return [(i / v.beats) * (w - 90) + 70, h - ((Math.max(lo, Math.min(hi, n)) - lo) / (hi - lo)) * h];
  };
  const chart = (v) => {
    const [w, h] = BOX,
      rule = (n) => {
        const y = spot(v, 0, n)[1];
        return `<path d="M70 ${y} H${w}" stroke="currentColor" stroke-opacity=".3" stroke-width="2"/><text x="58" y="${y + 10}" text-anchor="end">${n}</text>`;
      };
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" style="width:${w}px;height:${h}px">${[10, 20, 30].map(rule).join('')}<path class="hill"/><path class="ln"/><g class="dots"></g><circle class="tip" r="13"/></svg>`;
  };
  function draw(v, $) {
    const p = v.chart.map((n, i) =>
        spot(v, i, n)
          .map((x) => x.toFixed(1))
          .join(' '),
      ),
      end = p[p.length - 1].split(' ');
    $('.ln').setAttribute('d', 'M' + p.join(' L'));
    $('.hill').setAttribute('d', `M${p.join(' L')} L${end[0]} ${BOX[1]} L70 ${BOX[1]}Z`);
    $('.tip').setAttribute('cx', end[0]);
    $('.tip').setAttribute('cy', end[1]);
    const dots = $('.dots');
    if (dots.childElementCount !== v.sales.length)
      dots.innerHTML = v.sales
        .map((x) => {
          const [a, b] = spot(v, root.Games.rules.sell.spotOf(v, x.at), x.n);
          return `<circle cx="${a}" cy="${b}" r="9"/>`;
        })
        .join('');
  }
  const screen = {
    ground: () => 'sky',
    place: (v, { beside }) =>
      beside(
        v,
        (id) => v.phase === 'closed' || v.sales.some((x) => x.id === id),
        v.phase === 'bell' ? 'idle' : 'nervous',
      ),
    build: (v, { head, board }) =>
      head(
        v,
        v.phase === 'bell'
          ? t('sell_screen_opensSoon')
          : v.phase === 'closed'
            ? t('sell_all_closedAtTop', T.baht(Math.max(...v.chart)))
            : ' ',
      ) +
      `<div class="plot low">${chart(v)}</div>` +
      board(t('sell_screen_bestSales')),
    live(v, { $, text }) {
      if (v.phase === 'trade') {
        text('header h1', t('sell_screen_price', T.baht(now(v))));
        $('header h1').style.fontSize = '112px';
      }
      draw(v, $);
    },
    sound(v, was, { sound, entered }) {
      if (v.phase === 'trade' && v.sales.length > (was.phase === 'trade' ? was.sales.length : 0)) sound.tap();
      if (entered && v.phase === 'trade') sound.open();
      if (entered && v.phase === 'closed') sound.good();
    },
  };

  /* ---- a phone: the price is a hill, and you stand on it ---- */
  const W = 390,
    TOP = 34; // a fixed scale here too
  const high = (v, shape) => (shape === 'watch' && v.phase !== 'bell' ? (v.n > 5 ? 130 : 170) : 250);
  const point = (v, h) => (i, n) => [(i / v.beats) * (W - 36) + 26, h - 8 - (Math.min(TOP, n) / TOP) * (h - 16)];

  const phone = {
    demo: ({ few }) =>
      '<svg class="demo" viewBox="0 0 300 150"><path d="M-30 150 V118 C40 128 62 60 104 74 S150 40 186 46 S236 136 330 122 V150Z" fill="#1f7a5a"/><path d="M-30 118 C40 128 62 60 104 74 S150 40 186 46 S236 136 330 122" fill="none" stroke="#1b1a1e" stroke-width="6"/><g transform="translate(142 -22) scale(.36)">' +
      few([1]) +
      '</g></svg>',
    shape: (v, m) => (v.phase === 'trade' && m.pool && !m.sale && !m.auto ? 'act' : null),
    scene(v, m, { shape, svg }) {
      if (v.lean) return shape === 'act' ? '<h1 class="price"></h1>' : '';
      const h = high(v, shape),
        xy = point(v, h),
        rule = (n) => {
          const y = xy(0, n)[1];
          return `<path d="M0 ${y} H${W}" class="rule"/><text x="8" y="${y - 5}">${n}</text>`;
        };
      return `<h1 class="price"></h1>${shape === 'act' ? '<p class="lead now2"></p>' : '<ol class="top"></ol>'}<svg class="plot2" viewBox="0 0 ${W} ${h}" preserveAspectRatio="xMidYMax">${[10, 20, 30].map(rule).join('')}<path class="hill"/><path class="ln"/><g></g><circle class="tip" r="7"/>${m.pool ? `<g class="climb">${svg(m.id, 'nervous').replace('<svg', '<svg width="68" height="61"')}</g>` : ''}</svg>`;
    },
    live(v, m, { $, put, shape }) {
      const p = v.phase,
        price = v.chart ? now(v) : m.v.price;
      put('.px', m.v.price != null ? t('sell_phone_buttonPrice', T.baht(m.v.price)) : '');
      if ($('.price') && price != null) {
        put('.price', p === 'closed' ? t('sell_all_closedAtTop', T.baht(Math.max(...v.chart))) : T.baht(price));
        $('.price').classList.toggle('long', p === 'closed');
      }
      if (!$('.ln')) return;
      const h = high(v, shape),
        xy = point(v, h),
        c = v.chart,
        end = xy(c.length - 1, price),
        sale = m.sale && m.sale.i != null ? xy(m.sale.i, m.sale.p) : null;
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
      $('.hill').setAttribute('d', `${way} L${end[0].toFixed(1)} ${h} L0 ${h}Z`);
      const me = $('.climb'),
        at = sale || end;
      if (me)
        me.setAttribute(
          'transform',
          `translate(${(Math.min(W - 40, Math.max(36, at[0])) - 34).toFixed(1)} ${(at[1] - 60).toFixed(1)})`,
        );
      $('.tip').setAttribute('cx', end[0]);
      $('.tip').setAttribute('cy', end[1]);
      const dot = ([a, b], r, cls) => `<circle${cls || ''} cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${r}"/>`,
        dots = (v.dots || []).map(([i, n]) => dot(xy(i, n), 4)).join('') + (sale ? dot(sale, 10, ' class="mine"') : '');
      const g = $('.plot2 g');
      if (g.dataset.now !== dots) {
        g.dataset.now = dots;
        g.innerHTML = dots;
      }
      const best = v.board && v.board[0];
      put(
        '.now2',
        best
          ? t('sell_phone_bestSoFar', v.names[best.id], T.baht(best.n), v.sold)
          : p === 'trade'
            ? t('sell_all_nobodySold')
            : '',
      );
    },
    you(v, m, { more }) {
      if (v.phase === 'bell') return ['idle', '', t('sell_phone_youHaveOneShare'), t('sell_phone_onlyOnce')];
      if (!m.sale)
        return m.auto
          ? ['nervous', '', t('boardPlays')]
          : [
              'nervous',
              '',
              '',
              '',
              `<button data-a="sell" class="k sell"><b>${t('sell_all_sellNow')}</b><span class="px"></span></button>`,
            ];
      const at = t('sell_all_youSoldAt', T.baht(m.sale.p));
      if (v.phase === 'closed')
        return m.top
          ? ['happy', 'gold', t('youWin'), at]
          : ['out', '', at, t('outThisRound') + (more ? '. ' + more : '')];
      return [
        m.top ? 'happy' : 'out',
        m.top ? 'gold' : '',
        at,
        m.rank
          ? t('sell_phone_yourRank', m.rank, v.sold)
          : m.top
            ? t('sell_phone_youAreAmongBest')
            : t('sell_all_othersSoldHigher'),
      ];
    },
    does: { sell: (b, m) => ({ type: 'sell', beat: m.v.beat }) },
  };

  /* ---- the host's desk ---- */
  const host = {
    then: { bell: 'trade', trade: 'closed' },
    acted: (v) => (v.phase === 'trade' ? v.sales.length : null),
    status(id, v, g) {
      if (v.phase !== 'bell') return g.sold[id] ? ['done', T.baht(g.sold[id].p)] : ['todo', t('status_todo')];
    },
    playFor: (id, v, g, { button }) =>
      v.phase === 'trade' && g.pool.includes(id) && !g.sold[id] ? button('sell', t('sell_all_sellNow')) : '',
    does: { sell: () => ({ type: 'sell' }) },
  };

  /* ---- the trial ---- */
  const coach = {
    goal: ['sell_coach_goal', 'sell_coach_goalMore'],
    say(v, g, me, go) {
      const mine = g.sold && g.sold[me],
        top = v.board.some((x) => x.id === me);
      if (v.phase === 'bell') return [t('sell_coach_getReady'), t('sell_coach_goalMore', v.n)];
      if (v.phase === 'closed')
        return [
          t(top ? 'sell_coach_won' : 'coach_lost'),
          t('sell_coach_result', T.baht(mine.p), T.baht(v.board[v.board.length - 1].n)),
          go,
        ];
      return !mine
        ? [t('sell_coach_sellOnce'), t('sell_coach_sellOnceMore')]
        : top
          ? [t('sell_coach_amongBest', v.n), t('sell_coach_amongBestMore')]
          : [t('sell_all_othersSoldHigher'), t('sell_all_youSoldAt', T.baht(mine.p))];
    },
  };
  const bot = {
    plan: (s, v, ids, rand) =>
      s.phase === 'trade'
        ? ids(v.alive).map((id) => [id, { at: s.t + 6000 + rand() * 36000, want: 13 + rand() * 16 }])
        : [],
    early: (s, v, p) => s.t - s.g.openAt > 2500 && now(v) >= p.want,
    move: () => ({ type: 'sell' }),
  };

  root.Games.view('sell', {
    screen,
    phone,
    host,
    coach,
    bot,
    value: (n) => T.baht(n),
    empty: (v, small) => (small && v.phase === 'bell' ? '' : t('sell_all_nobodySold')),
  });
})(globalThis);
