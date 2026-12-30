/* Sell at the top: everyone holds one share and sells it once while a made-up price moves. The highest prices win.
   Phases: bell, trade, closed. While the market is open everyone sees the best prices, but not whose they are.
   After the bell the names come up one by one, the last place first. */
(function (root) {
  'use strict';
  const { guest, need, note, spread } = root.Engine;
  const TIME = { bell: 5000, trade: 40000 };
  const BEAT = 250; // one point of the price every so many ms
  const NAMES = { wait: 1500, each: 1000, all: 6000 }; // after the bell: the first name, then one every so often, and never longer than this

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
  /* how many places have their name by now */
  const named = (s) => {
    const n = need(s),
      since = s.t - s.g.openAt - TIME.trade - NAMES.wait;
    return since < 0 ? 0 : Math.min(n, 1 + Math.floor(since / Math.min(NAMES.each, NAMES.all / n)));
  };
  /* the place of one guest among those who have sold, or 0 */
  const rank = (g, id) => {
    const a = (g.sold || {})[id],
      ahead = ([k, b]) => b.p > a.p || (b.p === a.p && (b.at < a.at || (b.at === a.at && +k < id)));
    return a ? 1 + Object.entries(g.sold).filter(ahead).length : 0;
  };
  /* which point of the price a sale belongs to */
  const spotOf = (v, at) => Math.max(0, Math.min(v.beats, Math.round((at - v.opened) / BEAT)));

  root.Games.add('sell', {
    time: TIME,

    step: (s) => (s.phase === 'intro' ? 'bell' : s.phase === 'closed' && named(s) === need(s) ? 'winners' : null),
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
        if (s.t - g.openAt >= TIME.trade) close(s); // never sooner, even when all have sold: the chart would jump to its end
      }
    },
    moves: {
      sell(s, a) {
        if (s.phase !== 'trade' || s.g.sold[a.id]) return false;
        sell(s, a.id, a.beat);
        return true;
      },
    },

    view(s, v) {
      if (!['bell', 'trade', 'closed'].includes(s.phase)) return;
      const g = s.g,
        on = s.phase !== 'bell',
        n = need(s),
        known = s.phase === 'closed' ? named(s) : 0;
      Object.assign(v, {
        beats: TIME.trade / BEAT,
        chart: !on ? [10] : s.phase === 'trade' ? g.path.slice(0, beat(s) + 1) : g.path,
        opened: g.openAt,
        sold: on ? Object.keys(g.sold).map(Number) : [], // who, in no order that tells anything
        named: known,
        board: on
          ? dearest(s)
              .slice(0, n)
              .map((x, i) => ({ id: i >= n - known ? x.id : null, n: x.n }))
          : [],
      });
      if (s.phase === 'trade') v.left = Math.max(0, g.openAt + TIME.trade - s.t);
    },
    rank,
    show: () => ['beats', 'chart', 'board', 'named'],
    shown: (v) => v.sold && { sold: v.sold.length },
    mine(s, id, v, own) {
      if (v.phase === 'trade') {
        own.price = v.chart[v.chart.length - 1];
        own.beat = v.chart.length - 1;
      }
      const sale = (s.g.sold || {})[id],
        place = v.board ? rank(s.g, id) : 0;
      return {
        sale: sale && s.phones && v.opened != null ? { ...sale, i: spotOf(v, sale.at) } : sale,
        rank: s.phones ? place : 0,
        top: place > 0 && place <= v.n,
        told: v.phase === 'closed' && place > v.n - v.named && place <= v.n, // the name of this place is up
      };
    },
    desk: ['sold'],
  });
})(globalThis);
