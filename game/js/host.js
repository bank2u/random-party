/* The host's desk: where the game is, who is with us, and one main button. */
(function (root) {
  'use strict';
  const T = root.Text, E = root.Engine, t = (...a) => T.t(...a), { esc } = root.Screen;
  let el, act, look, opts = {}, tab = 'guests', own = false, find = '', sig = {}, me = null, s = null;
  const $ = (q) => el.querySelector(q);

  function shell() {
    sig = {};
    el.innerHTML = `<div class="drive"><button id="go" class="btn main"></button><button id="pause" class="btn"></button><button id="more" class="btn">${t('more')}</button><p class="cue" hidden></p></div>
      <ol class="rounds"></ol><dl class="stats"></dl>
      <div class="desk"><div class="tabs" role="tablist">${['guests', 'prizes', 'history'].map((k) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${t(k)}</button>`).join('')}<label class="switch"><input type="checkbox" id="phones"> ${t('noScreen')}</label><label class="switch"><input type="checkbox" id="risk"> ${t('riskOn')}</label></div>
      <div class="pane" data-pane="guests"><div class="chosen"></div><div class="search"><input id="find" type="search" placeholder="${t('find')}" aria-label="${t('find')}" value="${esc(find)}"><form id="add"><input id="newname" maxlength="40" placeholder="${t('newName')}" aria-label="${t('newName')}"><button class="btn">${t('addGuest')}</button></form></div><ul class="people"></ul></div>
      <div class="pane" data-pane="prizes"><form class="quiz"></form><ul class="gifts"></ul></div><div class="pane" data-pane="history"><ul class="log"></ul></div></div>`;
    show();
  }
  function show() { el.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== tab; }); el.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab)); }
  const once = (k, v, f) => { const j = JSON.stringify([T.lang, v]); if (sig[k] !== j) { sig[k] = j; f(); } };

  function doing() {
    const todo = s.todo, game = s.rounds[Math.max(0, s.r)].game;
    if (!todo) return s.phase === 'end' ? t('do_done') : t('do_wait');
    if (todo === 'round') return t('do_round', s.r + 2);
    if (todo === 'pick') return s.phase === 'reveal' ? t(game === 'bulls' ? 'do_againBulls' : 'do_again') : t({ doors: 'do_pickDoors', lift: 'do_pickLift' }[game] || 'do_pick');
    if (todo === 'close' && game === 'lift') return t('do_closeLift');
    return t('do_' + todo);
  }
  /* with no big screen the host is the voice of the show: what to say now, and what is happening on the phones */
  function cue(v) {
    const p = v.phase, k = p === 'pick' || p === 'locked' ? `q_${v.game}_${p}` : p === 'reveal' ? (v.stay == null ? 'q_same' : 'q_reveal') : p === 'winners' && v.slow ? 'q_slow' : 'q_' + p;
    if (!T.words[k]) return [t('q_draft')];
    const a = { pick: () => [T.side(v, 0), T.side(v, 1)], guess: () => [T.two(v.ask)], reveal: () => (v.stay == null ? [] : [T.side(v, v.stay), v.alive.length, v.n]), intro: () => [t(v.game + 'How')], rushed: () => [T.team(v.first)], answer: () => [T.num(v.count), T.two(v.unit)] }[p];
    return [t(k, ...(a ? a() : [])), T.words[k + '_'] ? t(k + '_') : ''];
  }
  /* where each guest stands, in one word */
  function status(p, v) {
    const g = s.g;
    if (p.won) return ['win', T.two(s.rounds[p.won.r].prizes[p.won.prize])];
    if (!p.here) return ['absent', t('st_absent')];
    if (!g || s.phase === 'end' || s.phase === 'intro' || !g.pool.includes(p.id)) return ['wait', t('st_wait')];
    if (v.winners) return v.alive.includes(p.id) ? ['win', t('st_win')] : ['out', t('st_out')];
    if (v.skipped && v.skipped.includes(p.id)) return ['out', t('st_skip')];
    if (v.game === 'balloon') return s.phase === 'ready' ? (g.hold[p.id] ? ['done', t('st_done')] : ['todo', t('st_todo')]) : v.released.includes(p.id) ? [v.lead.includes(p.id) ? 'done' : 'out', v.lead.includes(p.id) ? t('st_done') : t('st_out')] : s.phase === 'popped' ? ['out', t('st_out')] : ['in', t('st_in')];
    if (v.phase === 'huddle' || v.phase === 'rush') return ['in', T.team(v.team[p.id])];
    if (v.phase === 'trade' || v.phase === 'closed') return g.sold[p.id] ? ['done', T.baht(g.sold[p.id].p)] : ['todo', t('st_todo')];
    if (g.guess && v.game === 'guess') return g.guess[p.id] ? ['done', T.num(g.guess[p.id].n)] : ['todo', t('st_todo')];
    if (!v.alive.includes(p.id)) return ['out', t('st_out')];
    if (s.phase === 'pick') return g.picks[p.id] == null ? ['todo', t('st_todo')] : ['done', t('st_done')];
    return ['in', t('st_in')];
  }

  function render(state, who) {
    s = state; me = who;
    const v = s.view, g = s.g, todo = s.todo, here = s.guests.filter((p) => p.here), total = s.rounds.reduce((n, r) => n + r.prizes.length, 0), prev = s.guests.filter((p) => p.won).length;
    const go = $('#go'), label = doing(); if (go.textContent !== label) go.textContent = label; go.disabled = !todo || s.paused;
    const pa = $('#pause'), pl = t(s.paused ? 'resume' : 'pause'); if (pa.textContent !== pl) pa.textContent = pl; pa.disabled = s.phase === 'lobby' || s.phase === 'end';
    $('#more').disabled = !(g && g.endsAt); $('#risk').checked = s.risk; $('#phones').checked = s.phones; $('.cue').hidden = !s.phones; if (s.phones) once('cue', cue(v), () => { const [say, look] = cue(v); $('.cue').innerHTML = `<b>${esc(say)}</b>${look ? `<span>${esc(look)}</span>` : ''}`; });
    once('rounds', [s.r, s.phase === 'end', s.rounds], () => { $('.rounds').innerHTML = s.rounds.map((r, i) => `<li class="${i < s.r || s.phase === 'end' ? 'past' : i === s.r ? 'now' : ''}"><b>${i + 1}</b>${i > s.r ? `<select data-round="${i}" aria-label="${t('round', i + 1, s.rounds.length)}">${(opts.drafts ? E.GAMES : E.LIVE).concat(opts.drafts || E.LIVE.includes(r.game) ? [] : r.game).map((k) => `<option value="${k}" ${k === r.game ? 'selected' : ''}>${t(k)}</option>`).join('')}</select>` : `<span>${t(r.game)}</span>`}<small>${t('prizesN', r.prizes.length)}</small></li>`).join(''); });
    const alive = v.alive || [], acted = !g ? 0 : s.phase === 'pick' ? alive.filter((id) => g.picks[id] != null).length : s.phase === 'trade' ? v.sales.length : s.phase === 'guess' ? v.done.length : s.phase === 'ready' ? v.holding.length : s.phase === 'blow' ? v.released.length : null;
    const st = [['s_here', `${here.length}/${s.guests.length}`], ['s_phone', `${here.filter((p) => p.phone === 'on').length}/${here.length}`], ['s_acted', acted == null || !g ? '–' : `${acted}/${alive.length}`], ['s_in', !g || s.phase === 'end' ? '–' : s.phase === 'blow' ? v.holding.length : alive.length], ['s_prizes', total - prev]];
    once('stats', st, () => { $('.stats').innerHTML = st.map(([k, n]) => `<div><dt>${t(k)}</dt><dd>${n}</dd></div>`).join(''); });

    const q = find.trim().toLowerCase(), rows = s.guests.filter((p) => !q || p.name.toLowerCase().includes(q)).map((p) => [p.id, p.name, p.phone, p.here, ...status(p, v), p.id === me]);
    once('people', rows, () => {
      const ul = $('.people'), at = ul.scrollTop, had = ul.contains(document.activeElement) ? document.activeElement.dataset.id : null;
      ul.innerHTML = rows.map(([id, name, phone, on, k, word, mine]) => `<li><button data-id="${id}" class="${k}" aria-pressed="${mine}"><b>${esc(name)}</b><i class="${on ? phone : 'none'}" title="${t('p_' + phone)}"></i><span>${esc(word)}</span></button></li>`).join('');
      ul.scrollTop = at; if (had) { const b = ul.querySelector(`[data-id="${had}"]`); if (b) b.focus({ preventScroll: true }); }
    });
    const p = E.guest(s, me), can = { sell: s.phase === 'trade' && !g.sold[me], guess: s.phase === 'guess' && alive.includes(me), pick: s.phase === 'pick' && alive.includes(me), ready: s.phase === 'ready', w: v.winners && v.winners.some((w) => w.id === me) && !(p.won && p.got) };
    if (p) once('chosen', [p, can, g && g.picks[me], g && g.guess && g.guess[me], g && g.answers[me], s.phase, s.paused], () => {
      const b = (a, label, x) => `<button class="btn" data-do="${a}" ${x || ''} ${s.paused && a !== 'here' ? 'disabled' : ''}>${label}</button>`;
      $('.chosen').innerHTML = `<b>${esc(p.name)}</b><span>${t('p_' + p.phone)}</span>` + (!p.won ? b('here', p.here ? t('undoIn') : t('checkIn')) : '') + (opts.qr && p.here ? b('qr', t('showQr')) : '')
        + (can.pick ? `<em>${t('playFor')}</em>` + Array.from({ length: E.choices(s) }, (_, d) => b('pick', E.choices(s) === 4 ? d + 1 : esc(T.side(v, d)), `data-c="${d}" aria-pressed="${g.picks[me] === d}"`)).join('') : '')
        + (can.sell ? `<em>${t('playFor')}</em>` + b('sell', t('sellNow')) : '') + (can.guess ? `<em>${t('playFor')}</em><form id="for"><input name="n" inputmode="numeric" aria-label="${t('yourGuess')}" value="${g.guess[me] ? g.guess[me].n : ''}"><button class="btn">${t('send')}</button></form>` : '')
        + (s.phase === 'offer' && can.w ? `<em>${t('playFor')}</em>` + b('keep', t('keeping'), `aria-pressed="${g.answers[me] === false}"`) + b('risk', t('risking'), `aria-pressed="${g.answers[me] === true}"`) : '') + (can.w ? b('redraw', t('redraw')) : '');
    });
    once('quiz', [s.quiz, s.rounds.some((r) => r.game === 'guess')], () => {
      if (own) return;                                             // typed here just now: leave the fields and the cursor alone
      const f = (k, w, v, x) => `<label class="${w}">${t(k)}<input name="${w}" value="${esc(v)}" ${x || ''}></label>`, q = s.quiz;
      $('.quiz').hidden = !s.rounds.some((r) => r.game === 'guess');
      $('.quiz').innerHTML = `<h3>${t('quizTitle')}</h3>${f('quizAsk', 'ask', T.two(q.ask), 'maxlength="120"')}${f('quizAnswer', 'answer', q.answer, 'inputmode="numeric" maxlength="11"')}${f('quizUnit', 'unit', T.two(q.unit), 'maxlength="24"')}<p>${t('quizNote')}</p>`;
    });
    const gifts = s.rounds.map((r, i) => r.prizes.map((x, k) => { const o = s.guests.find((y) => y.won && y.won.r === i && y.won.prize === k); return [x, o ? o.id : 0, o ? o.name : '', o ? o.got : false]; }));
    once('gifts', gifts, () => { $('.gifts').innerHTML = gifts.map((r, i) => `<li><h3>${t('round', i + 1, gifts.length)}</h3><ul>${r.map(([x, id, name, got]) => `<li><span>${esc(T.two(x))}</span>${id ? `<label><input type="checkbox" data-got="${id}" ${got ? 'checked' : ''}> <b>${esc(name)}</b></label>` : `<i>${t('nobody')}</i>`}</li>`).join('')}</ul></li>`).join(''); });
    once('log', s.log.length, () => { $('.log').innerHTML = s.log.slice().reverse().map((l) => `<li><time>${Math.floor(l.t / 60000)}:${String(Math.floor(l.t / 1000) % 60).padStart(2, '0')}</time> ${esc(t('l_' + l.key, ...l.args))}</li>`).join('') || `<li>${t('nobody')}</li>`; });
  }

  function attach(node, send, choose, more) {
    el = node; act = send; look = choose; opts = more || {}; shell();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'go') act({ type: 'next' }); else if (b.id === 'pause') act({ type: 'pause' }); else if (b.id === 'more') act({ type: 'more' });
      else if (b.dataset.tab) { tab = b.dataset.tab; show(); } else if (b.dataset.id) look(+b.dataset.id);
      else if (b.dataset.do) { const d = b.dataset.do; if (d === 'sell') act({ type: 'sell', id: me }); if (d === 'qr') opts.qr(me); if (d === 'here') { const on = !E.guest(s, me).here; act({ type: 'here', id: me, on }); if (on && opts.qr) opts.qr(me); } if (d === 'pick') act({ type: 'pick', id: me, choice: +b.dataset.c }); if (d === 'keep' || d === 'risk') act({ type: 'answer', id: me, risk: d === 'risk' }); if (d === 'redraw') act({ type: 'redraw', id: me }); }
    });
    el.addEventListener('input', (e) => { if (e.target.id === 'find') { find = e.target.value; render(s, me); } });
    el.addEventListener('change', (e) => { const x = e.target; if (x.closest('.quiz')) { const f = $('.quiz'); own = true; const ok = act({ type: 'quiz', ask: f.ask.value, unit: f.unit.value, answer: f.answer.value.replace(/[,\s]/g, '') }); own = false; if (ok === false) { sig.quiz = ''; render(s, me); } return; } if (x.id === 'phones') act({ type: 'mode', phones: x.checked }); if (x.id === 'risk') act({ type: 'risk', on: x.checked }); if (x.dataset.round) act({ type: 'game', round: +x.dataset.round, game: x.value }); if (x.dataset.got) act({ type: 'got', id: +x.dataset.got, on: x.checked }); });
    el.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.id === 'for') { act({ type: 'guess', id: me, n: e.target.n.value.replace(/[,\s]/g, '') }); return; } if (e.target.id !== 'add') return; const i = $('#newname'); if (act({ type: 'add', name: i.value })) i.value = ''; });
  }
  root.Host = { attach, render, relang: shell };
})(globalThis);
