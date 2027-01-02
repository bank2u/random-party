/* Sell at the top, as people see it. What each part is for: docs/new-game.md */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a);
  const now = (v) => v.chart[v.chart.length - 1];
  /* the price on a phone, and which point of the chart it is: from the chart, or told when that is on the big screen */
  const offer = (m, v) => (v.chart ? { price: now(v), beat: v.chart.length - 1 } : m.v);

  /* ---- the price as candles: each one is two seconds, from its first price to its last. A closed market shows 20.
     The scale fits only what has been seen, and grows with it, so the picture never hints at what is coming ---- */
  const BEATS = 8;
  function scale(v, h) {
    const start = v.chart[0],
      low = Math.min(start * 0.7, ...v.chart),
      high = Math.max(start * 1.4, ...v.chart),
      y = (n) => h - 10 - ((n - low) / (high - low)) * (h - 30),
      raw = (high - low) / 5,
      ten = 10 ** Math.floor(Math.log10(raw)),
      gap = [1, 2, 5, 10].find((k) => k * ten >= raw) * ten;
    return { y, rules: Array.from({ length: 6 }, (_, i) => (Math.ceil(low / gap) + i) * gap).filter((n) => n <= high) };
  }
  /* the best prices keep their last digits to themselves until the name is up: 12.xx, 12x.xx */
  const price = (x, v) => (x.id != null ? T.baht(x.n) : v.unit === 10 ? x.n / 10 + 'x.xx' : x.n + '.xx');
  /* box: { w, h, x0, right, tag, size }: the width and height, where the first candle stands, room for the numbers, the price tag and its letters */
  function candles(v, box) {
    const { w, h, x0, right, tag, size } = box,
      { y, rules } = scale(v, h),
      step = (w - x0 - right) / (v.beats / BEATS),
      c = v.chart,
      last = now(v),
      num = (n) => n.toFixed(1);
    const open = v.phase !== 'closed',
      beside = (n) => open && Math.abs(y(n) - 6 - y(last)) < size * 1.2; // the tag stands there
    // [what is done, what still moves]: a candle that is done is not drawn again
    let done = rules.map((n) => `<path class="rule" d="M0 ${num(y(n))}H${w}"/>`).join(''),
      moves = rules
        .map((n) => (beside(n) ? '' : `<text x="${w - 8}" y="${num(y(n) - 6)}" text-anchor="end">${n}</text>`))
        .join('');
    for (let i = 0; i * BEATS < Math.max(1, c.length - 1); i++) {
      const part = c.slice(i * BEATS, (i + 1) * BEATS + 1),
        a = part[0],
        b = part[part.length - 1],
        x = x0 + i * step,
        body = Math.max(3, Math.abs(y(a) - y(b)));
      const candle = `<g class="${b < a ? 'fall' : 'rise'}"><path d="M${num(x + step * 0.45)} ${num(y(Math.max(...part)))}V${num(y(Math.min(...part)))}"/><rect x="${num(x)}" y="${num(y(Math.max(a, b)))}" width="${num(step * 0.9)}" height="${num(body)}" rx="1.5"/></g>`;
      if (part.length > BEATS) done += candle;
      else moves += candle;
    }
    if (open)
      moves += `<path class="now" d="M0 ${num(y(last))}H${w}"/><rect class="tag" x="${w - tag}" y="${num(y(last) - size * 0.8)}" width="${tag}" height="${size * 1.6}"/><text class="tagged" x="${w - tag / 2}" y="${num(y(last) + size * 0.36)}" text-anchor="middle" font-size="${size}">${T.baht(last)}</text>`;
    return [done, moves];
  }
  const spot = (v, { w, h, x0, right }, i, n) => [x0 + (i / v.beats) * (w - x0 - right), scale(v, h).y(n)];
  const draw = (g, html) => {
    if (g.dataset.now === html) return;
    g.dataset.now = html;
    g.innerHTML = html;
  };
  const paint = (svg, v, box) => candles(v, box).forEach((x, i) => draw(svg.children[i], x));

  /* ---- the big screen ---- */
  const BIG = { w: 1300, h: 550, x0: 4, right: 128, tag: 124, size: 34 };
  const screen = {
    ground: () => 'sky',
    place: (v, { beside }) =>
      beside(v, (id) => v.phase === 'closed' || v.sold.includes(id), v.phase === 'bell' ? 'idle' : 'nervous'),
    build: (v, { head, board }) =>
      head(v, v.phase === 'closed' ? t('sell_all_closed') : ' ') +
      `<div class="plot low"><svg class="chart candles" viewBox="0 0 ${BIG.w} ${BIG.h}" style="width:${BIG.w}px;height:${BIG.h}px"><g></g><g></g></svg></div>` +
      board(t('sell_screen_bestSales')),
    live(v, { $, text }) {
      if (v.phase === 'trade') {
        text('header h1', t('sell_screen_price', T.baht(now(v))));
        $('header h1').style.fontSize = '112px';
      }
      if (v.phase === 'closed')
        text('.board h3', v.named === v.board.length - 1 ? root.Screen.naming(v) : t('sell_screen_bestSales'));
      if ($('.candles')) paint($('.candles'), v, BIG);
    },
    sound(v, was, { sound, burst, entered }) {
      if (v.phase === 'trade' && v.sold.length > (was.phase === 'trade' ? was.sold.length : 0)) sound.tap();
      if (entered && v.phase === 'trade') sound.open();
      if (entered && v.phase === 'closed') sound.lock();
    },
  };

  /* ---- a phone: the price, the prices to beat, the candles ---- */
  /* as high as the room that is left, so that it always fills the width */
  const small = (svg) => {
    const d = svg.dataset,
      at = [root.innerWidth, root.innerHeight, !!svg.previousElementSibling.firstChild].join();
    if (d.at !== at) {
      // asking for the size makes the browser lay out the page there and then, so only when it can have changed
      const { width, height } = svg.getBoundingClientRect();
      d.at = at;
      d.h = Math.round(Math.max(110, Math.min(360, (390 * height) / (width || 390))) / 10) * 10;
      svg.setAttribute('viewBox', `0 0 390 ${d.h}`);
    }
    return { w: 390, h: +d.h, x0: 4, right: 48, tag: 66, size: 18 };
  };
  const tile = (x, i, me, v) =>
    `<li class="${x && x.id === me ? 'mine' : ''} ${x && x.id != null ? 'told' : ''}"><i>${i + 1}</i><b>${x ? price(x, v) : '–'}</b>${v.phase === 'closed' ? `<span>${x ? (x.id != null ? root.Screen.esc(v.names[x.id]) : '?') : ''}</span>` : ''}</li>`;

  const phone = {
    demo: ({ few }) =>
      '<svg class="demo" viewBox="0 0 300 150"><path d="M-30 150 V118 C40 128 62 60 104 74 S150 40 186 46 S236 136 330 122 V150Z" fill="#1f7a5a"/><path d="M-30 118 C40 128 62 60 104 74 S150 40 186 46 S236 136 330 122" fill="none" stroke="#1b1a1e" stroke-width="6"/><g transform="translate(142 -22) scale(.36)">' +
      few([1]) +
      '</g></svg>',
    shape: (v, m) => (v.phase === 'trade' && m.pool && !m.sale && !m.auto ? 'act' : null),
    scene(v, m, { shape }) {
      if (v.lean) return shape === 'act' ? '<h1 class="price"></h1>' : '';
      return `<h1 class="price"></h1><p class="lead bids-of"></p><ol class="bids"></ol><svg class="plot2 candles" viewBox="0 0 390 250" preserveAspectRatio="xMidYMax"><g></g><g></g><g class="sold"></g></svg>`;
    },
    live(v, m, { $, put, shape, svg }) {
      const p = v.phase,
        price = offer(m, v).price;
      const asked = m.selling || (p === 'trade' ? price : null); // the price you pressed stays on the button until the sale is in
      put('.px', asked != null ? t('sell_phone_buttonPrice', T.baht(asked)) : '');
      if ($('.price') && price != null) {
        put('.price', p === 'closed' ? t('sell_all_closed') : T.baht(price));
        $('.price').classList.toggle('long', p === 'closed');
      }
      if (!$('.candles')) return;
      const box = small($('.candles'));
      paint($('.candles'), v, box);
      if (m.sale && m.sale.i != null) {
        // you stand where you sold
        const [x, y] = spot(v, box, m.sale.i, m.sale.p),
          left = Math.min(box.w - 72, Math.max(4, x - 34)),
          under = y < 80; // near the top there is no room above
        draw(
          $('.sold'),
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8"/><g transform="translate(${left.toFixed(1)} ${(under ? y + 6 : y - 68).toFixed(1)})">${svg(m.id, m.stand === 'in' ? 'happy' : 'nervous').replace('<svg', '<svg width="68" height="61"')}</g>`,
        );
      }
      if (!$('.bids')) return;
      put(
        '.bids-of',
        p === 'trade'
          ? t('sell_phone_topPrices', v.n, v.sold)
          : v.named < v.board.length
            ? root.Screen.naming(v)
            : t('sell_phone_theseSoldHighest'),
      );
      draw($('.bids'), Array.from({ length: v.n }, (_, i) => tile(v.board[i], i, m.id, v)).join(''));
    },
    you(v, m, { lost, gaveUp }) {
      if (v.phase === 'bell') return ['idle', '', t('sell_phone_youHaveOneShare'), t('sell_phone_onlyOnce')];
      if (!m.sale && v.phase === 'closed') return ['out', '', ...gaveUp];
      if (!m.sale)
        return m.auto
          ? ['nervous', '', t('boardPlays')]
          : [
              'nervous',
              '',
              '',
              '',
              `<button data-a="sell" class="k sell ${m.selling ? 'sent" disabled' : '"'}><b>${t('sell_all_sellNow')}</b><span class="px"></span></button>`,
            ];
      const at = t('sell_all_youSoldAt', T.baht(m.sale.p));
      if (v.phase === 'closed')
        return m.told
          ? ['happy', 'gold', t('youWin'), at]
          : m.stand !== 'out'
            ? ['nervous', '', at, t(m.stand === 'in' ? 'yourNameSoon' : 'sell_all_hiddenDigitsDecide')]
            : ['out', '', at, lost];
      return {
        in: ['happy', 'gold', at, t('sell_phone_youAreAmongBest')],
        close: ['nervous', '', at, t('sell_all_hiddenDigitsDecide')],
        out: ['out', '', at, t('sell_all_othersSoldHigher')],
      }[m.stand];
    },
    does: { sell: (b, m, v) => ({ type: 'sell', beat: offer(m, v).beat }) },
    hope: (a, m, v) => ({ selling: offer(m, v).price }),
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
        stand = mine && root.Games.rules.sell.stand(g, me, v.n, v.named);
      if (v.phase === 'closed' && v.named < v.board.length)
        return [t('sell_coach_namesComing'), t('sell_all_youSoldAt', T.baht(mine.p))];
      if (v.phase === 'bell') return [t('sell_coach_getReady'), t('sell_coach_goalMore', v.n)];
      if (v.phase === 'closed')
        return [
          t(stand === 'in' ? 'sell_coach_won' : 'coach_lost'),
          t(
            'sell_coach_result',
            T.baht(mine.p),
            [...new Set([v.board[v.board.length - 1], v.board[0]].map((x) => T.baht(x.n)))].join(' - '),
          ),
          go,
        ];
      return !mine
        ? [t('sell_coach_sellOnce'), t('sell_coach_sellOnceMore')]
        : stand === 'in'
          ? [t('sell_coach_amongBest', v.n), t('sell_coach_amongBestMore')]
          : [
              t(stand === 'close' ? 'sell_all_hiddenDigitsDecide' : 'sell_all_othersSoldHigher'),
              t('sell_all_youSoldAt', T.baht(mine.p)),
            ];
    },
  };
  const bot = {
    plan: (s, v, ids, rand) =>
      s.phase === 'trade'
        ? ids(v.alive).map((id) => [
            id,
            { at: s.t + 6000 + rand() * 36000, want: v.chart[0] * (1.05 + rand() * rand() * 3) },
          ])
        : [],
    early: (s, v, p) => s.t - s.g.openAt > 2500 && now(v) >= p.want,
    move: () => ({ type: 'sell' }),
  };

  root.Games.view('sell', {
    countdown: (v) =>
      v.phase === 'bell' && [t('sell_all_opensSoon'), v.chart ? t('sell_all_startsAt', v.chart[0]) : ''],
    screen,
    phone,
    host,
    coach,
    bot,
    mark: (n) => t('sell_all_soldAt', T.baht(n)),
    value: (n, x, v) => price(x, v),
    empty: (v, small) => (small && v.phase === 'bell' ? '' : t('sell_all_nobodySold')),
  });
})(globalThis);
