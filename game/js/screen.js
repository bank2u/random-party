/* The big screen: a 1920 x 1080 picture, scaled to fit. Every guest is one character that walks from scene to scene. */
(function (root) {
  'use strict';
  const { t, two, option } = new Proxy({}, { get: (_, k) => (...a) => root.Text[k](...a) });
  const DOOR = ['#ff6b4a', '#ffc53d', '#58cfae', '#79b8ff'];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const pen = document.createElement('canvas').getContext('2d');
  const fit = (text, size, width, weight) => { pen.font = `${weight || 700} 100px "Chakra Petch", Tahoma, sans-serif`; return Math.floor(Math.min(size, (width / pen.measureText(text).width) * 98)); };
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
    else if (v.game === 'minority' && ['pick', 'locked'].includes(v.phase)) for (const [id, p] of Object.entries(crowd(v.alive))) all[id] = { ...p, mood: v.phase === 'locked' ? 'nervous' : has(v.done, +id) ? 'happy' : 'idle' };
    else if (v.phase === 'reveal') [0, 1].forEach((side) => put(grid(v.pool.filter((id) => v.picks[id] === side && (v.stay == null ? true : has(v.alive, id) || side !== v.stay)), { x: side ? 990 : 70, y: 480, w: 860, h: 560 }, 1.1, v.stay == null ? { cls: 'inky' } : side === v.stay ? { mood: 'happy', cls: 'inky' } : { mood: 'out', cls: 'gone' })));
    else if (v.game === 'doors' && ['pick', 'locked', 'closing'].includes(v.phase)) {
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
  const orb = (x, y, r, k, w) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#1c1230" stroke-width="${w || 7}"/><circle cx="${x + 2}" cy="${y + 1}" r="${k}" fill="#1c1230"/>`;
  const ink = (d) => `<path d="${d}" fill="none" stroke="#1c1230" stroke-width="7" stroke-linecap="round"/>`;
  const MUG = [orb(-26, -16, 19, 9) + orb(24, -18, 15, 7) + ink('M-15 18 Q0 32 16 17'), orb(-26, -14, 20, 6) + orb(24, -16, 16, 5) + ink('M-14 24 q7 -9 14 0 t14 0'),
    orb(-28, -18, 24, 4) + orb(27, -20, 20, 3) + ink('M-52 -50 L-24 -56 M20 -54 L46 -46') + '<path d="M-17 20 Q0 12 18 19 Q19 50 0 51 Q-17 50 -17 20Z" fill="#1c1230"/>'];
  const small = (c, k, mug) => `<svg viewBox="-110 -125 220 260"><g transform="scale(${k})"><path d="M-11 118 L12 119 L4 104 L-5 104Z" fill="${c}" stroke="#1c1230" stroke-width="7" stroke-linejoin="round"/><path d="${SKIN}" fill="${c}" stroke="#1c1230" stroke-width="${8 / k}"/>${mug}</g></svg>`;
  const RULES = () => `<ol class="rules"><li>${small(tint(0), 0.5, MUG[0])}<b>${t('ruleHold')}</b></li><li class="good">${small(tint(15000), 0.95, MUG[1])}<b>${t('ruleWin')}</b></li><li class="bad"><svg viewBox="-110 -125 220 260"><path d="M0 -112 L22 -52 L78 -86 L58 -24 L108 2 L54 26 L72 88 L16 58 L-6 116 L-28 56 L-84 80 L-58 22 L-108 -6 L-52 -28 L-74 -88 L-20 -54Z" fill="#ff6b4a" stroke="#1c1230" stroke-width="8" stroke-linejoin="round"/></svg><b>${t('ruleLose')}</b></li></ol>`;

  function build(v) {
    switch (v.phase) {
      case 'lobby': return `<div class="lobby"><h1>${t('title')}</h1><p><b class="count">${v.here}</b> ${t('here')}</p></div>`;
      case 'intro': {
        const name = t(v.game);
        return `<div class="intro"><div><p>${t('round', v.r + 1, v.rounds)}</p><h1 style="font-size:${fit(name, 190, 1000)}px">${esc(name)}</h1>${v.game === 'balloon' ? RULES() : `<h2>${esc(how(v.game))}</h2>`}</div><ul style="--n:${v.prizes.length}"><li>${v.last ? t('bigRound') : t('prizesTonight')}</li>${v.prizes.map((p) => `<li>${esc(two(p))}</li>`).join('')}</ul></div>`;
      }
      case 'pick': case 'locked': case 'closing':
        if (v.game === 'minority') return head(v, v.phase === 'pick' ? t('askMinority') : t('locked')) + `<div class="sides">${[0, 1].map((s) => `<div class="side s${s}"><b style="font-size:${fit(option(v.q, s), 120, 780)}px">${esc(option(v.q, s))}</b></div>`).join('')}</div><p class="tally"></p>`;
        return head(v, '', ' ') + `<div class="doors">${DOOR.map((c, d) => `<div class="door" style="--c:${c}"><strong>${d + 1}</strong><em>0</em><div class="room"></div></div>`).join('')}</div>`;
      case 'reveal': {
        const n = [0, 1].map((s) => v.pool.filter((id) => v.picks[id] === s && (v.stay == null || v.alive.includes(id) || s !== v.stay)).length);
        return head(v, v.stay == null ? t('allSame') : v.tie ? t('tie') : option(v.q, v.stay) + ' ' + t('stays')) + `<div class="sides shown">${[0, 1].map((s) => `<div class="side s${s} ${v.stay == null ? '' : s === v.stay ? 'win' : 'lose'}"><b style="font-size:${fit(option(v.q, s), 84, 600)}px">${esc(option(v.q, s))}</b><strong>${n[s]}</strong></div>`).join('')}</div>`;
      }
      case 'cut': return head(v, t('lightsOut')) + '<div class="hall"></div>';
      case 'ready': case 'blow': return head(v, v.phase === 'ready' ? t('getReady') : t('danger')) + `<div class="air"><svg viewBox="-110 -140 220 330"><path class="knot" d="M-11 118 L12 119 L4 104 L-5 104Z" fill="#ffc53d" stroke="#1c1230" stroke-width="7" stroke-linejoin="round"/><path class="skin" d="${SKIN}" fill="#ffc53d" stroke="#1c1230" stroke-width="8"/><path d="M70 -52 Q84 -10 64 38 Q46 78 8 100 Q58 60 70 -52Z" fill="#1c1230" opacity=".18"/><path d="M-58 -44 q8 -30 34 -40" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" opacity=".85"/><g class="mug"></g></svg></div><p class="held"><b></b><span>${t('holding')}</span></p><p class="leadline"></p><div class="count"><strong></strong><span>${t('orOut')}</span></div>`;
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
    const doorish = v.game === 'doors' && ['pick', 'locked', 'closing'].includes(v.phase), airy = ['ready', 'blow'].includes(v.phase);
    const now = [root.Text.lang, v.r, doorish ? 'doors' : v.phase, v.q, v.winners && JSON.stringify([v.winners, v.swaps]), v.phase === 'lobby' && v.here].join('/');
    if (now !== key) { key = now; el.dataset.phase = v.phase; scene.innerHTML = build(v); sounds(v, true); } else sounds(v, false);
    el.dataset.phase = v.phase; el.classList.toggle('paused', v.paused);
    const over = el.children[2]; if (v.paused !== was.paused || over.dataset.l !== root.Text.lang) { over.dataset.l = root.Text.lang; over.innerHTML = v.paused ? `<h1>${t('paused')}</h1>` : ''; }
    clock(v);
    if (v.game === 'minority' && v.phase === 'pick') text('.tally', t('answered', v.done.length, v.alive.length));
    if (doorish) {
      const open = [0, 1, 2, 3].filter((d) => !(v.shut || []).includes(d));
      const title = v.phase === 'pick' ? t('pickDoor') : v.phase === 'locked' ? t('locked') : open.length === 1 ? t('lastOpen', open[0] + 1) : t('whichShuts');
      text('header h1', title); $('header h1').style.fontSize = fit(title, 88, 1240) + 'px'; text('header h2', v.phase === 'pick' ? t('fewer') : '');
      $('.doors').classList.toggle('tall', v.phase !== 'pick');
      scene.querySelectorAll('.door').forEach((e, d) => { e.classList.toggle('shut', v.shut.includes(d)); e.classList.toggle('last', open.length === 1 && open[0] === d); const n = v.pool.filter((id) => v.picks[id] === d).length; const m = e.children[1]; if (m.textContent !== String(n)) m.textContent = n; });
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
    was = { phase: v.phase, r: v.r, paused: v.paused, sec: v.left == null ? null : secs(v.left), shut: (v.shut || []).length, out: (v.out || []).length, rel: (v.released || []).length, cutDone: v.cutDone, beat: was.beat || 0, open: v.winners ? v.winners.filter((w) => w.prize).length : 0 };
  }

  function sounds(v, fresh) {
    const S = root.Fx.sound, B = root.Fx.burst, entered = v.phase !== was.phase || v.r !== was.r;
    if (v.left != null && was.sec != null && secs(v.left) !== was.sec && secs(v.left) <= 5) S.tick();
    if ((v.shut || []).length > (was.shut || 0)) S.slam();
    if ((v.out || []).length > (was.out || 0)) S.off();
    if (v.phase === 'blow' && (v.released || []).length > (was.rel || 0)) S.squeak();
    if (v.phase === 'blow' && performance.now() - (was.beat || 0) > Math.max(420, 1100 - v.blown / 45)) { was.beat = performance.now(); S.heart(); }
    if (v.phase === 'cut' && v.cutDone && !was.cutDone) { S.good(); B(960, 900, 120, 1500, 2.4); }
    if (entered) {
      if (v.phase === 'locked') S.lock();
      if (v.phase === 'reveal') S.good();
      if (v.phase === 'popped') { if (v.burst) { S.pop(); B(960, 470, 130, 1300, 6.3, '#ff6b4a'); B(960, 470, 50, 900, 6.3); } else S.good(); }
      if (v.phase === 'winners' && !v.slow) { S.grand(); B(260, 1080, 110, 1900, 0.9); B(1660, 1080, 110, 1900, 0.9); }
      if (v.phase === 'end') { S.grand(); B(260, 1080, 160, 2000, 1); B(1660, 1080, 160, 2000, 1); }
    }
    const open = v.winners ? v.winners.filter((w) => w.prize).length : 0;
    if (v.phase === 'winners' && v.slow && was.phase === 'winners' && open > (was.open || 0)) { const c = cards(v)[open - 1]; open === v.winners.length && v.last ? S.grand() : S.open(); B(c.x + c.w / 2, c.y + c.h * 0.6, open === v.winners.length ? 200 : 80, 1500, 3); }
  }
  root.Screen = { attach, render, mark(id) { mine = id; }, reset() { key = ''; was = {}; tokens.clear(); art.replaceChildren(); root.Fx.sweep(); }, relang() { key = ''; }, DOOR, esc, fit };
})(globalThis);
