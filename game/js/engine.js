/* The rules of the lucky draw games. No DOM and no clock of its own, so a server or Node can run it.
   The state is plain JSON. `act` changes it, `tick` moves time, `view` is all that guests may see. */
(function (root) {
  'use strict';
  const DOORS = 4;
  const TIME = { pick: 20000, ready: 10000, offer: 10000, cut: 650, more: 10000, popMin: 10000, popMax: 35000 };
  const GAMES = ['minority', 'balloon', 'doors'];

  const shuffle = (list, rng) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const guest = (s, id) => s.guests.find((p) => p.id === id);
  const note = (s, key, ...args) => { s.log.push({ t: s.t, r: s.r, key, args }); };

  function create({ guests, rounds, risk }) {
    return {
      v: 1, t: 0, paused: false, phase: 'lobby', r: -1, risk: risk !== false, asked: [], log: [], g: null,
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
    s.phase = 'pick';
  }
  const choices = (s) => (s.rounds[s.r].game === 'doors' ? DOORS : 2);

  /* The whole result is settled and saved here, before anything is shown. */
  function lock(s, rng) {
    const g = s.g, n = need(s), k = choices(s);
    for (const id of g.alive) if (g.picks[id] == null) { g.picks[id] = Math.floor(rng() * k); g.auto[id] = true; }
    const sides = Array.from({ length: k }, (_, i) => g.alive.filter((id) => g.picks[id] === i));
    if (k === 2) {
      const [a, b] = sides.map((x) => x.length);
      if (!a || !b) g.res = { stay: null };                       // everyone agreed: nobody is out, ask again
      else {
        const stay = a === b ? Math.floor(rng() * 2) : a < b ? 0 : 1;
        g.res = { stay, tie: a === b };
        if (sides[stay].length <= 2 * n) { g.line = [...shuffle(sides[stay], rng), ...shuffle(sides[1 - stay], rng), ...g.gone.flatMap((x) => shuffle(x, rng))]; g.last = sides[stay].length; }   // few enough: lights out decides the rest
      }
    } else {
      // every door with someone behind it is equally likely to be the last one; empty doors shut first
      const full = shuffle(sides.map((_, i) => i).filter((i) => sides[i].length), rng);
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
      case 'intro': return s.rounds[s.r].game === 'balloon' ? 'ready' : 'pick';
      case 'pick': return 'lock';
      case 'locked': return s.rounds[s.r].game === 'doors' ? 'close' : 'reveal';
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
    else if ((todo === 'pick' || todo === 'ready') && g.pool.length <= s.rounds[s.r].prizes.length) openWinners(s, rng);   // a prize for everyone left
    else if (todo === 'pick') openPick(s, rng, questions);
    else if (todo === 'lock') lock(s, rng);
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
      case 'game': if (a.round <= s.r || !GAMES.includes(a.game)) return false; s.rounds[a.round].game = a.game; return true;
      case 'add': { const name = String(a.name || '').trim().slice(0, 40); if (!name) return false; s.guests.push({ id: Math.max(0, ...s.guests.map((x) => x.id)) + 1, name, here: true, phone: 'none', won: null, got: false }); note(s, 'added', name); return true; }
      case 'here': if (!p || p.won) return false; p.here = !!a.on; note(s, a.on ? 'arrived' : 'left', p.name); return true;
      case 'phone': if (!p) return false; p.phone = a.on; if (a.on !== 'on' && s.phase === 'blow' && g.hold[p.id] && !g.auto[p.id]) letGo(s, p.id, s.t); return true;
      case 'got': if (!p || !p.won) return false; p.got = !!a.on; return true;
      case 'pick':
        if (!live || s.phase !== 'pick' || !g.alive.includes(a.id) || !(Number.isInteger(a.choice) && a.choice >= 0 && a.choice < choices(s))) return false;
        g.picks[a.id] = a.choice; return true;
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
    if (s.phase === 'pick' && s.t >= g.endsAt) lock(s, rng);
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
    if (round.game === 'minority') {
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

  root.Engine = { create, act, tick, view, step, waiting, guest, choices, shuffle, DOORS, TIME, GAMES };
})(globalThis);
