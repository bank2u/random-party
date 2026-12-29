/* Try one game: a strip that says what to do now, what is going on, and why you won or lost. Only for the trial. */
(function (root) {
  'use strict';
  const T = root.Text, E = root.Engine, t = (...a) => T.t(...a), { esc } = root.Screen;
  const PRIZES = { balloon: ['Earbuds|หูฟังไร้สาย', 'Kettle|กาต้มน้ำ', 'Speaker|ลำโพง', 'Buffet for two|บุฟเฟต์สองที่', 'Keyboard|คีย์บอร์ด'], doors: ['Robot vacuum|หุ่นยนต์ดูดฝุ่น', 'Tablet|แท็บเล็ต', '55-inch TV|ทีวี 55 นิ้ว', 'Gold necklace|สร้อยคอทองคำ'] };
  const after = (g) => { const list = E.LIVE.includes(g) ? E.LIVE : E.GAMES.filter((x) => !E.LIVE.includes(x)); return list[(list.indexOf(g) + 1) % list.length]; };
  let el, key = '';

  function make(game) { const d = root.Sample.make(); d.rounds = [{ game, prizes: PRIZES[game] || PRIZES[game === 'lift' ? 'doors' : 'balloon'] }]; const s = E.create(d); E.act(s, { type: 'next' }, Math.random, 1); return s; }

  /* The doors wait until you have picked one. The balloon waits for nobody, as at the party. */
  function pace(s, me) {
    const g = s.g;
    if (s.phase === 'pick' && g.alive.includes(me) && g.picks[me] == null) g.endsAt = s.t + E.TIME.pick;
    if (s.phase === 'guess' && !g.guess[me]) g.endsAt = s.t + E.TIME.guess;
  }

  /* the games that are easy to follow share one set of words */
  function plain(s, me) {
    const v = E.view(s), g = s.g, n = v.n, todo = E.step(s), inn = v.alive.includes(me), top = v.board && v.board.some((x) => x.id === me);
    const on = { lock: 'c_lock', reveal: 'do_reveal', run: 'do_run', roll: 'do_roll', close: 'do_closeLift', cut: 'c_dLights', huddle: 'do_huddle', winners: 'c_show', pick: v.game === 'bulls' ? 'do_againBulls' : 'do_again' }[todo], go = on && t(on);
    const goal = { minority: ['c_mGoal', 'c_mMore'], bulls: ['c_uGoal', 'c_uMore'], lift: ['c_lGoal', 'c_lMore'], sell: ['c_sGoal', 'c_sMore'], guess: ['c_gGoal', 'c_gMore'], rush: ['c_rGoal', 'c_rMore'] }[v.game];
    switch (v.phase) {
      case 'intro': return [t(goal[0]), t(goal[1], n), t('c_start')];
      case 'pick': case 'guess': {
        const did = v.phase === 'guess' ? g.guess[me] : g.picks[me] != null;
        if (v.phase === 'pick' && !inn) return [t('c_out'), t('c_left', v.alive.length, n), t('c_lock')];
        return did ? [t('c_picked'), t('c_pickedMore'), t('c_lock')] : [t('c_pickNow'), t('c_pickWait')];
      }
      case 'locked': return [t('c_lockedAll'), t(goal[1], n), go];
      case 'run': return [t(v.chart[v.chart.length - 1] > 0 ? 'c_runUp' : 'c_runDown'), t('c_runMore')];
      case 'reveal': case 'closing': return [t(inn ? 'c_in' : 'c_out'), t('c_left', v.alive.length, n), go];
      case 'huddle': return [t('c_rTeam', T.team(v.team[me])), t(goal[1], n)];
      case 'rush': return v.light === 'go' ? [t('c_rGo'), t('c_rGoMore')] : v.light === 'wait' ? [t('c_rWait'), t('c_rWaitMore')] : [t(v.slipped.includes(me) ? 'slipMe' : 'c_rStop'), t(goal[1], n)];
      case 'rushed': return [t(inn ? 'teamWins' : 'teamLost'), t('c_rEnd', T.team(v.first), v.score[v.first], v.score[v.team[me]]), go];
      case 'bell': return [t('c_sBell'), t(goal[1], n)];
      case 'trade': return !g.sold[me] ? [t('c_sGo'), t('c_sGoMore')] : top ? [t('c_sTop', n), t('c_sTopMore')] : [t('soldLow'), t('soldAt', T.baht(g.sold[me].p))];
      case 'closed': return [t(top ? 'c_sWon' : 'c_lost'), t('c_sEnd', T.baht(g.sold[me].p), T.baht(v.board[v.board.length - 1].n)), go];
      case 'roll': return [t(top ? 'closeNow' : 'closeNot'), t('youGuessed', T.num(g.guess[me].n))];
      case 'answer': return [t(top ? 'c_gWon' : 'c_lost'), t('c_gEnd', T.num(g.guess[me].n), T.num(v.count)), go];
    }
    return null;
  }

  /* [headline, explanation, label of the button that moves on, or nothing when it is your turn] */
  function say(s, me) {
    const v = E.view(s), g = s.g, n = v.n, balloon = v.game === 'balloon', door = g.picks[me], mine = g.rel && g.rel.find((x) => x.id === me);
    if (!balloon && v.game !== 'doors') { const p = plain(s, me); if (p) return p; }
    if (v.phase === 'intro') return balloon ? [t('c_bGoal'), t('c_bGoalMore', n), t('c_start')] : [t('c_dGoal'), t('c_dGoalMore', n), t('c_start')];
    if (v.phase === 'ready') return g.hold[me] ? [t('c_bKeep'), t('c_bKeepMore')] : [t('c_bPress'), t('c_bPressMore')];
    if (v.skipped && v.skipped.includes(me)) return [t('c_bSkip'), t('c_bSkipMore')];
    if (v.phase === 'blow') {
      if (g.hold[me] && v.blown < E.TIME.popMin) return [t('c_bSafe', Math.ceil((E.TIME.popMin - v.blown) / 1000)), t('c_bSafeMore')];
      if (g.hold[me]) return v.lead.length < n ? [t('c_bWait'), t('c_bWaitEarly', n)] : [t('c_bWait'), t('c_bWaitMore', v.holding.length)];
      const at = v.lead.indexOf(me);
      return at < 0 ? [t('c_bPassed'), t('c_bPassedMore', n)] : [t('c_bLead'), t('c_bLeadMore', at + 1 + n - v.lead.length)];
    }
    if (v.phase === 'popped') return [v.lead.includes(me) ? t('c_bWon') : v.popped.includes(me) ? t('c_bCaught') : t('c_bEarly'), (mine && v.burst ? t('c_bTimes', Math.round((mine.at - g.blowAt) / 1000), Math.round(v.took / 1000)) + ' ' : '') + (v.lead.length < n ? t('c_bFew', v.lead.length, n) : t('c_bWhy', n)), t('c_show')];
    if (v.phase === 'pick') return door == null ? [t('c_dPick'), t('c_dPickMore')] : [t('c_dAt', door + 1, v.pool.filter((id) => v.picks[id] === door).length), t('c_dAtMore'), t('c_dLock')];
    if (v.phase === 'locked') return [t('c_dLocked', door + 1), t('c_dLockedMore'), t('c_dFirst')];
    if (v.phase === 'closing') {
      const shut = v.shut[v.shut.length - 1], safe = !v.shut.includes(door), open = [0, 1, 2, 3].filter((d) => !v.shut.includes(d)), left = v.alive.length;
      const head = shut === door ? t('c_dMine', shut + 1) : safe ? t('c_dSafe', shut + 1) : t('c_dOther', shut + 1);
      return open.length > 1 ? [head, t('c_dLeft', open.length), t('c_dNext')] : [head, left > n ? t('c_dCut', open[0] + 1, left, n) : t('c_dAll', open[0] + 1, left, n), left > n ? t('c_dLights') : t('c_show')];
    }
    if (v.phase === 'cut') return v.cutDone ? [v.alive.includes(me) ? t('c_cutIn') : t('c_cutOut'), t('c_cutDone', n), t('c_show')] : [t('c_cut'), t('c_cutMore', n)];
    const w = v.winners && v.winners.find((x) => x.id === me);
    return [w ? t('c_won', w.prize ? T.two(w.prize) : '') : t('c_lost'), t(w && w.extra ? 'c_extra' : balloon ? 'c_bTip' : v.game === 'doors' ? 'c_dTip' : 'c_again2')];
  }

  function render(s, me) {
    const v = E.view(s), [head, more, go] = say(s, me), end = !!v.winners || (!!v.skipped && v.skipped.includes(me)), now = JSON.stringify([T.lang, head, more, go, end]);
    if (now === key) return;
    key = now;
    const had = el.contains(document.activeElement) && document.activeElement.dataset.c;
    el.innerHTML = `<div><h2>${esc(head)}</h2><p>${esc(more)}</p></div><div class="moves">${end ? `<button class="btn main" data-c="again">${t('c_again')}</button><button class="btn" data-c="other">${t('c_nextGame')}<span>: ${t(after(v.game))}</span></button>` : go ? `<button class="btn main" data-c="next">${esc(go)}</button>` : ''}<button class="btn" data-c="leave">${t('c_leave')}</button></div>`;
    if (had) { const b = el.querySelector('.main'); if (b) b.focus(); }
  }
  function attach(node, does) {
    el = node;
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) does(b.dataset.c); });
  }
  root.Coach = { after, attach, make, pace, render, reset() { key = ''; }, go() { const b = el.querySelector('.main'); if (b) b.click(); } };
})(globalThis);
