/* Sell at the top, as people see it. What each part is for: docs/new-game.md */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a);
  const now = (v) => v.chart[v.chart.length - 1];

  /* ---- the price as candles: each one is two seconds, from its first price to its last. A closed market shows 20.
     The scale is fixed, so the picture never hints at what is coming ---- */
  const BEATS = 8,
    TOP = 34;
  const scale = (h) => (n) => h - 8 - (Math.min(TOP, Math.max(0, n)) / TOP) * (h - 24);
  /* box: { w, h, x0, right, tag, size }: the width and height, where the first candle stands, room for the numbers, the price tag and its letters */
  function candles(v, box) {
    const { w, h, x0, right, tag, size } = box,
      y = scale(h),
      step = (w - x0 - right) / (v.beats / BEATS),
      c = v.chart,
      price = now(v),
      num = (n) => n.toFixed(1);
    let out = [10, 20, 30]
      .map(
        (n) =>
          `<path class="rule" d="M0 ${num(y(n))}H${w}"/><text x="${w - 8}" y="${num(y(n) - 6)}" text-anchor="end">${n}</text>`,
      )
      .join('');
    for (let i = 0; i * BEATS < Math.max(1, c.length - 1); i++) {
      const part = c.slice(i * BEATS, (i + 1) * BEATS + 1),
        a = part[0],
        b = part[part.length - 1],
        x = x0 + i * step,
        body = Math.max(3, Math.abs(y(a) - y(b)));
      out += `<g class="${b < a ? 'fall' : 'rise'}"><path d="M${num(x + step * 0.45)} ${num(y(Math.max(...part)))}V${num(y(Math.min(...part)))}"/><rect x="${num(x)}" y="${num(y(Math.max(a, b)))}" width="${num(step * 0.9)}" height="${num(body)}" rx="1.5"/></g>`;
    }
    if (v.phase !== 'closed')
      out += `<path class="now" d="M0 ${num(y(price))}H${w}"/><rect class="tag" x="${w - tag}" y="${num(y(price) - size * 0.8)}" width="${tag}" height="${size * 1.6}"/><text class="tagged" x="${w - tag / 2}" y="${num(y(price) + size * 0.36)}" text-anchor="middle" font-size="${size}">${T.baht(price)}</text>`;
    return out;
  }
  const spot = (v, { w, h, x0, right }, i, n) => [x0 + (i / v.beats) * (w - x0 - right), scale(h)(n)];
  const draw = (g, html) => {
    if (g.dataset.now === html) return;
    g.dataset.now = html;
    g.innerHTML = html;
  };

  /* ---- the big screen ---- */
  const BIG = { w: 1240, h: 520, x0: 10, right: 120, tag: 116, size: 36 };
  const screen = {
    ground: () => 'sky',
    place: (v, { beside }) =>
      beside(v, (id) => v.phase === 'closed' || v.sold.includes(id), v.phase === 'bell' ? 'idle' : 'nervous'),
    build: (v, { head, board }) =>
      head(
        v,
        v.phase === 'bell'
          ? t('sell_screen_opensSoon')
          : v.phase === 'closed'
            ? t('sell_all_closedAtTop', T.baht(Math.max(...v.chart)))
            : ' ',
      ) +
      `<div class="plot low"><svg class="chart candles" viewBox="0 0 ${BIG.w} ${BIG.h}" style="width:${BIG.w}px;height:${BIG.h}px"><g></g></svg></div>` +
      board(t('sell_screen_bestSales')),
    live(v, { $, text }) {
      if (v.phase === 'trade') {
        text('header h1', t('sell_screen_price', T.baht(now(v))));
        $('header h1').style.fontSize = '112px';
      }
      draw($('.candles g'), candles(v, BIG));
    },
    sound(v, was, { sound, burst, entered }) {
      if (v.phase === 'trade' && v.sold.length > (was.phase === 'trade' ? was.sold.length : 0)) sound.tap();
      if (entered && v.phase === 'trade') sound.open();
      if (entered && v.phase === 'closed') sound.lock();
      else if (v.phase === 'closed' && was.phase === 'closed' && v.named > was.named) {
        if (v.named < v.n) sound.tap();
        else {
          sound.good();
          burst(1600, 420, 90, 1200, 2.4);
        }
      }
    },
  };

  /* ---- a phone: the price, the prices to beat, the candles ---- */
  const SMALL = (shape) => ({ w: 390, h: shape === 'act' ? 250 : 270, x0: 8, right: 54, tag: 66, size: 19 });
  const tile = (x, i, me, v) =>
    `<li class="${i === me ? 'mine' : ''} ${x && x.id != null ? 'told' : ''}"><i>${i + 1}</i><b>${x ? T.baht(x.n) : '–'}</b>${v.phase === 'closed' ? `<span>${x && x.id != null ? root.Screen.esc(v.names[x.id]) : '?'}</span>` : ''}</li>`;

  const phone = {
    demo: ({ few }) =>
      '<svg class="demo" viewBox="0 0 300 150"><path d="M-30 150 V118 C40 128 62 60 104 74 S150 40 186 46 S236 136 330 122 V150Z" fill="#1f7a5a"/><path d="M-30 118 C40 128 62 60 104 74 S150 40 186 46 S236 136 330 122" fill="none" stroke="#1b1a1e" stroke-width="6"/><g transform="translate(142 -22) scale(.36)">' +
      few([1]) +
      '</g></svg>',
    shape: (v, m) => (v.phase === 'trade' && m.pool && !m.sale && !m.auto ? 'act' : null),
    scene(v, m, { shape }) {
      if (v.lean) return shape === 'act' ? '<h1 class="price"></h1>' : '';
      const { w, h } = SMALL(shape);
      return `<h1 class="price"></h1>${v.phase === 'bell' ? '' : '<p class="lead bids-of"></p><ol class="bids"></ol>'}<svg class="plot2 candles" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax"><g></g><g class="sold"></g></svg>`;
    },
    live(v, m, { $, put, shape, svg }) {
      const p = v.phase,
        price = v.chart ? now(v) : m.v.price;
      put('.px', m.v.price != null ? t('sell_phone_buttonPrice', T.baht(m.v.price)) : '');
      if ($('.price') && price != null) {
        put('.price', p === 'closed' ? t('sell_all_closedAtTop', T.baht(Math.max(...v.chart))) : T.baht(price));
        $('.price').classList.toggle('long', p === 'closed');
      }
      if (!$('.candles')) return;
      const box = SMALL(shape);
      draw($('.candles g'), candles(v, box));
      if (m.sale && m.sale.i != null) {
        // you stand where you sold
        const [x, y] = spot(v, box, m.sale.i, m.sale.p),
          left = Math.min(box.w - 72, Math.max(4, x - 34)),
          under = y < 80; // near the top there is no room above
        draw(
          $('.sold'),
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8"/><g transform="translate(${left.toFixed(1)} ${(under ? y + 6 : y - 68).toFixed(1)})">${svg(m.id, m.top ? 'happy' : 'nervous').replace('<svg', '<svg width="68" height="61"')}</g>`,
        );
      }
      if (!$('.bids')) return;
      put(
        '.bids-of',
        p === 'trade'
          ? t('sell_phone_topPrices', v.n, v.sold)
          : v.named < v.n
            ? t('sell_phone_namesComing')
            : t('sell_phone_theseSoldHighest'),
      );
      draw($('.bids'), Array.from({ length: v.n }, (_, i) => tile(v.board[i], i, m.rank - 1, v)).join(''));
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
          ? m.told
            ? ['happy', 'gold', t('youWin'), at]
            : ['nervous', '', at, t('sell_phone_yourNameSoon')]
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
    acted: (v) => (v.phase === 'trade' ? v.sold.length : null),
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
        rank = root.Games.rules.sell.rank(g, me),
        top = rank > 0 && rank <= v.n;
      if (v.phase === 'closed' && v.named < v.n)
        return [t('sell_coach_namesComing'), t('sell_all_youSoldAt', T.baht(mine.p))];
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
