/* A party with no big screen: each phone is the player's button and everyone's stage at once.
   Top: the stage, the same moment for all, drawn from Engine.show. Bottom: "you", always in the same place under the thumb.
   The colour of the whole phone tells how that guest stands, so phones held up in the air become the big screen. */
(function (root) {
  'use strict';
  const T = root.Text, t = (...a) => T.t(...a), { esc, TEAM } = root.Screen, { sound, calm } = root.Fx;
  const DRUM = 1700, FULL = { pick: 20000, trade: 40000, rush: 45000, huddle: 9000, guess: 30000, bell: 5000, offer: 10000 }, OVER = ['winners', 'offer', 'settled'];
  const W = 360, H = 220, TOP = 34;                                // the price chart. A fixed scale, so its size hints at nothing

  function make(el, act, own) {                                    // own: false for a phone that is only watched
    let key = '', low = '', m = null, v = null, was = null, since = 0, late = true, lamp = -1, lit = 0, tickAt = 0;
    const $ = (q) => el.querySelector(q), put = (q, x) => { const e = $(q); if (e && e.textContent !== String(x)) e.textContent = x; };
    el.classList.add('solo');
    el.innerHTML = '<header><b></b><span class="bar"><i></i></span><strong></strong></header><section class="stage"></section><section class="dock" aria-live="polite"></section><div class="hush"></div><div class="bits" aria-hidden="true"></div>';
    const stage = $('.stage'), dock = $('.dock');

    /* ---- pieces ---- */
    const name = (id) => esc(v.names[id] || '');
    const heads = (ids, mood) => { const n = ids.length, cols = n === 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 30 ? 6 : n <= 56 ? 8 : 10; return `<ul class="heads ${n > 16 ? 'tiny' : ''}" style="--n:${cols};--rows:${Math.ceil(n / cols)}">${ids.map((id) => `<li data-id="${id}" class="${id === m.id ? 'mine' : ''}">${root.Cast.svg(id, mood || 'idle')}<b>${name(id)}</b></li>`).join('')}</ul>`; };
    const first = (ids) => (ids.includes(m.id) ? [m.id, ...ids.filter((x) => x !== m.id)] : ids);
    const board = (f) => (v.board || []).map((x, i) => `<li class="${x.id === m.id ? 'mine' : ''}"><i>${i + 1}</i>${root.Cast.svg(x.id, 'happy')}<b>${name(x.id)}</b><strong>${f(x.n)}</strong></li>`).join('');
    const gift = (x) => esc(T.two(x));
    const xy = (i, n) => [(i / v.beats) * (W - 36) + 26, H - 8 - (Math.min(TOP, n) / TOP) * (H - 16)];
    const count = (side) => v.pool.filter((id) => v.picks[id] === side && (v.stay == null || v.alive.includes(id) || side !== v.stay));

    /* ---- the stage: one idea at a time ---- */
    function scene() {
      const p = v.phase;
      if (p === 'lobby') return `<div class="mid"><h1>${t('title')}</h1><p class="lead"><strong class="n">${v.here}</strong> ${t('here')}</p></div>${heads(first(v.pool))}`;
      if (p === 'intro') return `<div class="mid"><p>${t('round', v.r + 1, v.rounds)}</p><h1>${t(v.game)}</h1><p class="lead">${t(v.game + 'How')}</p></div><div><h3>${v.last ? t('bigRound') : t('prizesTonight')}</h3><ul class="gifts2">${v.prizes.map((x) => `<li>${gift(x)}</li>`).join('')}</ul></div>`;
      if (OVER.includes(p)) {
        const open = v.winners.filter((w) => w.prize), now = v.slow && p === 'winners' ? open[open.length - 1] : null;
        return `<h2>${p === 'offer' ? t('keepOrRisk') : t('winners')}</h2>` + (v.slow && p === 'winners' ? `<div class="spot" data-at="${open.length}">${now ? `${root.Cast.svg(now.id, 'happy', true)}<b>${name(now.id)}</b><strong>${gift(now.prize)}</strong>` : `<strong class="ask1">?</strong>`}</div>` : '')
          + `<ul class="luck">${v.winners.map((w) => { const swap = v.swaps.find((x) => x.to === w.id), tag = p === 'offer' ? (w.risk ? t('risking') : w.risk === false ? t('keeping') : t('thinking')) : swap ? t('tookOver', v.names[swap.from]) : w.extra ? t('lucky') : ''; return `<li class="${w.id === m.id ? 'mine' : ''} ${w.risk ? 'risk' : ''}">${root.Cast.svg(w.id, w.risk ? 'nervous' : 'happy')}<b>${name(w.id)}</b><span>${w.prize ? gift(w.prize) : '?'}</span>${tag ? `<small>${esc(tag)}</small>` : ''}</li>`; }).join('')}</ul>`;
      }
      if (p === 'end') return `<h2>${t('allWinners')}</h2><ul class="luck">${v.taken.slice().sort((a, b) => (b.id === m.id) - (a.id === m.id)).map((w) => `<li class="${w.id === m.id ? 'mine' : ''}">${root.Cast.svg(w.id, 'happy')}<b>${name(w.id)}</b><span>${gift(w.prize)}</span></li>`).join('')}</ul>`;
      if (p === 'cut') return `<h2>${t('lightsOut')}</h2>${heads(first(v.final), 'nervous')}`;
      if (v.game === 'minority') {
        if (p === 'reveal') return `<h2 class="said2">&nbsp;</h2><div class="tiles shown">${[0, 1].map((s) => { const who = count(s); return `<div class="tile s${s}" data-s="${s}" data-n="${who.length}"><b>${esc(T.side(v, s))}</b><strong class="n">0</strong><div class="pile">${first(who).slice(0, 24).map((id) => `<i class="${id === m.id ? 'mine' : ''}">${root.Cast.svg(id, 'idle')}</i>`).join('')}</div></div>`; }).join('')}</div>`;
        return `<h2>${t('askMinority')}</h2><div class="tiles">${[0, 1].map((s) => `<button class="tile s${s}" data-a="pick" data-c="${s}"><b>${esc(T.side(v, s))}</b><i class="here">${root.Cast.svg(m.id, 'happy', true)}</i></button>`).join('')}</div><p class="lead tally2"></p>`;
      }
      if (v.game === 'rush') {
        if (p === 'huddle') { const k = v.team[m.id], mates = k == null ? null : v.pool.filter((id) => v.team[id] === k); return mates ? `<div class="mid"><p>${t('yourTeam')}</p><h1>${esc(T.team(k))}</h1><p class="lead">${t('matesFind')}</p></div>${heads(first(mates), 'happy')}` : `<div class="mid"><h1>${t('teamsUp')}</h1></div><ul class="crews2"></ul>`; }
        if (p === 'rushed') return `<h2>${t('teamWon', esc(T.team(v.first)))}</h2><svg class="plot2" viewBox="0 0 ${W} ${H}">${lines()}</svg><ul class="crews2"></ul>`;
        return `<div class="light"><h1></h1><p class="lead"></p></div><ul class="crews2"></ul>`;
      }
      if (v.game === 'sell') return `<h1 class="price"></h1><svg class="plot2" viewBox="0 0 ${W} ${H}">${[10, 20, 30].map((n) => { const y = xy(0, n)[1]; return `<path d="M26 ${y} H${W}" class="rule"/><text x="20" y="${y + 4}">${n}</text>`; }).join('')}<path class="ln"/><g></g><circle class="tip" r="6"/></svg><h3>${t('bestSales')}</h3><ol class="top"></ol>`;
      if (p === 'guess') return `<h2>${esc(T.two(v.ask))}</h2><form class="write"><label>${t('yourGuess')} (${esc(T.two(v.unit))})<input name="n" inputmode="numeric" autocomplete="off" maxlength="11" value="${m.guess ? m.guess.n : ''}"></label><button data-a="guess" class="k s1">${t('send')}</button></form><p class="lead tally2"></p>`;
      if (p === 'locked') return `<div class="mid"><h2>${esc(T.two(v.ask))}</h2><h1>${t('locked')}</h1></div>`;
      return `<p class="lead">${esc(T.two(v.ask))}</p><h1 class="sum"></h1><p class="lead">${esc(T.two(v.unit))}</p><h3>${t('closest')}</h3><ol class="top"></ol>`;
    }
    function lines() { const top = Math.max(40, ...v.trail.map((x) => Math.max(...x))) * 1.1; return `<path d="M4 ${H - 4} H${W}" class="rule"/>` + v.trail.map((x, k) => `<path d="M${x.map((n, i) => `${((i / v.beats) * (W - 20) + 4).toFixed(1)} ${(H - 4 - (n / top) * (H - 16)).toFixed(1)}`).join(' L')}" stroke="${TEAM[k]}" class="${m.v.team && m.v.team[m.id] === k ? 'us' : ''}"/>`).join(''); }

    /* what changes without building the stage again */
    function live(age) {
      const p = v.phase, drum = p === 'reveal' && age < DRUM;
      if (p === 'pick' && v.game === 'minority') { stage.querySelectorAll('.tile').forEach((b) => { b.setAttribute('aria-pressed', m.pick === +b.dataset.c); b.disabled = !m.alive; }); put('.tally2', t('answered', v.acted, v.in)); }
      if (p === 'locked' && v.game === 'minority') { stage.querySelectorAll('.tile').forEach((b) => { b.setAttribute('aria-pressed', m.pick === +b.dataset.c); b.disabled = true; }); put('.tally2', t('watchCount')); }
      if (p === 'reveal') {                                        // both sides count at one speed, and the smaller one stops first
        const tiles = [...stage.querySelectorAll('.tile')], most = Math.max(1, ...tiles.map((x) => +x.dataset.n));
        for (const x of tiles) { const n = drum ? Math.min(+x.dataset.n, Math.floor((age / (DRUM - 300)) * most)) : +x.dataset.n; x.querySelector('.n').textContent = n; x.style.flexGrow = 1 + n / most; x.classList.toggle('win', !drum && v.stay === +x.dataset.s); x.classList.toggle('lose', !drum && v.stay != null && v.stay !== +x.dataset.s); }
        put('.said2', drum ? t('counting2') : v.stay == null ? t('allSame') : v.tie ? t('tie') : `${T.side(v, v.stay)} ${t('stays')}`);
      }
      if (p === 'cut') for (const x of stage.querySelectorAll('.heads li')) { const off = v.out.includes(+x.dataset.id); if (off !== x.classList.contains('off')) { x.classList.toggle('off', off); x.firstChild.outerHTML = root.Cast.svg(+x.dataset.id, off ? 'out' : 'nervous'); } }
      const crews = $('.crews2');
      if (crews && v.score) { const us = m.v.team ? m.v.team[m.id] : null, best = Math.max(1, ...v.score), rows = v.score.map((n, k) => ({ n, k })).sort((a, b) => b.n - a.n).map(({ n, k }) => `<li class="${k === us ? 'mine' : ''}" style="--c:${TEAM[k]};--w:${Math.round((n / best) * 100)}%"><b>${esc(T.team(k))}</b><small>${v.slip[k] ? t('slipsN', v.slip[k]) : ''}</small><strong>${n}</strong></li>`).join(''); if (crews.dataset.now !== rows) { crews.dataset.now = rows; crews.innerHTML = rows; } }
      if (p === 'rush') { put('.light h1', t('l_' + v.light)); put('.light p', v.light === 'stop' && v.slipped ? t('someSlipped', v.slipped) : v.twice ? t('twice') : ''); }
      if ($('.price')) {
        const c = v.chart, end = xy(c.length - 1, c[c.length - 1]);
        put('.price', p === 'closed' ? t('marketEnd', T.baht(Math.max(...c))) : T.baht(c[c.length - 1])); $('.price').classList.toggle('long', p === 'closed');
        $('.ln').setAttribute('d', 'M' + c.map((n, i) => xy(i, n).map((x) => x.toFixed(1)).join(' ')).join(' L')); $('.tip').setAttribute('cx', end[0]); $('.tip').setAttribute('cy', end[1]);
        const dots = (v.dots || []).map(([i, n]) => { const [a, b] = xy(i, n); return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="3.5"/>`; }).join('') + (m.sale && m.sale.i != null ? (([a, b]) => `<circle class="mine" cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="8"/>`)(xy(m.sale.i, m.sale.p)) : '');
        if ($('.plot2 g').dataset.now !== dots) { $('.plot2 g').dataset.now = dots; $('.plot2 g').innerHTML = dots; }
      }
      if (v.count != null) put('.sum', T.num(v.count));
      if (p === 'guess') put('.tally2', t('sent', v.acted, v.in));
      const top = $('.top'); if (top) { const rows = board(v.game === 'sell' ? T.baht : T.num) || `<li class="none">${v.game === 'sell' ? t('noSales') : ''}</li>`; if (top.dataset.now !== rows) { top.dataset.now = rows; top.innerHTML = rows; } }
    }

    /* ---- you: [mood, colour, headline, small print, a button] ---- */
    function you(age) {
      const p = v.phase, more = v.last ? '' : t('backNext'), on = m.p.phone === 'on' || own === false;
      if (!m.p.here && !m.won) return ['idle', '', t('notHere')];
      if (OVER.includes(p) && m.w) {
        const prize = m.w.prize && gift(m.w.prize);
        if (p === 'offer') return m.w.risk == null ? ['happy', 'gold', prize, t('riskNote'), `<div class="keys two"><button data-a="keep" class="k ink">${t('keep')}</button><button data-a="risk" class="k line">${t('risk')}</button></div>`] : [m.w.risk ? 'nervous' : 'happy', m.w.risk ? 'coral' : 'gold', m.w.risk ? t('risking') : t('keeping'), t('change'), `<div class="keys two"><button data-a="keep" class="k ink">${t('keep')}</button><button data-a="risk" class="k line">${t('risk')}</button></div>`];
        return prize ? ['happy', 'gold', `${t('youWon')} ${prize}`, p === 'settled' ? t('collect') : t('holdUp')] : ['happy', 'gold', t('youWin'), t('boxSoon')];
      }
      if (m.won) return ['happy', p === 'end' || p === 'settled' ? 'gold' : '', `${t('youWon')} ${gift(m.won)}`, p === 'end' || p === 'lobby' || p === 'settled' ? t('collect') : t('cheer')];
      if (p === 'lobby') return ['happy', '', t('ready2'), t('ready2How')];
      if (p === 'end') return ['idle', '', t('outEnd')];
      if (m.risked) return ['nervous', '', t('riskedMe'), t('backNext')];
      if (OVER.includes(p)) return ['out', '', t('outNow'), more];
      if (!m.pool) return ['idle', '', t('joinNext')];
      if (p === 'intro') return ['idle', '', t('getSet'), t('hostStarts')];
      if (p === 'huddle') return ['happy', 'team', t('rushHow')];
      if (p === 'rush') { if (!on) return ['nervous', v.light, t('boardPlays')]; const slip = m.v.slipped.includes(m.id); return [slip ? 'out' : v.light === 'go' ? 'happy' : 'nervous', v.light, slip ? t('slipMe') : esc(T.team(m.v.team[m.id])), '', `<button data-a="tap" class="k tap">${t({ go: 'tapGo', wait: 'tapWait', stop: 'tapStop' }[v.light])}</button><p class="hits"></p>`]; }
      if (p === 'rushed') return m.alive ? ['happy', 'gold', t('teamWins'), t('fewSlips')] : ['out', '', t('teamLost'), more];
      if (p === 'bell') return ['idle', '', t('oneShare'), t('sellOnce')];
      if (v.game === 'sell') {
        if (!m.sale) return m.auto ? ['nervous', '', t('boardPlays')] : ['nervous', '', '', t('sellOnce'), `<button data-a="sell" class="k sell">${t('sellNow')}</button>`];
        const at = t('soldAt', T.baht(m.sale.p));
        return p === 'closed' ? (m.top ? ['happy', 'gold', t('youWin'), at] : ['out', '', at, t('outNow') + (more ? '. ' + more : '')]) : [m.top ? 'happy' : 'out', m.top ? 'gold' : '', at, m.rank ? t('rankNow', m.rank, v.sold) : ''];
      }
      if (v.game === 'guess') {
        if (p === 'guess') return m.guess ? ['happy', '', t('sentMe', T.num(m.guess.n))] : ['idle', '', t('typeUp')];
        const g = m.guess ? t('youGuessed', T.num(m.guess.n)) : '';
        return p === 'locked' ? ['nervous', '', g, t('watchCount')] : m.top ? ['happy', 'gold', g, p === 'answer' ? t('youWin') : t('closeNow')] : [p === 'answer' ? 'out' : 'nervous', '', g, p === 'answer' ? t('outNow') : t('closeNot')];
      }
      if (p === 'cut') return v.out.includes(m.id) ? ['out', 'dark', t('lightGone'), more] : m.alive ? ['happy', 'gold', v.cutDone ? t('youWin') : t('lightOn'), v.cutDone ? t('boxSoon') : t('holdUp')] : ['out', '', t('outNow'), more];
      if (p === 'reveal' && age < DRUM && m.pick != null) return ['nervous', '', `${t(m.auto ? 'boardPicked' : 'youPicked')} ${esc(T.side(v, m.pick))}`];
      if (!m.alive) return ['out', p === 'reveal' && m.pick != null ? 'dark' : '', t('outNow'), more];
      if (p === 'reveal') return ['happy', 'gold', t('stillThere'), t('leftFor', v.in, v.n)];
      if (p === 'locked') return ['nervous', '', `${t(m.auto ? 'boardPicked' : 'youPicked')} ${esc(T.side(v, m.pick))}`, t('leftFor', v.in, v.n)];
      return m.pick == null ? ['idle', '', t('tapSide'), t('leftFor', v.in, v.n)] : ['happy', '', `${t('youPicked')} ${esc(T.side(v, m.pick))}`, t('change')];
    }

    /* Only this guest's own moments sound and shake: in the room, the ringing phones are the winners. */
    function feel(tone, drum) {
      if (own === false || !was) return;
      const shake = (x) => { try { if (navigator.vibrate && !calm.matches) navigator.vibrate(x); } catch (e) { /* not on this phone */ } };
      if (v.light && v.light !== was.light) { (v.light === 'stop' ? sound.slam : sound.tick)(); shake(v.light === 'stop' ? [90, 40, 90] : 30); }
      const slip = v.phase === 'rush' && m.v.slipped.includes(m.id); if (slip && !was.slip) { sound.off(); shake(300); }
      if (tone === 'gold' && was.tone !== 'gold' && !(m.w && was.won)) { const big = m.w && m.w.prize; (big ? sound.grand : sound.good)(); shake(big ? [120, 60, 120, 60, 300] : 80); if (m.w || v.cutDone) bits(); }
      else if (m.w && m.w.prize && !was.won) { sound.grand(); shake([120, 60, 120, 60, 300]); bits(); }
      if (tone === 'dark' && was.tone !== 'dark') { sound.off(); shake(200); }
      const s = m.v.left == null ? 9 : Math.ceil(m.v.left / 1000), todo = (v.phase === 'pick' && m.alive && m.pick == null) || (v.phase === 'guess' && m.pool && !m.guess);
      if (todo && s <= 3 && s > 0 && s !== tickAt) { tickAt = s; sound.tick(); shake(20); } if (!todo) tickAt = 0;
    }
    function bits() { if (calm.matches) return; $('.bits').innerHTML = Array.from({ length: 34 }, (_, i) => `<i style="left:${Math.random() * 100}%;--c:${['#ff6b4a', '#fff', '#58cfae', '#79b8ff', '#3b2170'][i % 5]};--d:${(Math.random() * 0.7).toFixed(2)}s;--t:${(1.8 + Math.random() * 1.6).toFixed(2)}s;--x:${Math.round(Math.random() * 120 - 60)}px"></i>`).join(''); setTimeout(() => { $('.bits').innerHTML = ''; }, 4500); }

    function render(mine, shown) {
      if (!mine || !shown) return;
      if (m && m.id !== mine.id) { was = null; key = ''; }
      m = { ...mine, alive: mine.v.alive.length > 0 }; v = shown;
      if (v.lamp !== lamp) { lamp = v.lamp; lit = performance.now(); }
      const step = [v.r, v.phase, v.q, m.id].join('/');
      if (el.dataset.step !== step) { late = !el.dataset.step || !was; el.dataset.step = step; since = performance.now(); }
      const age = late || calm.matches ? 1e9 : performance.now() - since;   // a page that opens in the middle gets the result at once
      const now = [T.lang, step, v.phase === 'lobby' && v.pool.join(), v.winners && JSON.stringify([v.winners, v.swaps])].join('|');
      if (now !== key) { key = now; stage.dataset.p = v.phase; stage.dataset.g = v.game || ''; stage.innerHTML = scene(); stage.scrollTop = 0; }
      live(age);
      const [mood, tone, big, small, button] = you(age), html = `<div class="me2 ${mood} ${button ? 'small' : ''}">${root.Cast.svg(m.id, mood, !button)}</div><div class="say">${big ? `<h2>${big}</h2>` : ''}${small ? `<p>${small}</p>` : ''}</div>${button || ''}`;
      if (html !== low) { const at = document.activeElement && dock.contains(document.activeElement) ? document.activeElement.dataset.a : ''; low = html; dock.innerHTML = html; dock.classList.toggle('busy', !!button); if (at) { const b = dock.querySelector(`[data-a="${at}"]`); if (b) b.focus(); } }
      if (m.hits) put('.hits', t('hits', ...m.hits));
      if (el.dataset.tone !== tone) el.dataset.tone = tone; el.style.setProperty('--team', TEAM[(m.v.team || {})[m.id]] || '');
      put('header b', m.p.name); put('header strong', v.phase !== 'lobby' && v.phase !== 'end' && m.v.left != null ? Math.ceil(m.v.left / 1000) : '');
      const bar = $('.bar'); bar.style.visibility = m.v.left == null || !FULL[v.phase] ? 'hidden' : 'visible'; if (m.v.left != null) bar.firstChild.style.width = Math.min(100, (m.v.left / (FULL[v.phase] || 1)) * 100) + '%';
      el.classList.toggle('hot', m.v.left != null && m.v.left < 5500 && v.phase !== 'rush'); put('.hush', v.paused ? t('paused') : ''); $('.hush').hidden = !v.paused;
      feel(tone); was = { light: v.light, tone, won: !!(m.w && m.w.prize) || !!m.won, slip: v.phase === 'rush' && m.v.slipped.includes(m.id) };
    }

    const does = { sell: () => ({ type: 'sell', beat: m.v.beat }), pick: (b) => ({ type: 'pick', choice: +b.dataset.c }), keep: () => ({ type: 'answer', risk: false }), risk: () => ({ type: 'answer', risk: true }) };
    const tap = () => act({ type: 'tap', id: m.id, n: 1, lamp, late: Math.round(performance.now() - lit) });
    if (own !== false) {
      el.addEventListener('click', (e) => { const b = e.target.closest('button'), f = b && does[b.dataset.a]; if (f) act({ ...f(b), id: m.id }); });
      el.addEventListener('pointerdown', (e) => { if (e.target.closest('.tap')) { e.preventDefault(); tap(); } });
      el.addEventListener('keydown', (e) => { if (e.target.closest('.tap') && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) tap(); } });
      el.addEventListener('submit', (e) => { e.preventDefault(); if (act({ type: 'guess', id: m.id, n: e.target.n.value.replace(/[,\s]/g, '') }) !== false) e.target.n.blur(); });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    } else el.inert = true;
    return { render, relang() { key = low = ''; } };
  }
  root.Solo = { make };
})(globalThis);
