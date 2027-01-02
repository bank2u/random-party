/* Sell at the top: everyone holds one share and sells it once while a made-up price moves. The highest prices win.
   Phases: bell, trade, closed. While the market is open everyone sees the best prices, but not whose they are.
   The best prices show without their last digits: 12.xx. After the bell the rest and the names come up one by one, the last place first. */
(function (root) {
  'use strict';
  const { allNamed, byBoard, giveUp, lost, named: names, need, shuffle, note, spread } = root.Engine;
  const TIME = { bell: 5000, trade: 40000 };
  const BEAT = 250; // one point of the price every so many ms

  const STARTS = [10, 20, 30, 50, 100]; // the first price of the day

  /* A made-up price. How high it goes and when it gets there are drawn apart, both over a wide range,
     so that neither a number nor a time is a good guess: the top is 1.15 to 4 times the first price, at any second.
     Between 4 and 9 more turning points at uneven times, none as high, joined by curves with a little shake. */
  function walk(start, points, rng) {
    const between = (a, b) => a * Math.exp(rng() * Math.log(b / a)), // as likely to double as to halve
      top = start * between(1.15, 4),
      other = () => between(start * 0.35, top * 0.92),
      at = spread(rng, 0.08, 1),
      times = [at],
      many = 5 + Math.floor(rng() * 6);
    for (let i = 0; i < 40 && times.length < many; i++) {
      const x = spread(rng, 0.06, 1);
      if (times.every((y) => Math.abs(x - y) > 0.07)) times.push(x);
    }
    times.sort((a, b) => a - b);
    const turns = [[0, start], ...times.map((x) => [x, x === at ? top : other()])];
    if (times[times.length - 1] < 1) turns.push([1, other()]);
    const out = [];
    for (let i = 0, k = 0; i <= points; i++) {
      const x = i / points;
      while (k < turns.length - 2 && x > turns[k + 1][0]) k++;
      const [a, p] = turns[k],
        [b, q] = turns[k + 1],
        f = (1 - Math.cos(((x - a) / (b - a)) * Math.PI)) / 2;
      out.push((p + (q - p) * f) * (i && i < points ? 1 + (rng() - 0.5) * 0.05 : 1));
    }
    return out.map((n) => Math.round(n * 100) / 100);
  }

  /* The whole price is made and saved here, before the first point shows. */
  function open(s, rng) {
    const g = s.g;
    g.endsAt = null;
    g.openAt = s.t;
    g.sold = {};
    g.autoAt = {};
    g.path = walk(g.start, TIME.trade / BEAT, rng);
    for (const id of g.alive)
      if (byBoard(s, id)) {
        g.auto[id] = true;
        g.autoAt[id] = s.t + Math.floor(spread(rng, 3000, TIME.trade));
      }
    s.phase = 'trade';
  }
  const beat = (s) => Math.min(s.g.path.length - 1, Math.floor((s.t - s.g.openAt) / BEAT));
  /* A phone shows a price a moment late: it sells at the price it showed, up to three beats old. When its line was lost and is
     back this moment (`late`), up to ten seconds old, because that is what was on the phone when it was pressed */
  const sell = (s, id, saw, late) => {
    const now = beat(s),
      k = Number.isInteger(saw) && saw <= now ? Math.max(saw, now - (late ? 40 : 3), 0) : now;
    s.g.sold[id] = { p: s.g.path[k], at: k === now ? s.t : s.g.openAt + k * BEAT };
  };
  const dearest = (s) =>
    Object.entries(s.g.sold)
      .map(([id, x]) => ({ id: +id, n: x.p, at: x.at }))
      .sort((a, b) => b.n - a.n || a.at - b.at || a.id - b.id);
  /* The bell sells what is left, for whoever is there to hold it. A phone that is lost by then gives up the round */
  function close(s, rng) {
    const g = s.g,
      left = g.alive.filter((id) => !g.sold[id]),
      gone = left.filter((id) => lost(s, id)),
      held = left.filter((id) => !gone.includes(id));
    for (const id of held) g.sold[id] = { p: g.path[beat(s)], at: s.t };
    g.line = [...dearest(s).map((x) => x.id), ...shuffle(gone, rng)];
    g.last = g.line.length - gone.length;
    giveUp(s, gone);
    s.phase = 'closed';
    note(s, 'sell_log_closed', held.length);
    if (gone.length) note(s, 'log_lost', gone.length);
  }
  /* the places after the bell: fewer than the prizes when too few sold. And how many have their name by now */
  const places = (s) => Math.min(need(s), s.g.last);
  const sinceBell = (s) => s.t - s.g.openAt - TIME.trade;
  const named = (s) => names(places(s), sinceBell(s));
  /* the place of one guest among those who have sold, or 0 */
  const rank = (g, id) => {
    const a = (g.sold || {})[id],
      ahead = ([k, b]) => b.p > a.p || (b.p === a.p && (b.at < a.at || (b.at === a.at && +k < id)));
    return a ? 1 + Object.entries(g.sold).filter(ahead).length : 0;
  };
  /* 12.34 is shown as 12.xx, and from 100 baht 123.45 as 12x.xx */
  const unit = (g) => (g.start >= 100 ? 10 : 1);
  const rough = (g, n) => Math.floor(n / unit(g)) * unit(g);
  /* What someone who has sold may know: 'in', 'out', or 'close' when only the hidden digits can tell. The first name after the bell settles it */
  const stand = (g, id, n, known) => {
    const place = rank(g, id);
    if (!place) return null;
    if (known) return place <= n ? 'in' : 'out';
    const all = Object.values(g.sold)
      .map((x) => x.p)
      .sort((a, b) => b - a);
    if (all.length <= n) return 'in';
    const mine = rough(g, g.sold[id].p),
      last = rough(g, all[n - 1]);
    return mine > last ? 'in' : mine < last ? 'out' : 'close';
  };
  /* which point of the price a sale belongs to */
  const spotOf = (v, at) => Math.max(0, Math.min(v.beats, Math.round((at - v.opened) / BEAT)));

  root.Games.add('sell', {
    time: TIME,
    mark: (s, id) => ((s.g.sold || {})[id] ? s.g.sold[id].p : null),

    step: (s) =>
      s.phase === 'intro' ? 'bell' : s.phase === 'closed' && allNamed(places(s), sinceBell(s)) ? 'winners' : null,
    go: {
      bell(s, rng) {
        s.phase = 'bell';
        s.g.start = STARTS[Math.floor(rng() * STARTS.length)];
        s.g.endsAt = s.t + TIME.bell;
      },
    },
    tick(s, rng) {
      const g = s.g;
      if (s.phase === 'bell' && s.t >= g.endsAt) open(s, rng);
      else if (s.phase === 'trade') {
        for (const id of g.alive) if (!g.sold[id] && g.autoAt[id] <= s.t) sell(s, id);
        if (s.t - g.openAt >= TIME.trade) close(s, rng); // never sooner, even when all have sold: the chart would jump to its end
      }
    },
    moves: {
      sell(s, a) {
        if (s.phase !== 'trade' || s.g.sold[a.id]) return false;
        sell(s, a.id, a.beat, a.late);
        return true;
      },
    },

    view(s, v) {
      if (!['bell', 'trade', 'closed'].includes(s.phase)) return;
      const g = s.g,
        on = s.phase !== 'bell',
        n = s.phase === 'closed' ? places(s) : need(s),
        known = s.phase === 'closed' ? named(s) : 0;
      Object.assign(v, {
        beats: TIME.trade / BEAT,
        unit: unit(g),
        chart: !on ? [g.start] : s.phase === 'trade' ? g.path.slice(0, beat(s) + 1) : g.path,
        opened: g.openAt,
        sold: on ? Object.keys(g.sold).map(Number) : [], // who, in no order that tells anything
        named: known,
        board: on
          ? dearest(s)
              .slice(0, n)
              .map((x, i) => (i >= n - known ? { id: x.id, n: x.n } : { id: null, n: rough(g, x.n) }))
          : [],
      });
      if (s.phase === 'trade') v.left = Math.max(0, g.openAt + TIME.trade - s.t);
    },
    stand,
    show: () => ['beats', 'unit', 'chart', 'board', 'named'],
    shown: (v) => v.sold && { sold: v.sold.length },
    mine(s, id, v, own) {
      // with no big screen the chart goes along, and its end says the same
      if (v.phase === 'trade' && !s.phones) {
        own.price = v.chart[v.chart.length - 1];
        own.beat = v.chart.length - 1;
      }
      const sale = (s.g.sold || {})[id],
        place = v.board ? rank(s.g, id) : 0;
      return {
        sale: sale && s.phones && v.opened != null ? { ...sale, i: spotOf(v, sale.at) } : sale,
        stand: v.board ? stand(s.g, id, v.n, v.named) : null,
        told: v.phase === 'closed' && place > v.board.length - v.named && place <= v.board.length, // the name of this place is up
      };
    },
    desk: () => ['sold'],
  });
})(globalThis);
