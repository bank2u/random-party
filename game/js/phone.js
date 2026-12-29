/* What one guest holds. It draws from the public view plus that guest's own state. */
(function (root) {
  'use strict';
  const T = root.Text, t = (...a) => T.t(...a), { esc } = root.Screen;
  let el, act, key = '', id = null, pressed = false;

  /* the guest's own part of the state, as a server would send it to that phone only */
  function mine(s, who) {
    const p = root.Engine.guest(s, who), g = s.g, v = root.Engine.view(s);
    const w = v.winners && v.winners.find((x) => x.id === who), won = v.taken && v.taken.find((x) => x.id === who);
    return { p, v, w, won: won && T.two(won.prize), pool: !!g && g.pool.includes(who), alive: !!v.alive && v.alive.includes(who), pick: g && g.picks[who] != null ? g.picks[who] : null, auto: !!(g && g.auto[who]), hold: !!(g && g.hold && g.hold[who]), rel: !!v.released && v.released.includes(who), lead: !!v.lead && v.lead.includes(who), risked: v.swaps && v.swaps.some((x) => x.from === who), sale: g && g.sold && g.sold[who], guess: g && g.guess && g.guess[who], top: !!v.board && v.board.some((x) => x.id === who), pay: s.r };
  }
  const say = (mood, big, small, tone) => ({ mood, tone, html: `<h2>${big}</h2>${small ? `<p>${small}</p>` : ''}` });

  function screen(m) {
    const { v, p } = m, picked = () => (['doors', 'lift'].includes(v.game) ? T.gate(v, m.pick) : esc(T.side(v, m.pick)));
    if (m.won) return say('happy', `${t('youWon')}<br><strong>${esc(m.won)}</strong>`, t('collect'), 'gold');
    if (!p.here) return say('idle', t('notHere'));
    if (v.phase === 'lobby') return say('idle', t('waitStart'));
    if (v.phase === 'end') return say('idle', t('outEnd'));
    if (m.risked) return say('nervous', t('riskedMe'), t('backNext'));
    if (v.winners) {
      if (!m.w) return say('out', t('outNow'), v.last ? '' : t('backNext'));
      const prize = m.w.prize && esc(T.two(m.w.prize));
      if (v.phase === 'offer') {
        if (m.w.risk != null) return say(m.w.risk ? 'nervous' : 'happy', m.w.risk ? t('risking') : t('keeping'), t('change'), m.w.risk ? 'coral' : 'gold');
        return { mood: 'happy', tone: 'gold', html: `<h2>${t('youWon')}<br><strong>${prize}</strong></h2><div class="keys two"><button data-a="keep" class="k ink">${t('keep')}</button><button data-a="risk" class="k line">${t('risk')}</button></div><p>${t('riskNote')}</p>` };
      }
      return prize ? say('happy', `${t('youWon')}<br><strong>${prize}</strong>`, '', 'gold') : say('happy', t('youWin'), t('boxOpens'), 'gold');
    }
    if (!m.pool) return say('idle', t('waitStart'));
    if (v.phase === 'intro') return say('idle', t(v.game), t(v.game + 'How'));
    if (v.phase === 'pick') {
      const ask = v.alive.includes(id);
      if (!ask) return say('out', t('outNow'), v.last ? '' : t('backNext'));
      const gates = ['doors', 'lift'].includes(v.game), opts = gates ? root.Screen.DOOR.map((c, d) => `<button data-a="pick" data-c="${d}" class="k gate" style="--c:${c}" aria-pressed="${m.pick === d}"><b>${d + 1}</b></button>`) : [0, 1].map((d) => `<button data-a="pick" data-c="${d}" class="k s${d} ${v.game}" aria-pressed="${m.pick === d}">${esc(T.side(v, d))}</button>`);
      return { mood: m.pick == null ? 'idle' : 'happy', html: `<h2>${esc(v.game === 'bulls' ? t('askBulls', T.stock(v.stock)) : t({ doors: 'pickDoor', lift: 'pickLift' }[v.game] || 'askMinority'))}</h2><div class="keys ${gates ? 'four' : 'two'}">${opts.join('')}</div><p>${m.pick == null ? (v.game === 'doors' ? t('fewer') : '') : `${t('youPicked')} ${picked()}. ${t('change')}`}</p>` };
    }
    if (v.team) {
      const k = v.team[id], badge = `<span class="crew" style="--c:${root.Screen.TEAM[k]}">${esc(T.team(k))}</span>`;
      if (v.phase === 'huddle') return say('happy', `${t('yourTeam')}<br>${badge}`, t('rushHow'));
      if (v.phase === 'rushed') return m.alive ? say('happy', t('teamWins'), t('fewSlips'), 'gold') : say('out', t('teamLost'), v.last ? '' : t('backNext'));
      if (v.phase === 'rush') return p.phone !== 'on' ? say('nervous', badge, t('boardPlays')) : { mood: v.slipped.includes(id) ? 'out' : v.light === 'go' ? 'happy' : 'nervous', tone: v.light, html: `<h2>${v.slipped.includes(id) ? t('slipMe') : badge}</h2><button data-a="tap" class="k hold tap">${t({ go: 'tapGo', wait: 'tapWait', stop: 'tapStop' }[v.light])}</button><p class="hits"></p>` };
    }
    if (v.game === 'sell') {
      if (v.phase === 'bell') return say('idle', t('oneShare'), t('sellOnce'));
      const at = m.sale && T.baht(m.sale.p);
      if (!m.sale) return m.auto ? say('nervous', t('boardPlays'), t('lookUp')) : { mood: 'nervous', html: `<h2><strong class="now"></strong></h2><button data-a="sell" class="k hold">${t('sellNow')}</button><p>${t('sellOnce')}</p>` };
      return m.top ? say('happy', t('soldAt', at), v.phase === 'closed' ? t('youWin') : t('soldTop'), 'gold') : say('out', t('soldAt', at), t('soldLow'));
    }
    if (v.game === 'guess') {
      const mineIs = m.guess && T.num(m.guess.n);
      if (v.phase === 'guess') return { mood: m.guess ? 'happy' : 'idle', html: `<h2 class="ask">${esc(T.two(v.ask))}</h2><form class="keys"><label>${t('yourGuess')} (${esc(T.two(v.unit))})<input name="n" inputmode="numeric" autocomplete="off" maxlength="11" value="${m.guess ? m.guess.n : ''}"></label><button data-a="guess" class="k s1">${t('send')}</button></form><p>${m.guess ? t('sentMe', mineIs) : ''}</p>` };
      if (v.phase === 'locked') return say('nervous', t('youGuessed', mineIs), t('lookUp'));
      return m.top ? say('happy', t('youGuessed', mineIs), v.phase === 'answer' ? t('youWin') : t('closeNow'), 'gold') : say(v.phase === 'answer' ? 'out' : 'nervous', t('youGuessed', mineIs), v.phase === 'answer' ? t('outNow') : t('closeNot'));
    }
    if (v.game === 'balloon') {
      if (v.skipped.includes(id)) return say('out', t('skippedMe'), t('skippedWhy'));
      if (v.phase === 'popped') return m.lead ? say('happy', t('youWin'), t('boxOpens'), 'gold') : m.rel ? say('out', t('passed'), t('backNext')) : say('out', t('popped'), t('backNext'), 'coral');
      if (m.rel) return m.lead ? say('happy', t('letGoAt'), t('inLead'), 'gold') : say('out', t('letGoAt'), t('passed'));
      if (v.phase === 'blow' && m.auto) return say('nervous', t('boardPlays'), t('lookUp'));
      const risky = v.phase === 'blow' && v.blown >= root.Engine.TIME.popMin, big = risky ? t('danger') : v.phase === 'blow' ? t('notYet') : m.hold ? t('dontLet') : t('getReady');
      return { mood: m.hold && v.phase === 'blow' ? 'nervous' : m.hold ? 'happy' : 'idle', tone: risky ? 'coral' : '', big, html: `<h2>${big}</h2><button data-a="hold" class="k hold ${m.hold ? 'down' : ''}">${m.hold ? t('holdingMe') : t('holdMe')}</button>${v.phase === 'ready' ? `<p>${m.hold ? t('allSet') : t('orOut')}</p>` : ''}` };
    }
    const gone = !m.alive || (v.phase === 'reveal' && v.stay != null && m.pick !== v.stay);
    if (gone) return say('out', t('outNow'), v.last ? '' : t('backNext'));
    if (v.phase === 'locked' || v.phase === 'run') return say('nervous', `${t(m.auto ? 'boardPicked' : 'youPicked')}<br><strong>${picked()}</strong>`, t('lookUp'));
    if (v.phase === 'cut' && v.cutDone) return say('happy', t('youWin'), t('boxOpens'), 'gold');
    return say(v.phase === 'reveal' ? 'happy' : 'nervous', t('stillThere'), t('lookUp'), 'gold');
  }

  function render(s, who) {
    if (who !== id && pressed) pressed = false;
    id = who;
    const m = mine(s, who); if (!m.p) return;
    const o = screen(m), now = [T.lang, who, m.p.name, o.mood, o.tone, o.html].join('|');
    const left = m.v.left, bar = el.querySelector('.bar i'); 
    if (now !== key) {
      const was = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.a + (document.activeElement.dataset.c || '') : null;
      key = now; el.dataset.tone = o.tone || '';
      const hold = pressed && el.querySelector('.hold');
      if (hold && o.html.includes('data-a="hold"')) {                 // keep the pressed button in place, or the finger loses it
        el.querySelector('h2').textContent = o.big; { const p = el.querySelector('.talk p'); if (p) p.textContent = m.v.phase === 'ready' ? t('allSet') : ''; } hold.classList.add('down'); hold.textContent = t('holdingMe'); el.querySelector('.me').innerHTML = root.Cast.svg(who, o.mood, true);
      } else {
        el.innerHTML = `<header><b>${esc(m.p.name)}</b><strong class="secs"></strong><span class="bar"><i></i></span></header><div class="me ${o.mood}">${root.Cast.svg(who, o.mood, true)}</div><div class="talk">${o.html}</div>`;
        { const q = el.querySelector('.ask'); if (q) q.style.fontSize = q.textContent.length > 60 ? '19px' : '23px'; }
        if (was) { const b = [...el.querySelectorAll('button')].find((x) => x.dataset.a + (x.dataset.c || '') === was); if (b) b.focus(); }
      }
    }
    const hits = el.querySelector('.hits'); if (hits && s.g.taps) { const x = t('hits', s.g.taps[who] || 0, s.g.slips[who] || 0); if (hits.textContent !== x) hits.textContent = x; }
    const px = el.querySelector('.now'); if (px && m.v.chart) { const x = t('priceNow', T.baht(m.v.chart[m.v.chart.length - 1])); if (px.textContent !== x) px.textContent = x; }
    const n = el.querySelector('.secs'), sec = left == null || m.v.phase !== 'ready' ? '' : String(Math.ceil(left / 1000)); if (n && n.textContent !== sec) n.textContent = sec;
    const i = el.querySelector('.bar i') || bar; if (i) { i.parentNode.style.visibility = left == null ? 'hidden' : 'visible'; if (left != null) i.style.width = Math.min(100, left / ({ pick: 200, trade: 400, rush: 450, huddle: 90, guess: 300, bell: 50 }[m.v.phase] || 100)) + '%'; }
  }
  function attach(node, send) {
    el = node; act = send;
    const letGo = () => { if (pressed) { pressed = false; act({ type: 'release', id }); } };
    const press = () => { if (!pressed) { pressed = true; if (act({ type: 'hold', id }) === false) pressed = false; } };
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'sell') act({ type: 'sell', id }); if (b.dataset.a === 'pick') act({ type: 'pick', id, choice: +b.dataset.c }); if (b.dataset.a === 'keep' || b.dataset.a === 'risk') act({ type: 'answer', id, risk: b.dataset.a === 'risk' }); });
    const hit = () => act({ type: 'tap', id });
    el.addEventListener('pointerdown', (e) => { if (e.target.closest('.tap')) { e.preventDefault(); hit(); return; } if (e.target.closest('.hold')) { e.preventDefault(); press(); } });
    addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo); addEventListener('blur', letGo);
    el.addEventListener('submit', (e) => { e.preventDefault(); act({ type: 'guess', id, n: e.target.n.value.replace(/[,\s]/g, '') }); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('keydown', (e) => { if (e.target.closest('.tap') && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) hit(); return; } if (e.target.closest('.hold') && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) press(); } });
    addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') letGo(); });
  }
  root.Phone = { attach, render, relang() { key = ''; } };
})(globalThis);
