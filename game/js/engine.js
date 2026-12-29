/* The rules of the lucky draw games. No DOM and no clock of its own, so a server or Node can run it.
   The state is plain JSON. `act` changes it, `tick` moves time, `view` is all that guests may see. */
(function (root) {
  'use strict';
  const VERSION = 2;                        // raise it whenever the saved state changes shape: an older save cannot be played on
  const DOORS = 4;
  const TIME = { pick: 20000, ready: 10000, offer: 10000, cut: 650, more: 10000, popMin: 10000, popMax: 35000, run: 12000, bell: 5000, trade: 40000, guess: 30000, roll: 9000, huddle: 9000, rush: 45000, grace: 500, twice: 10000 };
  const BEAT = { run: 100, trade: 250, rush: 250 };   // one point on the chart every so many ms
  const GAMES = ['minority', 'bulls', 'balloon', 'sell', 'doors', 'lift', 'guess', 'rush'];
  const LIVE = ['minority', 'sell', 'rush', 'guess'];   // open to a real party; the others are drafts
  const TEAMS = 4, FAST = 5, SLIP = 40;   // taps that count in a second, and what one slip costs the team, in taps

  const shuffle = (list, rng) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const guest = (s, id) => s.guests.find((p) => p.id === id);
  const note = (s, key, ...args) => { s.log.push({ t: s.t, r: s.r, key, args }); };

  const plain = (n) => { const x = Math.round(Number(n)); return Number.isFinite(x) && x >= 0 && x <= 999999999 ? x : null; };

  function create({ guests, rounds, risk, quiz, phones }) {
    return {
      v: VERSION, t: 0, paused: false, phase: 'lobby', r: -1, risk: risk !== false, phones: !!phones, asked: [], seen: 0, log: [], g: null, quiz: quiz || { ask: '', unit: '', answer: 0 },
      rounds: rounds.map((r) => ({ game: r.game, prizes: r.prizes.slice(), slow: !!r.slow })),
      guests: guests.map((p, i) => ({ id: i + 1, name: p.name, here: p.here !== false, phone: p.phone || 'on', won: null, got: false })),
    };
  }

  const waiting = (s) => s.guests.filter((p) => p.here && !p.won).map((p) => p.id);
  const need = (s) => Math.min(s.rounds[s.r].prizes.length, s.g.pool.length);

  function openRound(s) {
    s.r++;
    const pool = waiting(s);
    s.phase = 'intro';
    s.g = { pool, alive: pool.slice(), gone: [], picks: {}, auto: {}, closed: 0, cut: 0, line: null, winners: [], shown: 0, answers: {}, swaps: [] };
    note(s, 'round', s.r + 1, pool.length);
  }

  /* ---- pick a side, pick a door ---- */
  function openPick(s, rng, questions) {
    const g = s.g;
    Object.assign(g, { picks: {}, auto: {}, res: null, endsAt: s.t + TIME.pick });
    if (s.rounds[s.r].game === 'minority') {
      const opener = !s.asked.length;
      let left = Array.from({ length: questions }, (_, i) => i).filter((i) => !s.asked.includes(i));
      if (!left.length) { s.asked = []; left = Array.from({ length: questions }, (_, i) => i); }
      g.q = opener ? 0 : left[Math.floor(rng() * left.length)];
      s.asked.push(g.q);
    }
    if (s.rounds[s.r].game === 'bulls') { s.seen = (s.seen || 0) + 1; g.path = null; }
    s.phase = 'pick';
  }
  const four = (s) => ['doors', 'lift'].includes(s.rounds[s.r].game);
  const choices = (s) => (four(s) ? DOORS : 2);

  /* a made-up price: random turning points joined by curves, with a little shake */
  function walk(turns, points, shake, rng) {
    const out = [], legs = turns.length - 1;
    for (let i = 0; i <= points; i++) {
      const x = (i / points) * legs, k = Math.min(legs - 1, Math.floor(x)), f = (1 - Math.cos((x - k) * Math.PI)) / 2;
      out.push(turns[k] + (turns[k + 1] - turns[k]) * f + (i && i < points ? (rng() - 0.5) * shake : 0));
    }
    return out.map((n) => Math.round(n * 100) / 100);
  }
  const spread = (rng, a, b) => a + rng() * (b - a);

  /* The whole result is settled and saved here, before anything is shown. */
  function lock(s, rng) {
    if (s.phase === 'guess') return lockGuess(s, rng);
    const g = s.g, n = need(s), k = choices(s), game = s.rounds[s.r].game;
    for (const id of g.alive) if (g.picks[id] == null) { g.picks[id] = Math.floor(rng() * k); g.auto[id] = true; }
    const sides = Array.from({ length: k }, (_, i) => g.alive.filter((id) => g.picks[id] === i));
    if (k === 2) {
      const [a, b] = sides.map((x) => x.length);
      let up = 0;
      if (game === 'bulls') {                                     // a fair coin; the chart only turns to it on its last leg
        up = Math.floor(rng() * 2);
        g.path = walk([0, ...Array.from({ length: 6 }, () => spread(rng, -3, 3)), (up ? -1 : 1) * spread(rng, 0.4, 2.4)], TIME.run / BEAT.run, 0.35, rng);
      }
      if (!a || !b) g.res = { stay: null };                       // everyone agreed: nobody is out, ask again
      else {
        const tie = game !== 'bulls' && a === b, stay = game === 'bulls' ? up : tie ? Math.floor(rng() * 2) : a < b ? 0 : 1;
        g.res = { stay, tie };
        if (sides[stay].length <= 2 * n) { g.line = [...shuffle(sides[stay], rng), ...shuffle(sides[1 - stay], rng), ...g.gone.flatMap((x) => shuffle(x, rng))]; g.last = sides[stay].length; }   // few enough: lights out decides the rest
      }
    } else {
      // the lift: the fullest one fails first and the emptiest goes up. Doors: every door with someone behind it is equally likely to be the last one; empty doors shut first
      const full = shuffle(sides.map((_, i) => i).filter((i) => sides[i].length), rng);
      if (game === 'lift') full.sort((a, b) => sides[b].length - sides[a].length);
      g.order = [...shuffle(sides.map((_, i) => i).filter((i) => !sides[i].length), rng), ...full];
      g.line = g.order.slice().reverse().flatMap((i) => shuffle(sides[i], rng));
      g.last = sides[g.order[k - 1]].length;
    }
    g.endsAt = null;
    s.phase = 'locked';
    note(s, 'locked', Object.keys(g.auto).length);
  }
  const lastDoor = (s) => s.g.order[DOORS - 1];
  const cutTotal = (s) => Math.max(0, s.g.last - need(s));

  function reveal(s) {
    const g = s.g;
    s.phase = 'reveal';
    if (g.res.stay == null) return;
    const out = g.alive.filter((id) => g.picks[id] !== g.res.stay);
    g.gone.unshift(out);
    g.alive = g.alive.filter((id) => g.picks[id] === g.res.stay);
  }

  /* ---- one share, one sale: the highest price wins ---- */
  function openTrade(s, rng) {
    const g = s.g; g.endsAt = null; g.openAt = s.t; g.sold = {}; g.autoAt = {};
    g.path = walk([10, ...Array.from({ length: 8 }, () => spread(rng, 5, 30))], TIME.trade / BEAT.trade, 1.2, rng);
    for (const id of g.alive) if (guest(s, id).phone !== 'on') { g.auto[id] = true; g.autoAt[id] = s.t + Math.floor(spread(rng, 3000, TIME.trade)); }
    s.phase = 'trade';
  }
  const beat = (s) => Math.min(s.g.path.length - 1, Math.floor((s.t - s.g.openAt) / BEAT.trade));
  /* a phone shows a price a moment late: it sells at the price it showed, up to three beats old */
  const sell = (s, id, saw) => { const now = beat(s), k = Number.isInteger(saw) && saw <= now ? Math.max(saw, now - 3, 0) : now; s.g.sold[id] = { p: s.g.path[k], at: k === now ? s.t : s.g.openAt + k * BEAT.trade }; };
  const dearest = (s) => Object.entries(s.g.sold).map(([id, x]) => ({ id: +id, n: x.p, at: x.at })).sort((a, b) => b.n - a.n || a.at - b.at || a.id - b.id);
  function endTrade(s) {
    const g = s.g, held = g.alive.filter((id) => !g.sold[id]);
    for (const id of held) g.sold[id] = { p: g.path[beat(s)], at: s.t };   // the bell sells whatever is left
    g.line = dearest(s).map((x) => x.id);
    s.phase = 'closed';
    note(s, 'closed', held.length);
  }

  /* ---- push the chart: tap on green, stop on red. Teams, scored per person ---- */
  function openHuddle(s, rng) {
    const g = s.g, on = (id) => guest(s, id).phone === 'on', n = Math.max(2, Math.min(TEAMS, Math.floor(g.alive.length / 3)));
    g.team = {}; g.crew = Array(n).fill(0);
    [...shuffle(g.alive.filter(on), rng), ...shuffle(g.alive.filter((id) => !on(id)), rng)].forEach((id, i) => { g.team[id] = i % n; if (on(id)) g.crew[i % n]++; });
    g.endsAt = s.t + TIME.huddle; s.phase = 'huddle';
  }
  function openRush(s, rng) {
    const g = s.g, n = g.crew.length;
    let t = spread(rng, 4000, 6000), trick = false;
    g.lights = [{ at: 0, c: 'go' }];
    while (t < TIME.rush - 2500) {                                // after amber comes red, or now and then green again
      g.lights.push({ at: t, c: 'wait' }); t += spread(rng, 700, 1300);
      trick = !trick && g.lights.length > 3 && rng() < 0.35;
      if (!trick) { g.lights.push({ at: t, c: 'stop' }); t += spread(rng, 2200, 3600); }
      g.lights.push({ at: t, c: 'go' }); t += spread(rng, 2600, 5200);
    }
    Object.assign(g, { endsAt: null, rushAt: s.t, sum: Array(n).fill(0), trail: Array.from({ length: n }, () => [0]), taps: {}, slips: {}, last: null, beat: {} });
    s.phase = 'rush';
  }
  const lamp = (s) => { const t = s.t - s.g.rushAt; let i = 0; while (i + 1 < s.g.lights.length && s.g.lights[i + 1].at <= t) i++; return { i, c: s.g.lights[i].c, since: t - s.g.lights[i].at }; };
  const twice = (s) => s.t - s.g.rushAt >= TIME.rush - TIME.twice;
  const each = (s, k) => s.g.sum[k] / Math.max(0.5, s.g.crew[k]);  // per person, so a smaller team is no worse off
  /* `lamp` is the light the phone was showing and `late` how long it had shown it, so that nobody pays for a slow signal */
  function tap(s, id, a) {
    const g = s.g, k = g.team[id], real = lamp(s), old = Number.isInteger(a.lamp) && a.lamp === real.i - 1, now = Number.isInteger(a.lamp) && a.lamp <= real.i ? (old ? { i: a.lamp, c: g.lights[a.lamp].c, since: +a.late || 0 } : { i: real.i, c: real.c, since: a.lamp === real.i ? +a.late || 0 : 0 }) : real, times = Math.min(FAST, Math.max(1, Math.floor(a.n) || 1)), sec = Math.floor((s.t - g.rushAt) / 1000), b = g.beat[id] || (g.beat[id] = { sec: -1, n: 0, slip: -1 }), by = twice(s) ? 2 : 1;
    if (now.c === 'stop') {
      if (now.since < TIME.grace || b.slip === now.i) return;      // a slow signal is forgiven, and one red costs one slip
      b.slip = now.i; g.slips[id] = (g.slips[id] || 0) + 1; g.sum[k] = Math.max(0, g.sum[k] - SLIP * by);
      return;
    }
    if (b.sec !== sec) { b.sec = sec; b.n = 0; }
    if (old && real.c === 'stop' && real.since > 1500) return;     // far too late to have been tapped on green
    const more = Math.min(times, FAST - b.n);
    if (more <= 0) return;
    b.n += more; g.taps[id] = (g.taps[id] || 0) + more; g.sum[k] += by * more;
  }
  function endRush(s, rng) {
    const g = s.g, on = g.alive.filter((id) => guest(s, id).phone === 'on'), pushed = (id) => g.taps[id] || 0;
    // whoever has no phone takes the slips of someone in the same team who played, so having none is neither better nor worse
    for (const id of g.alive) if (!on.includes(id)) { const mates = on.filter((x) => g.team[x] === g.team[id] && pushed(x)), m = mates.length && mates[Math.floor(rng() * mates.length)]; g.auto[id] = true; g.slips[id] = m ? g.slips[m] || 0 : 0; g.taps[id] = m ? pushed(m) : 0; }
    const rows = g.crew.map((_, k) => { const all = g.alive.filter((id) => g.team[id] === k), fair = all.reduce((a, id) => a + pushed(id), 0) / all.length / 2; return { k, n: each(s, k), all: shuffle(all, rng).sort((a, b) => (pushed(a) < fair) - (pushed(b) < fair) || (g.slips[a] || 0) - (g.slips[b] || 0)) }; });
    const rank = shuffle(rows, rng).sort((a, b) => b.n - a.n);
    g.line = rank.flatMap((r) => r.all); g.alive = rank[0].all; g.last = g.alive.length; g.first = rank[0].k;
    s.phase = 'rushed';
    note(s, 'rushed', Object.values(g.slips).reduce((a, n) => a + n, 0));
  }
  /* a phone that drops out, or comes back, counts only for the time it was there */
  function crewTime(s, id, way) { const g = s.g; if (s.phase === 'huddle') g.crew[g.team[id]] += way; if (s.phase === 'rush') g.crew[g.team[id]] += way * (1 - (s.t - g.rushAt) / TIME.rush); }

  /* ---- the nearest guess wins ---- */
  const nearest = (s, n) => Object.entries(s.g.guess).map(([id, x]) => ({ id: +id, n: x.n, at: x.at })).sort((a, b) => Math.abs(a.n - n) - Math.abs(b.n - n) || a.at - b.at || a.id - b.id);
  function lockGuess(s, rng) {
    const g = s.g, sent = Object.values(g.guess).map((x) => x.n);
    // nothing sent: the board guesses near someone else's guess, never near the answer
    for (const id of g.alive) if (!g.guess[id]) { g.guess[id] = { n: Math.round((sent.length ? sent[Math.floor(rng() * sent.length)] : spread(rng, 1, 1000)) * spread(rng, 0.8, 1.2)), at: s.t }; g.auto[id] = true; }
    g.goal = s.quiz.answer; g.line = nearest(s, g.goal).map((x) => x.id);
    g.endsAt = null; s.phase = 'locked';
    note(s, 'locked', Object.keys(g.auto).length);
  }
  const rolled = (s) => Math.round(s.g.goal * (1 - (1 - Math.min(1, (s.t - s.g.rollAt) / TIME.roll)) ** 3));

  /* ---- the balloon ---- */
  function openBalloon(s) { Object.assign(s.g, { hold: {}, rel: [], skip: [], autoAt: {}, endsAt: s.t + TIME.ready }); s.phase = 'ready'; }
  function blow(s, rng) {
    const g = s.g, off = (id) => guest(s, id).phone !== 'on';
    if (!g.alive.some((id) => g.hold[id] || off(id))) { g.endsAt = s.t + TIME.ready; return; }   // not one hand on it: count again
    g.skip = g.alive.filter((id) => !g.hold[id] && !off(id));       // had a phone and did not hold in time: gives up this round
    g.alive = g.alive.filter((id) => !g.skip.includes(id));
    g.endsAt = null; g.blowAt = s.t;
    g.popAt = s.t + TIME.popMin + Math.floor(rng() * (TIME.popMax - TIME.popMin));
    // whoever has no phone, or lost the signal, is played by the board
    for (const id of g.alive) if (!g.hold[id]) { g.hold[id] = true; g.auto[id] = true; g.autoAt[id] = s.t + TIME.popMin + Math.floor(rng() * (TIME.popMax - TIME.popMin)); }
    s.phase = 'blow';
    note(s, 'blow', Object.keys(g.auto).length, g.skip.length);
  }
  function letGo(s, id, at) { const g = s.g; delete g.hold[id]; g.rel.push({ id, at }); }
  function endBalloon(s, rng, popped) {
    const g = s.g, still = g.alive.filter((id) => g.hold[id]);
    g.popped = still; g.burst = popped; g.took = s.t - g.blowAt;
    g.line = [...g.rel.slice().sort((a, b) => b.at - a.at || g.rel.indexOf(b) - g.rel.indexOf(a)).map((x) => x.id), ...shuffle(still, rng), ...shuffle(g.skip, rng)];   // those who gave up come last, only so that no prize is left over
    s.phase = 'popped';
    note(s, 'popped', Math.round((s.t - g.blowAt) / 1000), still.length);
  }

  /* ---- winners ---- */
  function openWinners(s, rng) {
    const g = s.g, n = need(s), round = s.rounds[s.r];
    if (!g.line) g.line = shuffle(g.pool, rng);
    const sure = g.last != null ? g.last : g.rel ? g.rel.length : g.pool.length;
    const who = shuffle(g.line.slice(0, n).map((id, i) => ({ id, extra: i >= sure })), rng);
    g.winners = who.map((w, i) => ({ id: w.id, prize: i, extra: w.extra, new: false }));
    g.next = n;
    g.shown = round.slow ? 0 : n;
    s.phase = 'winners';
    note(s, 'winners', n);
  }
  function substitute(s) { const g = s.g; while (g.next < g.line.length) { const id = g.line[g.next++]; if (guest(s, id).here) return id; } return null; }
  function settle(s) {
    const g = s.g;
    for (const w of g.winners) if (g.answers[w.id] === true) {
      const id = substitute(s);
      if (id == null) continue;                                    // nobody left to take it: the prize stays
      g.swaps.push({ from: w.id, to: id, prize: w.prize });
      note(s, 'risked', guest(s, w.id).name, guest(s, id).name);
      w.id = id; w.new = true; w.extra = false;
    }
    for (const w of g.winners) guest(s, w.id).won = { r: s.r, prize: w.prize };
    g.endsAt = null;
    s.phase = 'settled';
  }

  const lastRound = (s) => s.r === s.rounds.length - 1;

  /* What the host's one main button does now. Null means wait. */
  function step(s) {
    const g = s.g;
    switch (s.phase) {
      case 'lobby': return 'round';
      case 'intro': return { balloon: 'ready', sell: 'bell', guess: 'ask', rush: 'huddle' }[s.rounds[s.r].game] || 'pick';
      case 'pick': case 'guess': return 'lock';
      case 'locked': return { minority: 'reveal', bulls: 'run', guess: 'roll' }[s.rounds[s.r].game] || 'close';
      case 'closed': case 'answer': return 'winners';
      case 'rushed': return cutTotal(s) ? 'cut' : 'winners';
      case 'reveal': return !g.line ? 'pick' : cutTotal(s) ? 'cut' : 'winners';
      case 'closing': return g.closed < DOORS - 1 ? 'close' : cutTotal(s) ? 'cut' : 'winners';
      case 'cut': return g.cut < cutTotal(s) ? null : 'winners';
      case 'ready': return g.alive.every((id) => g.hold[id] || guest(s, id).phone !== 'on') ? 'blow' : null;   // never cut the count short on someone
      case 'popped': return 'winners';
      case 'winners': return g.shown < g.winners.length ? 'open' : s.risk && !lastRound(s) ? 'offer' : 'settle';
      case 'offer': return 'settle';
      case 'settled': return lastRound(s) ? 'end' : 'round';
      default: return null;
    }
  }
  function next(s, rng, questions) {
    const g = s.g, todo = step(s);
    if (!todo || s.paused) return false;
    if (todo === 'round') openRound(s);
    else if (['pick', 'ready', 'bell', 'ask', 'huddle'].includes(todo) && g.pool.length <= s.rounds[s.r].prizes.length) openWinners(s, rng);   // a prize for everyone left
    else if (todo === 'pick') openPick(s, rng, questions);
    else if (todo === 'lock') lock(s, rng);
    else if (todo === 'bell') { s.phase = 'bell'; g.endsAt = s.t + TIME.bell; }
    else if (todo === 'huddle') openHuddle(s, rng);
    else if (todo === 'ask') { Object.assign(g, { guess: {}, endsAt: s.t + TIME.guess }); s.phase = 'guess'; }
    else if (todo === 'run') { s.phase = 'run'; g.runAt = s.t; }
    else if (todo === 'roll') { s.phase = 'roll'; g.rollAt = s.t; }
    else if (todo === 'reveal') reveal(s);
    else if (todo === 'close') { g.closed++; s.phase = 'closing'; }
    else if (todo === 'cut') { s.phase = 'cut'; g.cutAt = s.t; }
    else if (todo === 'ready') openBalloon(s);
    else if (todo === 'blow') blow(s, rng);
    else if (todo === 'winners') openWinners(s, rng);
    else if (todo === 'open') g.shown++;
    else if (todo === 'offer') { s.phase = 'offer'; g.endsAt = s.t + TIME.offer; }
    else if (todo === 'settle') settle(s);
    else if (todo === 'end') s.phase = 'end';
    return true;
  }

  /* a: { type, id, ... }. Returns false when the action is not allowed now. */
  function act(s, a, rng, questions) {
    const g = s.g, p = a.id != null ? guest(s, a.id) : null, live = g && !s.paused;
    switch (a.type) {
      case 'next': return next(s, rng, questions);
      case 'pause': if (s.phase === 'lobby' || s.phase === 'end') return false; s.paused = !s.paused; return true;
      case 'more': if (!g || !g.endsAt) return false; g.endsAt += TIME.more; return true;
      case 'risk': s.risk = !!a.on; return true;
      case 'mode': s.phones = !!a.phones; return true;            // no big screen: every phone shows the game. It may change at any time
      case 'game': if (a.round <= s.r || !GAMES.includes(a.game)) return false; s.rounds[a.round].game = a.game; return true;
      case 'add': { const name = String(a.name || '').trim().slice(0, 40); if (!name) return false; s.guests.push({ id: Math.max(0, ...s.guests.map((x) => x.id)) + 1, name, here: true, phone: 'none', won: null, got: false }); note(s, 'added', name); return true; }
      case 'here': if (!p || p.won) return false; p.here = !!a.on; note(s, a.on ? 'arrived' : 'left', p.name); return true;
      case 'phone': if (!p) return false; if (g && g.team && p.id in g.team && (p.phone === 'on') !== (a.on === 'on')) crewTime(s, p.id, a.on === 'on' ? 1 : -1); p.phone = a.on; if (a.on !== 'on' && s.phase === 'blow' && g.hold[p.id] && !g.auto[p.id]) letGo(s, p.id, s.t); return true;
      case 'got': if (!p || !p.won) return false; p.got = !!a.on; return true;
      case 'pick':
        if (!live || s.phase !== 'pick' || !g.alive.includes(a.id) || !(Number.isInteger(a.choice) && a.choice >= 0 && a.choice < choices(s))) return false;
        g.picks[a.id] = a.choice; return true;
      case 'tap': if (!live || s.phase !== 'rush' || !(a.id in g.team) || p.phone !== 'on') return false; tap(s, a.id, a); return true;
      case 'sell':
        if (!live || s.phase !== 'trade' || !g.alive.includes(a.id) || g.sold[a.id]) return false;
        sell(s, a.id, a.beat);
        if (g.alive.every((id) => g.sold[id])) endTrade(s);
        return true;
      case 'guess': { const n = plain(a.n); if (!live || s.phase !== 'guess' || !g.alive.includes(a.id) || n == null || a.n === '') return false; g.guess[a.id] = { n, at: s.t }; return true; }
      case 'quiz': {                                              // the question may change until it is on the screen
        const n = plain(a.answer), asked = g && s.rounds[s.r].game === 'guess' && !['intro', 'end'].includes(s.phase);
        if (asked || n == null || a.answer === '') return false;
        s.quiz = { ask: String(a.ask || '').trim().slice(0, 120), unit: String(a.unit || '').trim().slice(0, 24), answer: n }; return true;
      }
      case 'hold': if (!live || s.phase !== 'ready' || !g.alive.includes(a.id)) return false; g.hold[a.id] = true; return true;
      case 'release':
        if (!live || !g.hold || !g.hold[a.id]) return false;
        if (s.phase === 'ready') { delete g.hold[a.id]; return true; }
        if (s.phase !== 'blow' || g.auto[a.id]) return false;
        letGo(s, a.id, s.t);
        if (!g.alive.some((id) => g.hold[id])) endBalloon(s, rng, false);
        return true;
      case 'answer': if (!live || s.phase !== 'offer' || !g.winners.some((w) => w.id === a.id)) return false; g.answers[a.id] = !!a.risk; return true;
      case 'redraw': {
        if (!live || !['winners', 'offer', 'settled'].includes(s.phase)) return false;
        const w = g.winners.find((x) => x.id === a.id);
        if (!w || (p.got && p.won)) return false;
        const id = substitute(s);
        if (id == null) return false;
        p.here = false; p.won = null; delete g.answers[a.id];
        w.id = id; w.new = true; w.extra = false;
        if (s.phase === 'settled') guest(s, id).won = { r: s.r, prize: w.prize };
        note(s, 'redraw', p.name, guest(s, id).name);
        return true;
      }
      default: return false;
    }
  }

  function tick(s, ms, rng) {
    if (s.paused) return;
    s.t += ms;
    const g = s.g;
    if ((s.phase === 'pick' || s.phase === 'guess') && s.t >= g.endsAt) lock(s, rng);
    else if (s.phase === 'run' && s.t - g.runAt >= TIME.run) reveal(s);
    else if (s.phase === 'huddle' && s.t >= g.endsAt) openRush(s, rng);
    else if (s.phase === 'rush') {
      const i = Math.min(TIME.rush, s.t - g.rushAt) / BEAT.rush;
      while (g.trail[0].length <= i) g.trail.forEach((x, k) => x.push(Math.round(each(s, k) * 10) / 10));
      if (s.t - g.rushAt >= TIME.rush) endRush(s, rng);
    } else if (s.phase === 'bell' && s.t >= g.endsAt) openTrade(s, rng);
    else if (s.phase === 'trade') {
      for (const id of g.alive) if (!g.sold[id] && g.autoAt[id] <= s.t) sell(s, id);
      if (s.t - g.openAt >= TIME.trade || g.alive.every((id) => g.sold[id])) endTrade(s);
    } else if (s.phase === 'roll' && s.t - g.rollAt >= TIME.roll) s.phase = 'answer';
    else if (s.phase === 'ready' && s.t >= g.endsAt) blow(s, rng);
    else if (s.phase === 'offer' && s.t >= g.endsAt) settle(s);
    else if (s.phase === 'cut') g.cut = Math.min(cutTotal(s), Math.floor((s.t - g.cutAt) / TIME.cut));
    else if (s.phase === 'blow') {
      const due = Object.keys(g.autoAt).map(Number).filter((id) => g.hold[id] && g.autoAt[id] <= s.t && g.autoAt[id] < g.popAt).sort((a, b) => g.autoAt[a] - g.autoAt[b]);
      for (const id of due) letGo(s, id, g.autoAt[id]);
      if (s.t >= g.popAt) endBalloon(s, rng, true);
      else if (!g.alive.some((id) => g.hold[id])) endBalloon(s, rng, false);
    }
  }

  /* Everything the big screen and the phones may know. Nothing here hints at a saved result. */
  function view(s) {
    const g = s.g, round = s.rounds[s.r], v = { phase: s.phase, paused: s.paused, r: s.r, rounds: s.rounds.length, here: s.guests.filter((p) => p.here).length, names: {} };
    for (const p of s.guests) if (p.here || p.won) v.names[p.id] = p.name;
    if (s.phase === 'lobby') return Object.assign(v, { pool: waiting(s) });
    v.taken = s.guests.filter((p) => p.won && (s.phase === 'end' || p.won.r < s.r || s.phase === 'settled')).map((p) => ({ id: p.id, r: p.won.r, prize: s.rounds[p.won.r].prizes[p.won.prize] }));
    if (s.phase === 'end') return v;
    Object.assign(v, { game: round.game, prizes: round.prizes, n: need(s), last: lastRound(s), slow: round.slow, pool: g.pool, alive: g.alive, left: g.endsAt ? Math.max(0, g.endsAt - s.t) : null, q: round.game === 'minority' ? g.q : null });
    const shut = ['closing', 'cut'].includes(s.phase);
    if (round.game === 'bulls') {
      v.stock = s.seen;
      if (s.phase === 'run') Object.assign(v, { picks: { ...g.picks }, chart: g.path.slice(0, Math.floor((s.t - g.runAt) / BEAT.run) + 1), beats: TIME.run / BEAT.run });
      if (s.phase === 'reveal') Object.assign(v, { chart: g.path, beats: TIME.run / BEAT.run });
    }
    if (round.game === 'rush' && ['huddle', 'rush', 'rushed'].includes(s.phase)) {
      v.team = { ...g.team }; v.teams = g.crew.length;
      if (s.phase !== 'huddle') {
        const now = lamp(s), slip = Array(v.teams).fill(0);
        for (const [id, n] of Object.entries(g.slips)) slip[g.team[id]] += n;
        Object.assign(v, { trail: g.trail, beats: TIME.rush / BEAT.rush, slip, score: g.crew.map((_, k) => Math.round(each(s, k))) });
        if (s.phase === 'rush') Object.assign(v, { light: now.c, lamp: now.i, twice: twice(s), left: Math.max(0, g.rushAt + TIME.rush - s.t), slipped: g.alive.filter((id) => now.c === 'stop' && g.beat[id] && g.beat[id].slip === now.i) });
        else v.first = g.first;
      }
    }
    if (round.game === 'sell' && ['bell', 'trade', 'closed'].includes(s.phase)) {
      const on = s.phase !== 'bell', list = on ? dearest(s) : [];
      Object.assign(v, { beats: TIME.trade / BEAT.trade, chart: !on ? [10] : s.phase === 'trade' ? g.path.slice(0, beat(s) + 1) : g.path, opened: g.openAt, sales: list, board: list.slice(0, need(s)) });
      if (s.phase === 'trade') v.left = Math.max(0, g.openAt + TIME.trade - s.t);
    }
    if (round.game === 'guess' && ['guess', 'locked', 'roll', 'answer'].includes(s.phase)) {
      Object.assign(v, { ask: s.quiz.ask, unit: s.quiz.unit, done: Object.keys(g.guess).map(Number) });
      if (s.phase === 'roll') Object.assign(v, { count: rolled(s), board: nearest(s, rolled(s)).slice(0, need(s)) });
      if (s.phase === 'answer') Object.assign(v, { count: g.goal, board: nearest(s, g.goal).slice(0, need(s)) });
    }
    if (round.game === 'lift' && ['pick', 'locked', 'closing', 'cut'].includes(s.phase)) {   // nobody sees a crowd before its lift opens
      v.shut = shut ? g.order.slice(0, g.closed) : [];
      const open = v.shut.length === DOORS - 1 ? g.order : v.shut;
      v.picks = Object.fromEntries(Object.entries(g.picks).filter(([, d]) => open.includes(d)));
      v.done = g.alive.filter((id) => g.picks[id] != null);
      if (shut) v.alive = g.alive.filter((id) => !v.shut.includes(g.picks[id]));
    }
    if (round.game === 'minority' || round.game === 'bulls') {
      v.done = g.alive.filter((id) => g.picks[id] != null);
      if (s.phase === 'reveal') Object.assign(v, { picks: { ...g.picks }, stay: g.res.stay, tie: !!g.res.tie });
    }
    if (round.game === 'doors' && ['pick', 'locked', 'closing', 'cut'].includes(s.phase)) {
      v.picks = { ...g.picks };
      v.shut = shut ? g.order.slice(0, g.closed) : [];
      if (shut) v.alive = g.alive.filter((id) => !v.shut.includes(g.picks[id]));
    }
    if (s.phase === 'cut') {
      const out = g.line.slice(need(s), g.last).reverse().slice(0, g.cut);
      Object.assign(v, { final: v.alive, out, alive: v.alive.filter((id) => !out.includes(id)), cutDone: g.cut >= cutTotal(s) });
    }
    if (['ready', 'blow', 'popped'].includes(s.phase)) {
      v.holding = g.alive.filter((id) => g.hold[id]); v.skipped = g.skip;
      if (s.phase === 'blow') v.blown = s.t - g.blowAt;
      if (s.phase === 'popped') Object.assign(v, { holding: [], popped: g.popped, burst: g.burst, took: g.took });
      v.lead = g.rel.slice(-need(s)).map((x) => x.id);
      v.released = g.rel.map((x) => x.id);
    }
    if (['winners', 'offer', 'settled'].includes(s.phase)) {
      v.winners = g.winners.map((w, i) => ({ id: w.id, prize: i < g.shown ? round.prizes[w.prize] : null, extra: w.extra, new: w.new, risk: s.phase === 'offer' ? g.answers[w.id] : undefined }));
      v.swaps = s.phase === 'settled' ? g.swaps.map((x) => ({ from: x.from, to: x.to, prize: round.prizes[x.prize] })) : [];
      v.alive = g.winners.map((w) => w.id);
    }
    return v;
  }

  /* The stage on every phone when there is no big screen: the public view, cut down to what a phone draws, because it goes to everyone many times a second. */
  const SHOW = ['phase', 'paused', 'r', 'rounds', 'here', 'game', 'n', 'last', 'slow', 'q', 'ask', 'unit', 'stay', 'tie', 'cutDone', 'final', 'out', 'light', 'lamp', 'twice', 'score', 'slip', 'first', 'teams', 'beats', 'chart', 'board', 'count', 'winners', 'swaps'];
  function show(v) {
    const o = {}, p = v.phase, also = { lobby: ['pool'], intro: ['prizes'], reveal: ['pool', 'picks', 'alive'], huddle: ['pool', 'team'], rushed: ['trail'], end: ['taken'] }[p] || [];
    for (const k of SHOW.concat(also)) if (v[k] !== undefined) o[k] = v[k];
    if (v.alive) o.in = v.alive.length;
    if (v.done) o.acted = v.done.length;
    if (v.slipped) o.slipped = v.slipped.length;
    if (v.sales) { o.sold = v.sales.length; o.dots = v.sales.map((x) => [spotOf(v, x.at), x.n]); }
    return o;
  }
  const spotOf = (v, at) => Math.max(0, Math.min(v.beats, Math.round((at - v.opened) / BEAT.trade)));

  /* All that one phone needs. Lists hold that guest or nobody, so a phone never learns about the others. */
  function mine(s, id, v = view(s)) {
    const p = guest(s, id), g = s.g; if (!p) return null;
    const me = (list) => (list && list.includes(id) ? [id] : []), win = v.winners && v.winners.find((x) => x.id === id), won = v.taken && v.taken.find((x) => x.id === id), has = (k) => (g && g[k] && g[k][id] != null ? g[k][id] : null);
    const own = { alive: me(v.alive), skipped: me(v.skipped), slipped: me(v.slipped) };
    for (const k of ['phase', 'paused', 'r', 'game', 'last', 'left', 'q', 'stock', 'ask', 'unit', 'stay', 'cutDone', 'light', 'lamp']) if (v[k] !== undefined) own[k] = v[k];
    if (v.winners) own.winners = true;
    if (v.team) own.team = { [id]: v.team[id] };
    if (v.phase === 'trade') { own.price = v.chart[v.chart.length - 1]; own.beat = v.chart.length - 1; }
    if (v.blown != null) own.risky = v.blown >= TIME.popMin;
    if (s.phones) Object.assign(own, { rank: v.sales ? v.sales.findIndex((x) => x.id === id) + 1 : 0 });
    const sale = has('sold');
    return { id, phones: !!s.phones, p: { name: p.name, here: p.here, phone: p.phone }, v: own, end: g ? g.endsAt || null : null, won: won ? won.prize : null, w: win ? { prize: win.prize, risk: win.risk } : null, pool: !!g && g.pool.includes(id), pick: has('picks'), auto: !!has('auto'), hold: !!has('hold'),
      rel: me(v.released).length > 0, lead: me(v.lead).length > 0, risked: !!v.swaps && v.swaps.some((x) => x.from === id), sale: sale && s.phones && v.opened != null ? { ...sale, i: spotOf(v, sale.at) } : sale, rank: own.rank || 0, guess: has('guess'), top: !!v.board && v.board.some((x) => x.id === id), hits: v.phase === 'rush' ? [has('taps') || 0, has('slips') || 0] : null };
  }

  /* All that the host's desk needs, without anything that is settled but not shown yet. */
  function desk(s) {
    const v = view(s), g = s.g && Object.fromEntries(['pool', 'picks', 'answers', 'hold', 'sold', 'guess', 'endsAt'].filter((k) => s.g[k] !== undefined).map((k) => [k, s.g[k]]));
    delete v.chart; delete v.trail;
    return { r: s.r, t: s.t, phase: s.phase, paused: s.paused, risk: s.risk, phones: !!s.phones, quiz: s.quiz, rounds: s.rounds, guests: s.guests, log: s.log, g, view: v, todo: step(s) };
  }

  root.Engine = { VERSION, LIVE, show, mine, desk, create, act, tick, view, step, waiting, guest, choices, shuffle, DOORS, TIME, GAMES };
})(globalThis);
