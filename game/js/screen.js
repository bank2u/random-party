/* The big screen: a 1920 x 1080 picture, scaled to fit. Every guest is one character that walks from scene to scene. */
(function (root) {
  'use strict';
  const { t, two, side: label, gate, stock, num, baht, team } = new Proxy({}, { get: (_, k) => (...a) => root.Text[k](...a) });
  const TEAM = ['#ffd23f', '#8fc8f4', '#ffb3c7', '#ffffff'];   // never red or green: those are the lights
  const DOOR = ['#ff6b4a', '#ffd23f', '#58cfae', '#8fc8f4'];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const pen = document.createElement('canvas').getContext('2d');
  const fit = (text, size, width, weight) => { pen.font = `${weight || 700} 100px Mitr, Tahoma, sans-serif`; return Math.floor(Math.min(size, (width / pen.measureText(text).width) * 98)); };
  /* the paper every page stands on, so a phone and the big screen are the same colour in the same moment */
  const ground = (v) => (['lobby', 'end'].includes(v.phase) ? 'red' : v.winners ? 'win' : ['cut', 'rushed'].includes(v.phase) || (v.game === 'minority' && v.phase !== 'intro') ? 'ink' : { minority: 'red', sell: 'sky', rush: 'leaf', guess: 'pink' }[v.game] || 'ink');
  let el, art, scene, host, key = '', was = {}, tokens = new Map(), mine = 0, W = 116, H = 150;

  function attach(node) {
    host = node;
    host.innerHTML = '<div class="screen"><div class="scene"></div><div class="folk"></div><div class="over"></div><canvas class="paper" aria-hidden="true"></canvas></div>';
    el = host.firstChild; scene = el.children[0]; art = el.children[1];
    root.Fx.attach(el.querySelector('canvas'));
    new ResizeObserver(size).observe(host); size();
  }
  function size() {
    const k = Math.min(host.clientWidth / 1920, host.clientHeight / 1080) || 0.1;
    el.style.transform = `translate(${(host.clientWidth - 1920 * k) / 2}px,${(host.clientHeight - 1080 * k) / 2}px) scale(${k})`;
  }

  /* ---- places for characters: { x, y, s, mood, cls }. x and y are the middle of the feet. ---- */
  function grid(ids, box, max, extra) {
    const out = {}, n = ids.length;
    if (!n) return out;
    let s = max, cols = 1;
    for (; s > 0.3; s -= 0.02) { cols = Math.max(1, Math.floor(box.w / (W * s))); if (Math.ceil(n / cols) * H * s <= box.h) break; }
    let rows = Math.ceil(n / cols); cols = Math.ceil(n / rows);
    const gapX = Math.min(box.w / cols, W * s * 1.35), gapY = Math.min(box.h / rows, H * s * 1.25), top = box.end ? box.y + box.h - rows * gapY : box.y + (box.h - rows * gapY) / 2;
    ids.forEach((id, i) => {
      const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols;
      out[id] = Object.assign({ x: box.x + box.w / 2 + ((i % cols) - (inRow - 1) / 2) * gapX, y: top + (r + 1) * gapY - 6, s }, extra);
    });
    return out;
  }
  const crowd = (ids, extra) => grid(ids, { x: 50, y: 800, w: 1820, h: 260 }, 0.72, extra);

  function place(v) {
    const all = {}, put = (o) => Object.assign(all, o), has = (list, id) => list && list.includes(id);
    if (v.phase === 'lobby') put(grid(v.pool, { x: 60, y: 330, w: 1800, h: 720 }, 1.15));
    else if (v.phase === 'intro') put(crowd(v.alive));
    else if ((['minority', 'bulls'].includes(v.game) && ['pick', 'locked'].includes(v.phase)) || (v.game === 'guess' && ['guess', 'locked'].includes(v.phase))) for (const [id, p] of Object.entries(crowd(v.alive))) all[id] = { ...p, mood: v.phase === 'locked' ? 'nervous' : has(v.done, +id) ? 'happy' : 'idle' };
    else if (v.phase === 'reveal') [0, 1].forEach((side) => put(grid(v.pool.filter((id) => v.picks[id] === side && (v.stay == null ? true : has(v.alive, id) || side !== v.stay)), { x: side ? 990 : 70, y: 480, w: 860, h: 560 }, 1.1, v.stay == null ? { cls: 'inky' } : side === v.stay ? { mood: 'happy', cls: 'inky' } : { mood: 'out', cls: 'gone' })));
    else if (v.team) {
      const gap = 1840 / v.teams, big = v.phase === 'huddle', won = v.phase === 'rushed';
      for (let k = 0; k < v.teams; k++) put(grid(v.pool.filter((id) => v.team[id] === k), big ? { x: 50 + k * gap, y: 330, w: gap - 30, h: 700 } : { x: 50 + k * gap, y: 806, w: gap - 30, h: 256 }, big ? 1.1 : 0.66, won ? (k === v.first ? { mood: 'happy' } : { mood: 'out', cls: 'gone' }) : { mood: big ? 'happy' : v.light === 'go' ? 'happy' : 'nervous' }));
      for (const id of v.slipped || []) all[id].mood = 'out', all[id].cls = 'slip';
    } else if (v.phase === 'run') { const up = tip(v) > 0; [0, 1].forEach((side) => put(grid(v.alive.filter((id) => v.picks[id] === side), { x: side ? 990 : 60, y: 800, w: 870, h: 262 }, 0.75, { mood: up === !side ? 'happy' : 'nervous' }))); }
    else if (v.board || v.phase === 'bell') {
      const board = (v.board || []).map((x) => x.id), sold = v.sales && v.phase !== 'bell' ? v.sales.map((x) => x.id) : null, over = v.phase === 'closed' || v.phase === 'answer';
      for (const [id, p] of Object.entries(crowd(v.pool))) all[id] = over || has(sold, +id) ? { ...p, mood: 'out', cls: 'gone' } : { ...p, mood: v.phase === 'bell' ? 'idle' : 'nervous' };
      board.forEach((id, i) => { all[id] = { x: 1440, y: 268 + (i + 1) * ROW + 8, s: 0.56, mood: 'happy', cls: 'bare quick' }; });
    } else if (v.game === 'lift' && ['pick', 'locked', 'closing'].includes(v.phase)) {
      for (const [id, p] of Object.entries(crowd(v.pool.filter((id) => v.picks[id] == null)))) all[id] = { ...p, mood: v.phase !== 'pick' ? 'nervous' : has(v.done, +id) ? 'happy' : 'idle' };
      for (let d = 0; d < 4; d++) put(grid(v.pool.filter((id) => v.picks[id] === d), { x: 86 + d * 450, y: 452, w: 398, h: 308, end: true }, 0.95, has(v.shut, d) ? { mood: 'out', cls: 'gone' } : { mood: 'happy' }));
    } else if (v.game === 'doors' && ['pick', 'locked', 'closing'].includes(v.phase)) {
      put(crowd(v.pool.filter((id) => v.picks[id] == null)));
      for (let d = 0; d < 4; d++) { const shut = has(v.shut, d); put(grid(v.pool.filter((id) => v.picks[id] === d), { x: 86 + d * 450, y: 390, w: 398, h: v.phase === 'pick' ? 370 : 630, end: true }, v.phase === 'pick' ? 0.95 : 1.15, shut ? { cls: 'hide' } : { mood: v.phase === 'pick' ? 'idle' : 'nervous' })); }
    } else if (v.phase === 'cut') for (const [id, p] of Object.entries(grid(v.final, { x: 90, y: 300, w: 1740, h: 740 }, 1.75))) all[id] = has(v.out, +id) ? { ...p, mood: 'out', cls: 'dark' } : { ...p, mood: v.cutDone ? 'happy' : 'nervous' };
    else if (v.holding) {
      const popped = v.phase === 'popped', hold = popped ? v.popped : v.alive.filter((id) => !has(v.released, id)), half = Math.ceil(hold.length / 2);
      put(grid(hold.slice(0, half), { x: 40, y: 190, w: 560, h: 590 }, 1, {})); put(grid(hold.slice(half), { x: 1320, y: 190, w: 560, h: 590 }, 1, {}));
      for (const id of hold) all[id].mood = popped ? 'out' : v.phase === 'ready' ? (has(v.holding, id) ? 'happy' : 'idle') : 'nervous';
      if (v.phase === 'ready') for (const id of hold) if (!has(v.holding, id)) all[id].cls = 'gone';   // lit up once they hold
      put(grid(v.lead, { x: 500, y: 860, w: 920, h: 200 }, 1.1, { mood: 'happy', cls: 'lead' }));
      const rest = [...v.skipped, ...v.released.filter((id) => !has(v.lead, id))];
      put(grid(rest.slice(0, Math.ceil(rest.length / 2)), { x: 40, y: 850, w: 430, h: 210 }, 0.62, { mood: 'out', cls: 'gone' })); put(grid(rest.slice(Math.ceil(rest.length / 2)), { x: 1450, y: 850, w: 430, h: 210 }, 0.62, { mood: 'out', cls: 'gone' }));
    } else if (v.winners) {
      cards(v).forEach((c) => { const w = v.winners[c.i]; all[w.id] = { x: c.x + c.w / 2, y: c.y + c.h * (c.big > 2 ? 0.68 : 0.6), s: c.big, mood: w.risk ? 'nervous' : 'happy', cls: 'star' }; });
    } else if (v.phase === 'end') v.taken.forEach((w, i) => { const c = endSpot(i, v.taken.length); all[w.id] = { x: c.x + 45, y: c.y + 108, s: 0.66, mood: 'happy', cls: 'bare' }; });
    return all;
  }
  function cards(v) {
    const n = v.winners.length, top = n > 5 ? Math.ceil(n / 2) : n, rows = n > top ? 2 : 1, w = rows === 2 ? 420 : Math.min(420, 1780 / n - 20), h = rows === 2 ? 400 : 560;
    return v.winners.map((_, i) => { const r = i < top ? 0 : 1, inRow = r ? n - top : top, c = r ? i - top : i; return { i, w, h, x: 960 + (c - inRow / 2) * (w + 24) + 12, y: (rows === 2 ? 210 : 300) + r * (h + 22), big: rows === 2 ? 1.65 : 2.5 }; });
  }
  const endSpot = (i, n) => { const rows = Math.ceil(n / 5); return { x: 60 + Math.floor(i / rows) * 364, y: 220 + (i % rows) * Math.min(134, 820 / rows) }; };

  function folk(v) {
    const want = place(v);
    for (const [id, name] of Object.entries(v.names)) {
      let k = tokens.get(id);
      const p = want[id];
      if (!k) {
        if (!p) continue;
        const d = document.createElement('div'); d.className = 'who';
        d.innerHTML = `<div class="body"></div><b></b>`;
        d.style.setProperty('--beat', (1.3 + (id * 37 % 60) / 100) + 's'); d.style.setProperty('--off', -(id * 53 % 200) / 100 + 's'); d.style.setProperty('--walk', (id * 29 % 30) / 100 + 's');
        d.style.transform = `translate(${p.x}px,1250px) scale(${p.s})`;
        art.append(d); tokens.set(id, k = { d, sig: '' }); d.offsetWidth;
      }
      const sig = p ? [Math.round(p.x), Math.round(p.y), p.s.toFixed(2), p.mood, p.cls, name].join() : 'none';
      if (sig === k.sig) continue;
      k.sig = sig;
      if (!p) { k.d.className = 'who hide'; continue; }
      const mood = p.mood || 'idle';
      const look = mood + (p.cls === 'star' ? '-full' : '');   // in the crowd only heads; a winner shows from head to foot
      if (k.look !== look) { k.look = look; k.d.firstChild.innerHTML = root.Cast.svg(+id, mood, p.cls === 'star'); }
      if (k.name !== name) { k.name = name; k.d.lastChild.textContent = name; k.d.lastChild.style.fontSize = fit(name, 25, 104, 700) + 'px'; }
      k.d.className = `who ${mood} ${p.cls || ''} ${+id === mine ? 'mine' : ''}`; if (+id === mine) k.d.dataset.you = t('you');
      k.d.style.transform = `translate(${p.x}px,${p.y}px) scale(${p.s})`;
      k.d.style.zIndex = Math.round(p.y / 10) + (p.cls === 'star' ? 200 : 0) + (+id === mine ? 100 : 0);
    }
    for (const [id, k] of tokens) if (!(id in v.names)) { k.d.remove(); tokens.delete(id); }
  }

  /* ---- scenery ---- */
  const secs = (ms) => Math.ceil(ms / 1000);
  const head = (v, title, sub) => `<header><p>${v.r >= 0 ? t('round', v.r + 1, v.rounds) : ''}</p><h1 style="font-size:${fit(title, 96, 1240)}px">${esc(title)}</h1>${sub ? `<h2>${esc(sub)}</h2>` : ''}<i class="clock" hidden></i></header>`;
  const how = (g) => t(g + 'How');

  /* the balloon: a dot at first, most of the hall at the end. Only time drives it, never the saved moment of the pop. */
  const SKIN = 'M2 108 Q-88 60 -86 -18 Q-80 -106 4 -108 Q86 -104 87 -14 Q84 62 2 108Z', PUFF = 1000;
  const grown = (ms) => 0.2 + 1.55 * Math.min(1, ms / 35000) ** 0.75;
  const tint = (ms) => { const x = Math.min(1, ms / 24000); return `hsl(${Math.round(43 - 43 * x)} ${Math.round(100 - 20 * x)}% ${Math.round(62 - 8 * x)}%)`; };
  const orb = (x, y, r, k, w) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#1b1a1e" stroke-width="${w || 7}"/><circle cx="${x + 2}" cy="${y + 1}" r="${k}" fill="#1b1a1e"/>`;
  const ink = (d) => `<path d="${d}" fill="none" stroke="#1b1a1e" stroke-width="7" stroke-linecap="round"/>`;
  const MUG = [orb(-26, -16, 19, 9) + orb(24, -18, 15, 7) + ink('M-15 18 Q0 32 16 17'), orb(-26, -14, 20, 6) + orb(24, -16, 16, 5) + ink('M-14 24 q7 -9 14 0 t14 0'),
    orb(-28, -18, 24, 4) + orb(27, -20, 20, 3) + ink('M-52 -50 L-24 -56 M20 -54 L46 -46') + '<path d="M-17 20 Q0 12 18 19 Q19 50 0 51 Q-17 50 -17 20Z" fill="#1b1a1e"/>'];
  const small = (c, k, mug) => `<svg viewBox="-110 -125 220 260"><g transform="scale(${k})"><path d="M-11 118 L12 119 L4 104 L-5 104Z" fill="${c}" stroke="#1b1a1e" stroke-width="7" stroke-linejoin="round"/><path d="${SKIN}" fill="${c}" stroke="#1b1a1e" stroke-width="${8 / k}"/>${mug}</g></svg>`;
  const beast = (s) => (s ? root.Cast.beast('bear', '#ff8a70', '#fff1cc', 'nervous') : root.Cast.beast('cow', '#58cfae', '#fff1cc', 'happy'));
  const RULES = () => `<ol class="rules"><li>${small(tint(0), 0.5, MUG[0])}<b>${t('ruleHold')}</b></li><li class="good">${small(tint(15000), 0.95, MUG[1])}<b>${t('ruleWin')}</b></li><li class="bad"><svg viewBox="-110 -125 220 260"><path d="M0 -112 L22 -52 L78 -86 L58 -24 L108 2 L54 26 L72 88 L16 58 L-6 116 L-28 56 L-84 80 L-58 22 L-108 -6 L-52 -28 L-74 -88 L-20 -54Z" fill="#ff6b4a" stroke="#1b1a1e" stroke-width="8" stroke-linejoin="round"/></svg><b>${t('ruleLose')}</b></li></ol>`;

  /* ---- the chart: the picture has a fixed scale, so its size never hints at what is coming ---- */
  const ROW = 76, BOX = { run: [1800, 500, -4, 4], sell: [1240, 520, 0, 34] };
  const tip = (v) => v.chart[v.chart.length - 1];
  const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(2) + '%';
  const spot = (v, i, n) => { const [w, h, lo, hi] = BOX[v.game === 'bulls' ? 'run' : 'sell']; return [(i / v.beats) * (w - 90) + 70, h - ((Math.max(lo, Math.min(hi, n)) - lo) / (hi - lo)) * h]; };
  const chart = (v) => {
    const run = v.game === 'bulls', [w, h] = BOX[run ? 'run' : 'sell'], rule = (n, text, dash) => { const y = spot(v, 0, n)[1]; return `<path d="M70 ${y} H${w}" stroke="currentColor" stroke-opacity="${dash ? 0.9 : 0.3}" stroke-width="${dash ? 4 : 2}" ${dash ? 'stroke-dasharray="14 12"' : ''}/><text x="${dash ? w - 10 : 58}" y="${y + (dash ? -14 : 10)}" text-anchor="end">${text}</text>`; };
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" style="width:${w}px;height:${h}px">${run ? rule(0, t('openLine'), true) : [10, 20, 30].map((n) => rule(n, n)).join('')}${run ? '' : '<path class="hill"/>'}<path class="ln"/><g class="dots"></g><circle class="tip" r="13"/></svg>`;
  };
  const board = (v) => `<div class="board"><h3>${v.game === 'sell' ? t('bestSales') : t('closest')}</h3><ol></ol></div>`;
  function draw(v) {
    const now = tip(v), up = v.game === 'bulls' ? now >= 0 : true, p = v.chart.map((n, i) => spot(v, i, n).map((x) => x.toFixed(1)).join(' ')), end = p[p.length - 1].split(' ');
    $('.ln').setAttribute('d', 'M' + p.join(' L')); if ($('.hill')) $('.hill').setAttribute('d', `M${p.join(' L')} L${end[0]} ${BOX.sell[1]} L70 ${BOX.sell[1]}Z`); $('.chart').dataset.way = up ? 'up' : 'down';
    $('.tip').setAttribute('cx', end[0]); $('.tip').setAttribute('cy', end[1]);
    if (v.sales) { const step = root.Engine.TIME.trade / v.beats, g = $('.dots'); if (g.childElementCount !== v.sales.length) g.innerHTML = v.sales.map((x) => { const at = v.chart.length ? Math.max(0, Math.min(v.beats, Math.round((x.at - v.opened) / step))) : 0, [a, b] = spot(v, at, x.n); return `<circle cx="${a}" cy="${b}" r="9"/>`; }).join(''); }
  }

  /* four lines on one scale, which follows only the best score so far */
  const lines = (v) => { const top = Math.max(40, ...v.trail.map((x) => Math.max(...x))) * 1.12, last = v.trail[0].length - 1; return v.trail.map((x, k) => { const at = (n, i) => `${((i / v.beats) * 1130 + 10).toFixed(1)} ${(510 - (n / top) * 500).toFixed(1)}`, [a, b] = at(x[last], last).split(' '); return [k, x[last], `<path d="M${x.map(at).join(' L')}" stroke="${TEAM[k]}"/><circle cx="${a}" cy="${b}" r="15" fill="${TEAM[k]}"/>`]; }).sort((a, b) => a[1] - b[1]).map((x) => x[2]).join(''); };
  const chip = (v, k) => `<b class="chip" style="--c:${TEAM[k]};left:${50 + k * (1840 / v.teams)}px;width:${1840 / v.teams - 30}px">${esc(team(k))}</b>`;

  function build(v) {
    switch (v.phase) {
      case 'lobby': return `<div class="lobby"><h1>${t('title')}</h1><p><b class="count">${v.here}</b> ${t('here')}</p></div>`;
      case 'intro': {
        const name = t(v.game);
        return `<div class="intro"><div><p>${t('round', v.r + 1, v.rounds)}</p><h1 style="font-size:${fit(name, 190, 1000)}px">${esc(name)}</h1>${v.game === 'balloon' ? RULES() : `<h2>${esc(how(v.game))}</h2>`}</div><ul style="--n:${v.prizes.length}"><li>${v.last ? t('bigRound') : t('prizesTonight')}</li>${v.prizes.map((p) => `<li>${esc(two(p))}</li>`).join('')}</ul></div>`;
      }
      case 'pick': case 'locked': case 'closing':
        if (v.game === 'guess') return head(v, t('locked')) + `<div class="asked"><h2 style="font-size:${fit(two(v.ask), 92, 3000)}px">${esc(two(v.ask))}</h2></div>`;
        if (v.game === 'minority' || v.game === 'bulls') return head(v, v.phase === 'pick' ? (v.game === 'bulls' ? t('askBulls', stock(v.stock)) : t('askMinority')) : t('locked')) + `<div class="sides">${[0, 1].map((s) => `<div class="side s${s} ${v.game}">${v.game === 'bulls' ? beast(s) : ''}<b style="font-size:${fit(label(v, s), v.game === 'bulls' ? 120 : 210, 740)}px">${esc(label(v, s))}</b></div>`).join('')}</div><p class="tally"></p>`;
        return head(v, '', ' ') + `<div class="doors ${v.game}">${DOOR.map((c, d) => `<div class="door" style="--c:${c}"><strong>${d + 1}</strong><em>${v.game === 'lift' ? '' : 0}</em><div class="room"></div><span></span></div>`).join('')}</div>`;
      case 'huddle': return head(v, t('teamsUp')) + `<div class="chips">${Array.from({ length: v.teams }, (_, k) => chip(v, k)).join('')}</div>`;
      case 'rush': case 'rushed': return head(v, v.phase === 'rushed' ? t('teamWon', team(v.first)) : ' ') + `<svg class="race" viewBox="0 0 1240 520"><path d="M10 510 H1200" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><g></g></svg><div class="board crews"><h3>${t('teams')}</h3><ol></ol></div><p class="alarm"></p><div class="chips low">${Array.from({ length: v.teams }, (_, k) => chip(v, k)).join('')}</div>`;
      case 'run': return head(v, ' ') + `<div class="plot">${chart(v)}</div>` + [0, 1].map((s) => `<p class="camp c${s}">${esc(label(v, s))}</p>`).join('');
      case 'bell': case 'trade': case 'closed': return head(v, v.phase === 'bell' ? t('bellSoon') : v.phase === 'closed' ? t('marketEnd', baht(Math.max(...v.chart))) : ' ') + `<div class="plot low">${chart(v)}</div>` + board(v);
      case 'guess': return head(v, t('guess')) + `<div class="asked"><h2 style="font-size:${fit(two(v.ask), 92, 3000)}px">${esc(two(v.ask))}</h2></div><p class="tally"></p>`;
      case 'roll': case 'answer': return head(v, v.phase === 'roll' ? t('counting') : t('theAnswer')) + `<div class="rolling"><p style="font-size:${fit(two(v.ask), 44, 2200)}px">${esc(two(v.ask))}</p><strong></strong><span>${esc(two(v.unit))}</span></div>` + board(v);
      case 'reveal': {
        const n = [0, 1].map((s) => v.pool.filter((id) => v.picks[id] === s && (v.stay == null || v.alive.includes(id) || s !== v.stay)).length);
        return head(v, v.game === 'bulls' ? (v.stay == null ? t('allBulls', t(tip(v) > 0 ? 'endsUp' : 'endsDown')) : `${stock(v.stock)} ${t(tip(v) > 0 ? 'endsUp' : 'endsDown')} ${signed(tip(v))}`) : v.stay == null ? t('allSame') : v.tie ? t('tie') : label(v, v.stay) + ' ' + t('stays')) + `<div class="sides shown">${[0, 1].map((s) => `<div class="side s${s} ${v.game} ${v.stay == null ? '' : s === v.stay ? 'win' : 'lose'}"><b style="font-size:${fit(label(v, s), 84, 600)}px">${esc(label(v, s))}</b><strong>${n[s]}</strong></div>`).join('')}</div>`;
      }
      case 'cut': return head(v, t('lightsOut')) + '<div class="hall"></div>';
      case 'ready': case 'blow': return head(v, v.phase === 'ready' ? t('getReady') : t('danger')) + `<div class="air"><svg viewBox="-110 -140 220 330"><path class="knot" d="M-11 118 L12 119 L4 104 L-5 104Z" fill="#ffd23f" stroke="#1b1a1e" stroke-width="7" stroke-linejoin="round"/><path class="skin" d="${SKIN}" fill="#ffd23f" stroke="#1b1a1e" stroke-width="8"/><path d="M70 -52 Q84 -10 64 38 Q46 78 8 100 Q58 60 70 -52Z" fill="#1b1a1e" opacity=".18"/><path d="M-58 -44 q8 -30 34 -40" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" opacity=".85"/><g class="mug"></g></svg></div><p class="held"><b></b><span>${t('holding')}</span></p><p class="leadline"></p><div class="count"><strong></strong><span>${t('orOut')}</span></div>`;
      case 'popped': return `<div class="popped"><h1 style="font-size:${v.burst ? 330 : fit(t('flew'), 120, 1000)}px">${v.burst ? t('pop') : t('flew')}</h1>${v.burst ? `<h2>${t('poppedAt', Math.round(v.took / 1000))}<br>${t('caught', v.popped.length)}</h2>` : ''}</div><p class="leadline">${t('theseWin', v.n)}</p>`;
      case 'winners': case 'offer': case 'settled': {
        const list = cards(v);
        return head(v, v.phase === 'offer' ? t('keepOrRisk') : t('winners')) + list.map((c) => {
          const w = v.winners[c.i], prize = w.prize ? two(w.prize) : '?', tag = v.phase === 'offer' ? (w.risk ? t('risking') : w.risk === false ? t('keeping') : t('thinking')) : v.phase === 'settled' && v.swaps.find((x) => x.to === w.id) ? t('tookOver', v.names[v.swaps.find((x) => x.to === w.id).from]) : w.extra ? t('lucky') : '';
          return `<div class="card ${w.prize ? 'open' : ''} ${w.risk ? 'risk' : ''}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px"><p style="font-size:${fit(prize, c.big > 2 ? 58 : 46, c.w - 40)}px">${esc(prize)}</p>${tag ? `<small style="font-size:${fit(tag, 28, c.w - 40, 500)}px">${esc(tag)}</small>` : ''}</div>`;
        }).join('');
      }
      case 'end': return `<div class="ending"><h1>${t('allWinners')}</h1></div>` + v.taken.map((w, i) => { const c = endSpot(i, v.taken.length), p = two(w.prize), n = v.names[w.id]; return `<div class="entry" style="left:${c.x + 92}px;top:${c.y + 16}px"><b style="font-size:${fit(n, 38, 256)}px">${esc(n)}</b><span style="font-size:${fit(p, 28, 256, 500)}px">${esc(p)}</span></div>`; }).join('');
    }
    return '';
  }

  const $ = (q) => scene.querySelector(q), text = (q, s) => { const e = $(q); if (e && e.textContent !== String(s)) e.textContent = s; };
  function clock(v) { const c = $('.clock'); if (c) { c.hidden = v.left == null || v.phase === 'ready'; if (v.left != null) { text('.clock', secs(v.left)); c.classList.toggle('hot', v.left < 5500); } } }

  function render(v) {
    const lift = v.game === 'lift', doorish = (v.game === 'doors' || lift) && ['pick', 'locked', 'closing'].includes(v.phase), airy = ['ready', 'blow'].includes(v.phase);
    const now = [root.Text.lang, v.r, doorish ? 'doors' : v.phase, v.q, v.winners && JSON.stringify([v.winners, v.swaps]), v.phase === 'lobby' && v.here, v.stock, v.ask].join('/');
    if (now !== key) { key = now; el.dataset.phase = v.phase; scene.innerHTML = build(v); }
    el.dataset.phase = v.phase; host.dataset.ground = ground(v); host.dataset.light = v.light || ''; el.classList.toggle('paused', v.paused);
    const over = el.children[2]; if (v.paused !== was.paused || over.dataset.l !== root.Text.lang) { over.dataset.l = root.Text.lang; over.innerHTML = v.paused ? `<h1>${t('paused')}</h1>` : ''; }
    clock(v);
    if (v.phase === 'guess') text('.tally', t('sent', v.done.length, v.alive.length));
    if ($('.chart')) {
      if (v.phase === 'run') { text('header h1', `${stock(v.stock)} ${signed(tip(v))}`); $('header h1').style.fontSize = '84px'; }
      if (v.phase === 'trade') { text('header h1', t('priceNow', baht(tip(v)))); $('header h1').style.fontSize = '112px'; }
      draw(v);
    }
    if (v.count != null) { text('.rolling strong', num(v.count)); $('.rolling strong').style.fontSize = Math.min(330, 2100 / num(v.count).length) + 'px'; }
    el.dataset.light = v.light || '';
    if ($('.race')) {
      $('.race g').innerHTML = lines(v);
      if (v.light) { const w = t('l_' + v.light); text('header h1', w); $('header h1').style.fontSize = fit(w, 82, 520) + 'px'; text('.alarm', v.light === 'stop' && v.slipped.length ? t('someSlipped', v.slipped.length) : v.twice ? t('twice') : ''); }
      const o = $('.board ol'), rows = v.score.map((n, k) => ({ n, k })).sort((a, b) => b.n - a.n).map(({ n, k }) => `<li><i style="background:${TEAM[k]}"></i><b style="font-size:${fit(team(k), 34, 270)}px">${esc(team(k))}</b><strong>${n}</strong><small>${t('slipsN', v.slip[k])}</small></li>`).join('');
      if (o.dataset.now !== rows) { o.dataset.now = rows; o.innerHTML = rows; }
    } else if ($('.board')) {
      const o = $('.board ol'), rows = (v.board || []).map((x) => { const name = v.names[x.id]; return `<li><b style="font-size:${fit(name, 34, 190)}px">${esc(name)}</b><strong style="font-size:${fit(v.game === 'sell' ? baht(x.n) : num(x.n), 44, 170)}px">${v.game === 'sell' ? baht(x.n) : num(x.n)}</strong></li>`; }).join('') || `<li class="none">${v.game === 'sell' ? t('noSales') : ''}</li>`;
      if (o.dataset.now !== rows) { o.dataset.now = rows; o.innerHTML = rows; }
    }
    if (['minority', 'bulls'].includes(v.game) && v.phase === 'pick') text('.tally', t('answered', v.done.length, v.alive.length));
    if (doorish) {
      const open = [0, 1, 2, 3].filter((d) => !(v.shut || []).includes(d));
      const title = v.phase === 'pick' ? t(lift ? 'pickLift' : 'pickDoor') : v.phase === 'locked' ? t('locked') : open.length === 1 ? t(lift ? 'liftUp' : 'lastOpen', open[0] + 1) : t(lift ? 'whichFull' : 'whichShuts');
      text('header h1', title); $('header h1').style.fontSize = fit(title, 88, 1240) + 'px'; text('header h2', v.phase === 'pick' ? t(lift ? 'liftHidden' : 'fewer') : '');
      $('.doors').classList.toggle('tall', !lift && v.phase !== 'pick');
      scene.querySelectorAll('.door').forEach((e, d) => { e.classList.toggle('shut', v.shut.includes(d)); e.classList.toggle('last', open.length === 1 && open[0] === d); const n = v.pool.filter((id) => v.picks[id] === d).length; const m = e.children[1], out = v.shut.includes(d), top = open.length === 1 && open[0] === d, say = lift && !out && !top ? '' : String(n); if (m.textContent !== say) m.textContent = say; if (lift) { const w = out ? t(n ? 'over_' : 'empty_') : top ? t('goesUp') : ''; if (e.children[3].textContent !== w) e.children[3].textContent = w; } });
    }
    if (airy) {
      text('.held b', v.holding.length);
      const b = v.blown || 0, min = root.Engine.TIME.popMin, puff = Math.floor(b / PUFF), stage = b < min ? 0 : b < min * 2 ? 1 : 2, a = $('.air svg');
      if (a.dataset.puff !== String(puff)) {                       // one breath a second, so everyone sees it swell
        a.dataset.puff = puff; a.style.transform = `scale(${grown(puff * PUFF)})`; a.style.setProperty('--shake', (stage ? Math.min(5, 1.5 + (b - min) / 6000) : 0) + 'px');
        for (const c of ['.skin', '.knot']) $(c).style.fill = tint(puff * PUFF);
        if (puff) root.Fx.sound.puff();
      }
      if (a.dataset.stage !== String(stage)) { a.dataset.stage = stage; $('.mug').innerHTML = MUG[stage]; }
      if (v.phase === 'blow') { const line = b < min ? t('safeFor', Math.ceil((min - b) / 1000)) : t('danger'); text('header h1', line); }
      el.classList.toggle('danger', v.phase === 'blow' && b >= min);
      text('.leadline', v.phase === 'ready' ? '' : v.lead.length ? t('leadNow') : v.skipped.length ? t('gaveUp', v.skipped.length) : t('nobodyYet'));
      $('.count').hidden = v.phase !== 'ready'; $('.air').hidden = v.phase === 'ready';
      if (v.phase === 'ready') { text('.count strong', secs(v.left)); $('.count').classList.toggle('hot', v.left <= 5000); }
    }
    if (!airy) el.classList.remove('danger');
    folk(v);
    sounds(v);                                                     // last: a picture that fails must never set off paper again and again
    was = { phase: v.phase, r: v.r, paused: v.paused, sec: v.left == null ? null : secs(v.left), shut: (v.shut || []).length, out: (v.out || []).length, rel: (v.released || []).length, cutDone: v.cutDone, beat: was.beat || 0, up: v.phase === 'run' ? tip(v) > 0 : null, sold: v.phase === 'trade' ? v.sales.length : 0, light: v.light, slipped: (v.slipped || []).length, twice: v.twice, open: v.winners ? v.winners.filter((w) => w.prize).length : 0 };
  }

  function sounds(v) {
    const S = root.Fx.sound, B = root.Fx.burst, entered = was.phase && (v.phase !== was.phase || v.r !== was.r);   // opening the page is not a moment to celebrate
    if (v.left != null && was.sec != null && secs(v.left) !== was.sec && secs(v.left) <= 5) S.tick();
    if ((v.shut || []).length > (was.shut || 0)) S.slam();
    if ((v.out || []).length > (was.out || 0)) S.off();
    if (v.light && v.light !== was.light) ({ go: S.good, wait: S.tick, stop: S.slam })[v.light]();
    if ((v.slipped || []).length > (was.slipped || 0)) S.off();
    if (v.twice && !was.twice) S.open();
    if (v.phase === 'run' && was.up != null && was.up !== tip(v) > 0) S.squeak();
    if (v.phase === 'trade' && v.sales.length > (was.sold || 0)) S.tap();
    if (v.phase === 'blow' && (v.released || []).length > (was.rel || 0)) S.squeak();
    if (v.phase === 'blow' && performance.now() - (was.beat || 0) > Math.max(420, 1100 - v.blown / 45)) { was.beat = performance.now(); S.heart(); }
    if (v.phase === 'cut' && v.cutDone && !was.cutDone) { S.good(); B(960, 900, 120, 1500, 2.4); }
    if (entered) {
      if (v.phase === 'locked') S.lock();
      if (['reveal', 'closed', 'answer', 'rushed'].includes(v.phase)) S.good();
      if (v.phase === 'trade') S.open();
      if (v.phase === 'popped') { if (v.burst) { S.pop(); B(960, 470, 130, 1300, 6.3, '#ff6b4a'); B(960, 470, 50, 900, 6.3); } else S.good(); }
      if (v.phase === 'winners' && !v.slow) { S.grand(); B(260, 1080, 110, 1900, 0.9); B(1660, 1080, 110, 1900, 0.9); }
      if (v.phase === 'end') { S.grand(); B(260, 1080, 160, 2000, 1); B(1660, 1080, 160, 2000, 1); }
    }
    const open = v.winners ? v.winners.filter((w) => w.prize).length : 0;
    if (v.phase === 'winners' && v.slow && was.phase === 'winners' && open > (was.open || 0)) { const c = cards(v)[open - 1]; open === v.winners.length && v.last ? S.grand() : S.open(); B(c.x + c.w / 2, c.y + c.h * 0.6, open === v.winners.length ? 200 : 80, 1500, 3); }
  }
  root.Screen = { attach, render, mark(id) { mine = id; }, reset() { key = ''; was = {}; tokens.clear(); art.replaceChildren(); root.Fx.sweep(); }, relang() { key = ''; }, DOOR, TEAM, esc, fit, ground };
})(globalThis);
