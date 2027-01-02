/* The party: rounds, guests, prizes and winners. The game inside a round is in games/<name>/rules.js.
   No DOM and no clock of its own, so a server or Node can run it.
   The state is plain JSON. `act` changes it, `tick` moves time, `view` is all that guests may see. */
(function (root) {
  'use strict';
  const VERSION = 11; // raise it whenever the saved state changes shape: an older save cannot be played on
  const TIME = {
    more: 10000,
    who: 3000,
    ask: 2600,
    askMany: 2100,
    askOne: 1500,
    open: 3200,
    openMany: 2700,
    name: 300,
  };
  const MANY = 5; // with more prizes than this in a round, each one is a little quicker
  const { Games } = root;
  const game = (s) => Games.rules[s.rounds[s.r].game];

  const shuffle = (list, rng) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const guest = (s, id) => s.guests.find((p) => p.id === id);
  /* the only names that the robots of a rehearsal may touch (docs/rehearsal.md) */
  const madeUp = (p) => /^แขก \d+$/.test(p.name);
  /* The one guest with this staff number, however it was typed: capitals, spaces, dashes and Thai digits do not matter, and the
     zeros in front may be missing, because Excel drops them. Null when two could be meant */
  const plainStaff = (x) =>
    String(x || '')
      .replace(/[๐-๙]/g, (c) => c.charCodeAt(0) - 0xe50)
      .replace(/[\s\-_./]/g, '')
      .toLowerCase();
  function byStaff(guests, typed) {
    const short = (x) => plainStaff(x).replace(/^0+(?=.)/, ''),
      want = plainStaff(typed);
    if (!want) return null;
    const same = guests.filter((p) => plainStaff(p.staff) === want),
      near = same.length ? same : guests.filter((p) => p.staff && short(p.staff) === short(typed));
    return near.length === 1 ? near[0] : null;
  }
  const note = (s, key, ...args) => {
    s.log.push({ t: s.t, r: s.r, key, args });
  };

  const spread = (rng, a, b) => a + rng() * (b - a);
  /* a whole number a person typed, or null */
  const plain = (n) => {
    const x = Math.round(Number(n));
    return Number.isFinite(x) && x >= 0 && x <= 999999999 ? x : null;
  };

  /* what a demonstration gives away: nothing real, and nobody keeps it. The host may choose the words */
  const DUMMIES = ['Demo prize 1|รางวัลสาธิต 1', 'Demo prize 2|รางวัลสาธิต 2', 'Demo prize 3|รางวัลสาธิต 3'];
  function dummies(list) {
    const own = (Array.isArray(list) ? list : [])
      .map((x) =>
        String(x == null ? '' : x)
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60),
      )
      .filter((x) => /[^|\s]/.test(x))
      .slice(0, 10);
    return own.length ? own : DUMMIES.slice();
  }

  /* as the host types them: both languages stay in what the host wrote, and ours are shown in one */
  const dummyLines = (list, two) => list.map((x) => (DUMMIES.includes(x) ? two(x) : x)).join('\n');

  function create({ guests, rounds, quiz, phones, dummy }) {
    return {
      v: VERSION,
      t: 0,
      paused: false,
      phase: 'lobby',
      r: -1,
      phones: !!phones,
      asked: [],
      seen: 0,
      log: [],
      g: null,
      quiz: quiz || { ask: '', unit: '', answer: 0 },
      dummy: dummies(dummy),
      // demo: this round is shown once with the dummy prizes before it is played for real
      rounds: rounds.map((r) => ({ game: r.game, prizes: r.prizes.slice(), slow: !!r.slow, demo: !!r.demo })),
      guests: guests.map((p, i) => ({
        id: i + 1,
        name: p.name,
        staff: p.staff || '', // staff and dept are for the desk alone, to tell two guests apart
        dept: p.dept || '',
        here: p.here !== false,
        phone: p.phone || 'on',
        noPhone: !!p.noPhone, // said so at the desk, so nobody waits for one
        won: null,
        got: false,
      })),
    };
  }

  const waiting = (s) => s.guests.filter((p) => p.here && !p.won).map((p) => p.id);
  /* A list of the best without names: how many names are up, `since` ms after it closed. The last place comes first,
     then one every so often, and never longer than `all`. rest: how long the whole list stands before the prizes */
  const NAMES = { wait: 1500, each: 1000, all: 6000, last: 1800, rest: 2500 }; // last: how much longer number 1 takes
  const named = (n, since) => {
    const each = Math.min(NAMES.each, NAMES.all / n),
      up = since < NAMES.wait ? 0 : Math.min(n, 1 + Math.floor((since - NAMES.wait) / each));
    return up === n && n > 1 && since < NAMES.wait + (n - 1) * each + NAMES.last ? n - 1 : up;
  };
  const allNamed = (n, since) => since >= NAMES.wait + NAMES.rest && named(n, since - NAMES.rest) === n;
  const prizesOf = (s) => (s.g.demo ? s.dummy : s.rounds[s.r].prizes);
  /* Lights that go out one after the other: when each one is next (at) and when it is out (dark). The last takes its time,
     also when it is the only one: until then anybody may be it */
  const LIGHTS = { one: 1400, all: 7000, last: 3200 };
  const lights = (n) => {
    const one = Math.min(LIGHTS.one, LIGHTS.all / n);
    return Array.from({ length: n }, (_, i) => ({
      at: Math.round(i * one),
      dark: Math.round(i * one + (i === n - 1 ? LIGHTS.last : one * 0.6)),
    }));
  };
  const need = (s) => Math.min(prizesOf(s).length, s.g.pool.length - (s.g.demo ? 1 : 0)); // in a demonstration somebody must lose
  /* The board plays only for a guest who has no phone. Whoever has one gets what was pressed on it, and a lost signal
     changes nothing about that: no press, no part in the round. */
  const byBoard = (s, id) => {
    const p = guest(s, id);
    return p.phone === 'none' || (p.phone === 'off' && !!p.noPhone);
  };
  const lost = (s, id) => guest(s, id).phone === 'off' && !byBoard(s, id);
  /* these gave up the round. Why is kept for their phones and for the host */
  function giveUp(s, ids) {
    for (const id of ids) s.g.skip[id] = lost(s, id) ? 'lost' : 'late';
  }

  /* more guests than prizes: else there is nothing to play for, and nothing to show */
  const plays = (s, r) => waiting(s).length > s.rounds[r].prizes.length;
  /* the host planned a demonstration before this round */
  const demoFirst = (s, r) => !!s.rounds[r] && s.rounds[r].demo && plays(s, r);
  /* again: a demonstration is over, and the same round opens as if it never happened */
  function openRound(s, again) {
    if (!again) s.r++;
    const pool = waiting(s);
    s.phase = 'intro';
    s.g = {
      pool,
      demo: !again && demoFirst(s, s.r),
      alive: pool.slice(),
      auto: {},
      skip: {}, // who gave up the round, and why: late or lost
      line: null, // the game's result: everyone, best first
      winners: [],
      shown: 0,
      ...(game(s).round ? game(s).round() : {}),
    };
    if (again) note(s, 'log_practised');
    else if (s.g.demo) note(s, 'log_practice');
    else note(s, 'log_round', s.r + 1, pool.length);
  }

  /* ---- winners ---- */
  const plainName = (x) => x.replace(/\s+/g, ' ').trim().toLowerCase();
  /* [[prize, how many]]: five vouchers are one line, not five */
  function kinds(prizes) {
    const out = new Map();
    for (const x of prizes) {
      const k = plainName(x);
      if (!out.has(k)) out.set(k, [x, 0]);
      out.get(k)[1]++;
    }
    return [...out.values()];
  }
  /* The turns of the prizes, as [from, to] in g.winners: one for each kind of prize */
  function turns(s) {
    const prizes = prizesOf(s),
      out = [];
    s.g.winners.forEach((w, i, all) => {
      if (i && plainName(prizes[w.prize]) === plainName(prizes[all[i - 1].prize])) out[out.length - 1][1]++;
      else out.push([i, i + 1]);
    });
    return out;
  }
  function openWinners(s, rng) {
    const g = s.g,
      n = need(s);
    if (!g.line) g.line = shuffle(g.pool, rng);
    // last: only this many really won, and the prizes left over go to the next in line
    const sure = g.last != null ? g.last : g.pool.length;
    const who = shuffle(
      g.line.slice(0, n).map((id, i) => ({ id, extra: i >= sure })),
      rng,
    );
    // the same prize more than once goes out in one turn, so its pieces come one after the other
    const kinds = prizesOf(s).slice(0, n).map(plainName),
      order = kinds.map((_, i) => i).sort((a, b) => kinds.indexOf(kinds[a]) - kinds.indexOf(kinds[b]) || a - b);
    g.winners = who.map((w, i) => ({ id: w.id, prize: order[i], extra: w.extra, new: false }));
    g.next = n;
    g.shown = 0;
    turnTo(s, 'who');
    s.phase = 'winners';
    note(s, 'log_winners', n);
    if (!n) settle(s); // nobody is left, so there is nothing to show
  }
  function substitute(s) {
    const g = s.g;
    while (g.next < g.line.length) {
      const id = g.line[g.next++];
      if (guest(s, id).here) return id;
    }
    return null;
  }
  function settle(s) {
    const g = s.g;
    if (!g.demo) for (const w of g.winners) guest(s, w.id).won = { r: s.r, prize: w.prize };
    g.endsAt = null;
    s.phase = 'settled';
  }

  /* The winners phase is a small show, and g.at says where it is:
     who (they all get something), host (the presenter, until the host presses), then for each kind of prize ask (who gets
     this one?) and open (its winner, or all of them when there are several). When everyone gets the same there is nothing to ask. The presenter and a winner are never in the same picture: the owner asked for that.
     In a round of big prizes the host also starts each one after the first. */
  function turnTo(s, at) {
    const g = s.g,
      all = turns(s),
      many = all.length > MANY,
      [from, to] = all.find((x) => (at === 'open' ? x[1] === g.shown : x[0] === g.shown)) || [0, 0],
      last = {
        who: TIME.who,
        ask: to === g.winners.length ? TIME.askOne : many ? TIME.askMany : TIME.ask, // it is for all who are left, so nobody wonders who
        open: (many ? TIME.openMany : TIME.open) + (to - from - 1) * TIME.name,
      }[at];
    g.at = at;
    g.opensAt = s.t + (last || 0);
  }
  const isOver = (g) => g.shown >= g.winners.length;
  const giveTurn = (s) => {
    s.g.shown = turns(s).find((x) => x[0] === s.g.shown)[1];
    turnTo(s, 'open');
  };
  const sameForAll = (s) => s.g.winners.length > 1 && turns(s).length === 1;
  const slow = (s) => s.rounds[s.r].slow && !s.g.demo;
  const nextPrize = (s) => (isOver(s.g) ? settle(s) : sameForAll(s) ? giveTurn(s) : turnTo(s, 'ask'));
  /* what the host's button does in that show, or null while it runs by itself */
  const showStep = (s) =>
    s.g.at === 'host' ? 'present' : s.g.at === 'open' && slow(s) ? (isOver(s.g) ? 'settle' : 'open') : null;
  function runShow(s) {
    const g = s.g;
    if (showStep(s) || s.t < g.opensAt) return;
    if (g.at === 'who') turnTo(s, 'host');
    else if (g.at === 'open') nextPrize(s);
    else giveTurn(s);
  }

  const lastRound = (s) => s.r === s.rounds.length - 1;

  /* What the host's one main button does now. Null means wait. */
  function step(s) {
    const g = s.g;
    switch (s.phase) {
      case 'lobby':
        return 'round';
      case 'winners':
        return showStep(s);
      case 'settled':
        return g.demo ? 'real' : lastRound(s) ? 'end' : 'round';
      case 'end':
        return null;
      default:
        return game(s).step(s) || null;
    }
  }
  const GO = {
    round: (s) => openRound(s),
    real: (s) => openRound(s, true),
    winners: openWinners,
    present: nextPrize,
    open: nextPrize,
    settle,
    end(s) {
      s.phase = 'end';
    },
  };
  /* A demonstration is the whole round, to the last prize, with the dummy prizes: no real prize and no name is touched. The
     host plans it before a round (`demo` of the round), or starts one from the intro, as often as needed. It can be cut short.
     What can be done now: 'start', 'end' or null. */
  function practice(s) {
    if (s.g && s.g.demo) return 'end';
    return s.phase === 'intro' && plays(s, s.r) && s.g.pool.length > s.rounds[s.r].prizes.length ? 'start' : null;
  }
  function rehearse(s, rng) {
    const can = practice(s);
    if (!can || s.paused) return false;
    if (can === 'end') openRound(s, true);
    else {
      s.g.demo = true;
      note(s, 'log_practice');
      const rules = game(s);
      rules.go[rules.step(s)](s, rng);
    }
    return true;
  }
  function next(s, rng) {
    const todo = step(s);
    if (!todo || s.paused) return false;
    if (s.phase === 'intro' && !s.g.demo && s.g.pool.length <= s.rounds[s.r].prizes.length)
      openWinners(s, rng); // a prize for everyone left
    else (GO[todo] || game(s).go[todo])(s, rng);
    return true;
  }
  /* true while something on the screen moves by itself, so a server knows when to run its clock */
  const moving = (s) =>
    !!s.g && !s.paused && s.phase !== 'end' && (!!s.g.endsAt || [null, 'winners'].includes(step(s)));

  /* a: { type, id, ... }. Returns false when the action is not allowed now. */
  function act(s, a, rng) {
    const g = s.g,
      p = a.id != null ? guest(s, a.id) : null;
    switch (a.type) {
      case 'next':
        return a.demo ? rehearse(s, rng) : next(s, rng);
      case 'pause':
        if (s.phase === 'lobby' || s.phase === 'end') return false;
        s.paused = !s.paused;
        if (g) g.held = true; // the clock of a phone without a signal went on
        return true;
      case 'more':
        if (!g || !g.endsAt) return false;
        g.endsAt += TIME.more;
        return true;
      case 'mode':
        s.phones = !!a.phones;
        return true; // no big screen: every phone shows the game. It may change at any time
      case 'game':
        if (a.round <= s.r || !Games.names.includes(a.game)) return false;
        s.rounds[a.round].game = a.game;
        return true;
      case 'plan':
        // show this round before it is played for real? Until it opens
        if (!s.rounds[a.round] || a.round <= s.r) return false;
        s.rounds[a.round].demo = !!a.demo;
        return true;
      case 'dummy':
        if (g && g.demo) return false; // they are on the screen now
        s.dummy = dummies(a.prizes);
        return true;
      case 'add': {
        const text = (x, n) =>
            String(x || '')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, n),
          name = text(a.name, 40);
        if (!name) return false;
        s.guests.push({
          id: Math.max(0, ...s.guests.map((x) => x.id)) + 1,
          name,
          staff: text(a.staff, 20),
          dept: text(a.dept, 40),
          here: true,
          phone: 'none',
          noPhone: false,
          won: null,
          got: false,
        });
        note(s, 'log_added', name);
        return true;
      }
      case 'here':
        if (!p || p.won) return false;
        if (p.here !== !!a.on) note(s, a.on ? 'log_arrived' : 'log_left', p.name);
        p.here = !!a.on;
        p.noPhone = p.here && !!a.noPhone && p.phone !== 'on';
        return true;
      case 'phone':
        if (!p) return false;
        p.phone = a.on;
        if (a.on === 'on') p.noPhone = false;
        return true;
      case 'got':
        if (!p || !p.won) return false;
        p.got = !!a.on;
        return true;
      case 'quiz': {
        // the question may change until it is on the screen
        const n = plain(a.answer),
          asked = g && !g.demo && game(s).quiz && !['intro', 'end'].includes(s.phase);
        if (asked || n == null || a.answer === '') return false;
        s.quiz = {
          ask: String(a.ask || '')
            .trim()
            .slice(0, 120),
          unit: String(a.unit || '')
            .trim()
            .slice(0, 24),
          answer: n,
        };
        return true;
      }
      case 'redraw': {
        if (!g || g.demo || s.paused || !['winners', 'settled'].includes(s.phase)) return false;
        const w = g.winners.find((x) => x.id === a.id);
        if (!w || (p.got && p.won)) return false;
        const id = substitute(s);
        if (id == null) return false;
        p.here = false;
        p.won = null;
        w.id = id;
        w.new = true;
        w.extra = false;
        if (s.phase === 'settled') guest(s, id).won = { r: s.r, prize: w.prize };
        note(s, 'log_redraw', p.name, guest(s, id).name);
        return true;
      }
      default: {
        // A guest's move in the game. Also while the host holds it: the buttons are covered then, so this was pressed
        // before, or on a phone without a signal, and the host holds the game for exactly that phone
        if (!g || !g.alive.includes(a.id)) return false;
        const { moves } = game(s);
        return Object.prototype.hasOwnProperty.call(moves, a.type) && moves[a.type](s, a, rng);
      }
    }
  }

  function tick(s, ms, rng) {
    if (s.paused) return;
    s.t += ms;
    if (!s.g || s.phase === 'end') return;
    game(s).tick(s, rng);
    if (step(s) === 'winners') openWinners(s, rng);
    if (s.phase === 'winners') runShow(s);
  }

  /* Everything the big screen and the phones may know. Nothing here hints at a saved result. */
  function view(s) {
    const g = s.g,
      round = s.rounds[s.r],
      v = {
        phase: s.phase,
        paused: s.paused,
        r: s.r,
        rounds: s.rounds.length,
        here: s.guests.filter((p) => p.here).length,
        names: {},
      };
    for (const p of s.guests) if (p.here || p.won) v.names[p.id] = p.name;
    if (s.phase === 'lobby') return Object.assign(v, { pool: waiting(s) });
    v.taken = s.guests
      .filter((p) => p.won && (s.phase === 'end' || p.won.r < s.r || s.phase === 'settled'))
      .map((p) => ({ id: p.id, r: p.won.r, prize: s.rounds[p.won.r].prizes[p.won.prize] }));
    if (s.phase === 'end') return v;
    Object.assign(v, {
      game: round.game,
      prizes: prizesOf(s),
      n: need(s),
      last: lastRound(s) && !g.demo,
      slow: slow(s),
      pool: g.pool,
      alive: g.alive,
      left: g.endsAt ? Math.max(0, g.endsAt - s.t) : null,
      demo: !!g.demo,
      q: null, // a game sets it when its page changes inside one phase
    });
    game(s).view(s, v);
    if (['winners', 'settled'].includes(s.phase)) {
      v.winners = g.winners.map((w, i) => ({
        id: w.id,
        prize: i < g.shown ? prizesOf(s)[w.prize] : null,
        extra: w.extra,
        new: w.new,
        mark: i < g.shown && game(s).mark ? game(s).mark(s, w.id) : undefined,
      }));
      v.winners.sort((a, b) => a.id - b.id); // as they are saved, the order would tell who is next
      v.same = sameForAll(s);
      if (s.phase === 'winners') {
        v.at = g.at;
        const all = turns(s),
          k = all.findIndex((x) => (g.at === 'ask' ? x[0] : g.at === 'open' ? x[1] : -1) === g.shown);
        if (k >= 0) {
          const [from, to] = all[k];
          // the k-th of so many kinds, and how many get it. Who they are only when it is open
          v.turn = { k: k + 1, of: all.length, many: to - from, prize: prizesOf(s)[g.winners[from].prize] };
          if (g.at === 'open')
            v.turn.ids = g.winners
              .slice(from, to)
              .map((w) => w.id)
              .sort((a, b) => a - b);
        }
      }
      v.alive = v.winners.map((w) => w.id);
      for (const id of v.alive) v.names[id] = guest(s, id).name; // also of one who was marked absent and not replaced
    }
    return v;
  }

  /* The stage on every phone when there is no big screen: the public view, cut down to what a phone draws, because it goes to everyone many times a second. */
  const SHOW = [
    'phase',
    'paused',
    'r',
    'rounds',
    'here',
    'game',
    'n',
    'last',
    'slow',
    'same',
    'at',
    'turn',
    'demo',
    'q',
    'winners',
  ];
  function show(v) {
    const o = {},
      rules = Games.rules[v.game],
      also = { lobby: ['pool'], intro: ['prizes'], end: ['taken'] }[v.phase] || [];
    for (const k of [...SHOW, ...also, ...(rules ? rules.show(v) : [])]) if (v[k] !== undefined) o[k] = v[k];
    if (v.alive) o.in = v.alive.length;
    if (v.done) o.acted = v.done.length;
    return Object.assign(o, rules && rules.shown && rules.shown(v));
  }

  /* All that one phone needs. Lists hold that guest or nobody, so a phone never learns about the others.
     The host's page calls this with its own copy of the state (see desk), where some fields of g are missing. */
  function mine(s, id, v = view(s)) {
    const p = guest(s, id),
      g = s.g,
      rules = g && s.phase !== 'end' ? game(s) : null;
    if (!p) return null;
    const win = v.winners && v.winners.find((x) => x.id === id),
      won = v.taken && v.taken.find((x) => x.id === id);
    const own = { alive: v.alive && v.alive.includes(id) ? [id] : [] };
    for (const k of ['phase', 'paused', 'r', 'game', 'last', 'left', 'demo', 'q', ...((rules && rules.own) || [])])
      if (v[k] !== undefined) own[k] = v[k];
    if (v.winners) own.winners = true;
    return {
      id,
      phones: !!s.phones,
      p: { name: p.name, here: p.here, phone: p.phone },
      v: own,
      end: g ? g.endsAt || null : null,
      won: won ? won.prize : null,
      w: win ? { prize: win.prize } : null,
      pool: !!g && g.pool.includes(id),
      auto: !!g && !!(g.auto || {})[id],
      skip: (g && (g.skip || {})[id]) || null,
      ...(rules ? rules.mine(s, id, v, own) : {}),
    };
  }

  /* All that the host's desk needs, without anything that is settled but not shown yet. */
  function desk(s) {
    const v = view(s),
      g =
        s.g &&
        Object.fromEntries(
          ['pool', 'endsAt', 'skip', ...(s.phase === 'end' ? [] : game(s).desk(s))]
            .filter((k) => s.g[k] !== undefined)
            .map((k) => [k, s.g[k]]),
        );
    return {
      r: s.r,
      t: s.t,
      phase: s.phase,
      paused: s.paused,
      phones: !!s.phones,
      quiz: s.quiz,
      rounds: s.rounds,
      dummy: s.dummy,
      guests: s.guests,
      log: s.log,
      g,
      view: v,
      todo: step(s),
      practice: practice(s),
      demoNext: ['lobby', 'settled'].includes(s.phase) && !(s.g && s.g.demo) && demoFirst(s, s.r + 1),
    };
  }

  /* does any of these rounds use the host's own question? */
  const asks = (rounds) => rounds.some((r) => Games.rules[r.game].quiz);

  root.Engine = {
    VERSION,
    named,
    allNamed,
    lights,
    kinds,
    TIME,
    GAMES: Games.names,
    create,
    dummies,
    dummyLines,
    act,
    tick,
    step,
    moving,
    view,
    show,
    mine,
    desk,
    asks,
    madeUp,
    byStaff,
    // for the games
    waiting,
    need,
    guest,
    byBoard,
    lost,
    giveUp,
    note,
    shuffle,
    spread,
    plain,
  };
})(globalThis);
