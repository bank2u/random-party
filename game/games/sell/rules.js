/* Sell at the top: everyone holds one share and sells it once while a made-up price moves. The highest prices win.
   Phases: bell, trade, closed. */
(function (root) {
  'use strict';
  const { guest, need, note, spread } = root.Engine;
  const TIME = { bell: 5000, trade: 40000 };
  const BEAT = 250; // one point on the chart every so many ms

  /* a made-up price: random turning points joined by curves, with a little shake */
  function walk(turns, points, shake, rng) {
    const out = [],
      legs = turns.length - 1;
    for (let i = 0; i <= points; i++) {
      const x = (i / points) * legs,
        k = Math.min(legs - 1, Math.floor(x)),
        f = (1 - Math.cos((x - k) * Math.PI)) / 2;
      out.push(turns[k] + (turns[k + 1] - turns[k]) * f + (i && i < points ? (rng() - 0.5) * shake : 0));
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
    g.path = walk([10, ...Array.from({ length: 8 }, () => spread(rng, 5, 30))], TIME.trade / BEAT, 1.2, rng);
    for (const id of g.alive)
      if (guest(s, id).phone !== 'on') {
        g.auto[id] = true;
        g.autoAt[id] = s.t + Math.floor(spread(rng, 3000, TIME.trade));
      }
    s.phase = 'trade';
  }
  const beat = (s) => Math.min(s.g.path.length - 1, Math.floor((s.t - s.g.openAt) / BEAT));
  /* a phone shows a price a moment late: it sells at the price it showed, up to three beats old */
  const sell = (s, id, saw) => {
    const now = beat(s),
      k = Number.isInteger(saw) && saw <= now ? Math.max(saw, now - 3, 0) : now;
    s.g.sold[id] = { p: s.g.path[k], at: k === now ? s.t : s.g.openAt + k * BEAT };
  };
  const dearest = (s) =>
    Object.entries(s.g.sold)
      .map(([id, x]) => ({ id: +id, n: x.p, at: x.at }))
      .sort((a, b) => b.n - a.n || a.at - b.at || a.id - b.id);
  function close(s) {
    const g = s.g,
      held = g.alive.filter((id) => !g.sold[id]);
    for (const id of held) g.sold[id] = { p: g.path[beat(s)], at: s.t }; // the bell sells whatever is left
    g.line = dearest(s).map((x) => x.id);
    s.phase = 'closed';
    note(s, 'sell_log_closed', held.length);
  }
  const allSold = (s) => s.g.alive.every((id) => s.g.sold[id]);
  /* which point of the chart a sale belongs to */
  const spotOf = (v, at) => Math.max(0, Math.min(v.beats, Math.round((at - v.opened) / BEAT)));

  root.Games.add('sell', {
    time: TIME,

    step: (s) => ({ intro: 'bell', closed: 'winners' })[s.phase],
    go: {
      bell(s) {
        s.phase = 'bell';
        s.g.endsAt = s.t + TIME.bell;
      },
    },
    tick(s, rng) {
      const g = s.g;
      if (s.phase === 'bell' && s.t >= g.endsAt) open(s, rng);
      else if (s.phase === 'trade') {
        for (const id of g.alive) if (!g.sold[id] && g.autoAt[id] <= s.t) sell(s, id);
        if (s.t - g.openAt >= TIME.trade || allSold(s)) close(s);
      }
    },
    moves: {
      sell(s, a) {
        if (s.phase !== 'trade' || s.g.sold[a.id]) return false;
        sell(s, a.id, a.beat);
        if (allSold(s)) close(s);
        return true;
      },
    },

    view(s, v) {
      if (!['bell', 'trade', 'closed'].includes(s.phase)) return;
      const g = s.g,
        on = s.phase !== 'bell',
        list = on ? dearest(s) : [];
      Object.assign(v, {
        beats: TIME.trade / BEAT,
        chart: !on ? [10] : s.phase === 'trade' ? g.path.slice(0, beat(s) + 1) : g.path,
        opened: g.openAt,
        sales: list,
        board: list.slice(0, need(s)),
      });
      if (s.phase === 'trade') v.left = Math.max(0, g.openAt + TIME.trade - s.t);
    },
    spotOf,
    show: () => ['beats', 'chart', 'board'],
    shown: (v) => v.sales && { sold: v.sales.length, dots: v.sales.map((x) => [spotOf(v, x.at), x.n]) },
    mine(s, id, v, own) {
      if (v.phase === 'trade') {
        own.price = v.chart[v.chart.length - 1];
        own.beat = v.chart.length - 1;
      }
      const sale = (s.g.sold || {})[id];
      return {
        sale: sale && s.phones && v.opened != null ? { ...sale, i: spotOf(v, sale.at) } : sale,
        rank: s.phones && v.sales ? v.sales.findIndex((x) => x.id === id) + 1 : 0,
        top: !!v.board && v.board.some((x) => x.id === id),
      };
    },
    desk: ['sold'],
  });
})(globalThis);
