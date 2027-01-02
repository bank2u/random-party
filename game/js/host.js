/* The host's desk: where the game is, who is with us, and one main button.
   What only one game knows comes from `host` in games/<name>/view.js. */
(function (root) {
  'use strict';
  const T = root.Text,
    E = root.Engine,
    t = (...a) => T.t(...a),
    { esc } = root.Screen;
  let el,
    act,
    look,
    opts = {},
    tab = 'guests',
    own = false,
    find = '',
    only = 'all',
    sig = {},
    lines = {}, // the list of guests as it stands on the page
    me = null,
    s = null,
    at = 0,
    peek = null;
  const $ = (q) => el.querySelector(q);

  function shell() {
    sig = {};
    lines = {};
    el.innerHTML = `<div class="board3">
      <div class="left"><ol class="rounds"></ol><dl class="stats"></dl><div class="modes3"><label class="switch"><input type="checkbox" id="phones"> ${t('noScreen')}</label></div></div>
      <div class="middle"><div class="cue" aria-live="polite"></div><p class="lost" role="status" hidden></p><div class="peek" hidden><div class="phone1"></div></div><dl class="nums"></dl>
        <div class="drive"><button id="pause" class="btn"><span></span><kbd>P</kbd></button><button id="more" class="btn"><span>${t('addSeconds')}</span><kbd>T</kbd></button><button id="practice" class="btn" hidden></button><button id="go" class="btn main"><span></span><kbd>Space</kbd></button></div></div>
      <div class="desk"><div class="tabs" role="tablist">${['guests', 'prizes', 'history'].map((k) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${t(k)}</button>`).join('')}</div>
      <div class="pane" data-pane="guests"><div class="filter" role="group"></div><input id="find" type="search" placeholder="${t('find')}" aria-label="${t('find')}" value="${esc(find)}"><div class="chosen"></div><ul class="people"></ul><form id="add"><input id="newname" maxlength="40" placeholder="${t('newName')}" aria-label="${t('newName')}"><button class="btn">${t('addGuest')}</button></form></div>
      <div class="pane" data-pane="prizes"><form class="quiz"></form><form class="quiz dummy"></form><ul class="gifts"></ul></div><div class="pane" data-pane="history"><ul class="log"></ul></div></div></div><dialog id="ready" aria-labelledby="readyH"><h2 id="readyH">${t('readyTitle')}</h2><div></div><small>${t('readyLocked')}</small><button class="btn" value="no" autofocus>${t('notNow')}</button><button class="btn main" value="yes">${t('do_round', 1)}</button></dialog>`;
    peek = opts.preview ? root.Solo.make($('.phone1'), null, false) : null;
    show();
  }
  function show() {
    el.querySelectorAll('[data-pane]').forEach((p) => {
      p.hidden = p.dataset.pane !== tab;
    });
    el.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
  }
  /* the game that is being played, or nothing between two games */
  const SHARED = ['lobby', 'intro', 'winners', 'settled', 'end'];
  const playing = (v) => (SHARED.includes(v.phase) ? null : root.Games.views[v.game].host);
  const once = (k, v, f) => {
    const j = JSON.stringify([T.lang, v]);
    if (sig[k] !== j) {
      sig[k] = j;
      f();
    }
  };

  const about = (p) => [p.staff, p.dept].filter(Boolean).join(' · ');

  /* Before the first round: who is still missing? One press by mistake must not close the guest list. */
  function ready() {
    const box = $('#ready');
    if (s.phase !== 'lobby') {
      if (box.open) box.close();
      return;
    }
    const here = s.guests.filter((p) => p.here),
      wait = here.filter((p) => ['wait', 'off'].includes(signal(p)));
    once('ready', [s.demoNext, here.length, s.guests.length, wait.map((p) => p.name)], () => {
      $('#ready div').innerHTML = `<p><b>${esc(t('readyHere', here.length, s.guests.length))}</b></p><p>${
        wait.length
          ? `<b>${esc(t('readyPhones', wait.length))}</b><span>${wait
              .slice(0, 8)
              .map((p) => esc(p.name))
              .join(', ')}${wait.length > 8 ? ` +${wait.length - 8}` : ''}</span>`
          : esc(t('readyAll'))
      }</p>`;
      $('#ready .main').disabled = !here.length;
      $('#ready .main').textContent = t(s.demoNext ? 'do_demo' : 'do_round', 1);
    });
  }

  function doing() {
    const todo = s.todo;
    if (!todo) return s.phase === 'end' ? t('do_done') : t('do_wait');
    if (todo === 'round') return t(s.demoNext ? 'do_demo' : 'do_round', s.r + 2);
    if (todo === 'real') return t('do_real', s.r + 1);
    const game = playing(s.view);
    return t((game && game.button && game.button(todo, s.view)) || T.of(s.view.game, 'do_' + todo));
  }
  /* with no big screen the host is the voice of the show: what to say now, and what is happening on the phones */
  function cue(v) {
    const p = v.phase;
    if (v.demo && p === 'settled') return [t('say_demoOver'), t('demoNoPrize')];
    if (!s.phones && s.r >= 0 && p !== 'end') return [t(v.game + '_name'), t(v.game + '_how')]; // the big screen does the talking
    const game = playing(v);
    const [k, ...a] = (game && game.say && game.say(v)) || [
      p === 'winners'
        ? { who: 'say_who', host: 'say_host' }[v.at] || (v.same ? 'say_same' : v.slow ? 'say_slow' : 'say_one')
        : T.of(v.game, 'say_' + p),
      ...(p === 'intro' ? [t(v.game + '_how')] : []),
    ];
    const tip = k.replace('say_', 'tip_');
    return [t(k, ...a), tip !== k && T.words[tip] ? t(tip) : ''];
  }
  /* the phone of a guest. Nobody waits for one who said at the desk that there is none */
  const signal = (p) =>
    p.phone === 'on'
      ? 'on'
      : p.noPhone || (p.phone === 'none' && !p.here)
        ? 'none'
        : p.phone === 'off'
          ? 'off'
          : 'wait';
  /* Whoever lost the signal and has still to play. The host is told while there is time to do something about it */
  const missing = (v) =>
    s.g && (s.phase === 'intro' || playing(v))
      ? s.guests.filter(
          (p) =>
            p.here &&
            !p.won &&
            signal(p) === 'off' &&
            (s.phase === 'intro' || status(p, v)[0] === 'todo' || (s.g.endsAt && status(p, v)[0] === 'in')),
        )
      : [];
  /* where each guest stands, in one word */
  function status(p, v) {
    const g = s.g;
    if (p.won) return ['win', T.two(s.rounds[p.won.r].prizes[p.won.prize])];
    if (!p.here) return ['absent', t('status_absent')];
    if (!g || s.phase === 'end' || s.phase === 'intro' || !g.pool.includes(p.id)) return ['wait', t('status_wait')];
    if (v.winners && v.alive.includes(p.id)) return ['win', t('status_win')];
    if (g.skip && g.skip[p.id]) return ['out', t(g.skip[p.id] === 'lost' ? 'status_lost' : 'status_skip')];
    if (v.winners) return ['out', t('status_out')];
    const own = playing(v).status(p.id, v, g);
    if (own) return own;
    if (!v.alive.includes(p.id)) return ['out', t('status_out')];
    return ['in', t('status_in')];
  }

  function render(state, who) {
    s = state;
    me = who;
    const v = s.view,
      g = s.g,
      todo = s.todo,
      here = s.guests.filter((p) => p.here),
      total = s.rounds.reduce((n, r) => n + r.prizes.length, 0),
      prev = s.guests.filter((p) => p.won).length;
    const go = $('#go'),
      label = doing();
    if (go.firstChild.textContent !== label) go.firstChild.textContent = label;
    go.disabled = !todo || s.paused;
    const pa = $('#pause'),
      pl = t(s.paused ? 'resume' : 'pause');
    if (pa.firstChild.textContent !== pl) pa.firstChild.textContent = pl;
    pa.disabled = s.phase === 'lobby' || s.phase === 'end';
    // takes the place of the extra seconds. When a practice has run its course, the main button ends it
    const pr = todo === 'real' ? null : s.practice,
      pw = pr ? t(pr === 'end' ? 'demoSkip' : 'practiceGo') : '';
    if ($('#practice').textContent !== pw) $('#practice').textContent = pw;
    $('#practice').hidden = !pr;
    $('#practice').disabled = s.paused;
    $('#more').hidden = !!pr;
    $('#more').disabled = !(g && g.endsAt);
    $('#phones').checked = s.phones;
    at = performance.now();
    const where =
        s.phase === 'end' || s.r < 0
          ? ''
          : `${v.demo ? t('practiceNote') + ' · ' : ''}${t('round', s.r + 1, s.rounds.length)}  ${s.phones ? t(v.game + '_name') : ''}`,
      // the words after the next press, when they do not depend on what the guests do, so the host can read ahead
      after = playing(v) && playing(v).then[s.phase],
      then = s.phones && after ? cue({ ...v, phase: after })[0] : '';
    once('cue', [where, cue(v), then], () => {
      const [say, look] = cue(v);
      $('.cue').innerHTML =
        `<p>${esc(where)}</p><b>${esc(say)}</b>${look ? `<span>${esc(look)}</span>` : ''}${then ? `<em>${t('thenSay')} <q>${esc(then)}</q></em>` : ''}`;
    });
    const lost = missing(v).map((p) => p.name);
    once('lost', [lost, s.phase === 'intro', !!(g && g.endsAt)], () => {
      const e = $('.lost');
      e.hidden = !lost.length;
      e.innerHTML = lost.length
        ? `<b>${esc(t('lostNow', lost.length, lost.slice(0, 6).join(', ') + (lost.length > 6 ? ` +${lost.length - 6}` : '')))}</b> ${esc(t('lostNow_rule'))}${s.phase === 'intro' ? '' : ` ${esc(t(g.endsAt ? 'lostNow_more' : 'lostNow_wait'))}`}`
        : '';
    });
    once('rounds', [s.r, s.phase === 'end', !!v.demo, s.rounds], () => {
      const on = document.activeElement,
        had =
          $('.rounds').contains(on) &&
          (on.dataset.plan ? `[data-plan="${on.dataset.plan}"]` : `[data-round="${on.dataset.round}"]`);
      $('.rounds').innerHTML = s.rounds
        .map(
          (r, i) =>
            `<li class="${i < s.r || s.phase === 'end' ? 'past' : i === s.r ? 'now' : ''}"><b>${i + 1}</b>${i > s.r ? `<select data-round="${i}" aria-label="${t('round', i + 1, s.rounds.length)}">${E.GAMES.map((k) => `<option value="${k}" ${k === r.game ? 'selected' : ''}>${t(k + '_name')}</option>`).join('')}</select>` : `<span>${t(r.game + '_name')}</span>`}<small>${t('prizeCount', r.prizes.length)}</small>${i > s.r ? `<label><input type="checkbox" data-plan="${i}" ${r.demo ? 'checked' : ''}> ${t('demoFirst')}</label>` : i === s.r && v.demo ? `<em>${t('practice')}</em>` : ''}${i === s.r && s.phase !== 'end' ? `<p>${root.Screen.gifts(r.prizes).map(esc).join(', ')}</p>` : ''}</li>`,
        )
        .join('');
      const again = had && $('.rounds').querySelector(had);
      if (again) again.focus({ preventScroll: true }); // or the next Space would press the main button
    });
    const alive = v.alive || [],
      acted = playing(v) ? playing(v).acted(v, g) : null;
    const st = [
        ['count_here', `${here.length}/${s.guests.length}`],
        ['count_phone', `${here.filter((p) => p.phone === 'on').length}/${here.length}`],
        ['count_prizes', total - prev],
      ],
      part = acted == null || !g ? null : [acted, alive.length];
    once('stats', st, () => {
      $('.stats').innerHTML = st.map(([k, n]) => `<div><dt>${t(k)}</dt><dd>${n}</dd></div>`).join('');
    });
    once(
      'nums',
      [
        part,
        here.length,
        s.guests.length,
        total - prev,
        alive.length,
        v.n,
        v.demo,
        !!g,
        s.phase === 'end',
        v.left == null,
      ],
      () => {
        const cell = (k, n, x) => `<div><dt>${t(k)}</dt><dd>${n}</dd>${x || ''}</div>`;
        $('.nums').innerHTML =
          !g || s.phase === 'end'
            ? cell('count_here', `${here.length}<small>/${s.guests.length}</small>`) +
              cell('count_prizes', total - prev)
            : (v.left == null ? '' : cell('count_left', '<i id="left"></i>')) +
              (part
                ? cell(
                    'count_acted',
                    `${part[0]}<small>/${part[1]}</small>`,
                    `<meter max="${part[1] || 1}" value="${part[0]}"></meter>`,
                  )
                : '') +
              (part && part[1] === alive.length && v.left != null
                ? ''
                : cell('count_in', `${alive.length}<small class="own"> ${t('forPrizes', v.n)}</small>`));
      },
    );
    tick();
    ready();

    const q = find.trim().toLowerCase(),
      all = s.guests
        .filter((p) => !q || `${p.name} ${p.staff} ${p.dept}`.toLowerCase().includes(q))
        .map((p) => [p.id, p.name, signal(p), p.here, ...status(p, v), p.id === me, about(p)]);
    const lobby = s.phase === 'lobby',
      sort = {
        all: () => true,
        ...(lobby ? { absent: (x) => !x[3] } : { todo: (x) => x[4] === 'todo' }),
        lost: (x) => x[3] && x[2] !== 'on',
      };
    if (!sort[only]) only = 'all';
    const rows = all.filter(sort[only]);
    once('filter', [only, lobby, ...Object.keys(sort).map((k) => all.filter(sort[k]).length)], () => {
      $('.filter').innerHTML = Object.keys(sort)
        .map(
          (k) =>
            `<button type="button" data-f="${k}" aria-pressed="${k === only}">${t('filter_' + k)} <b>${all.filter(sort[k]).length}</b></button>`,
        )
        .join('');
    });
    once('people', rows, () => {
      const ul = $('.people'),
        at = ul.scrollTop,
        had = ul.contains(document.activeElement) ? document.activeElement.dataset.id : null,
        who = rows.map((x) => x[0]).join(),
        now = rows.map(
          ([id, name, phone, on, k, word, mine, more]) =>
            `<li><button data-id="${id}" class="${k}" aria-pressed="${mine}"><b>${esc(name)}${more ? `<small>${esc(more)}</small>` : ''}</b><i class="${on ? phone : 'none'}" title="${t('signal_' + phone)}"></i><span>${esc(word)}</span></button></li>`,
        );
      // the same guests as before: only the rows that say something else. While people press that is a few of eighty
      if (rows.length && lines.who === who && ul.children.length === now.length)
        now.forEach((x, i) => x !== lines.now[i] && (ul.children[i].outerHTML = x));
      else ul.innerHTML = now.join('') || `<li class="none">${t('nobody')}</li>`;
      lines = { who, now };
      if (ul.scrollTop !== at) ul.scrollTop = at;
      if (had && (!document.activeElement || document.activeElement.dataset.id !== had)) {
        const b = ul.querySelector(`[data-id="${had}"]`);
        if (b) b.focus({ preventScroll: true });
      }
    });
    const p = E.guest(s, me);
    if (p) {
      const b = (a, label, x) =>
          `<button class="btn" data-do="${a}" ${x || ''} ${s.paused && !['here', 'qr', 'board'].includes(a) ? 'disabled' : ''}>${label}</button>`,
        won = v.winners && !v.demo && v.winners.some((w) => w.id === me) && !(p.won && p.got),
        play = playing(v) ? playing(v).playFor(me, v, g, { button: b, esc }) : '';
      const html =
        `<b>${esc(p.name)}</b><span>${[about(p), p.here ? t('signal_' + signal(p)) : ''].filter(Boolean).map(esc).join(' · ')}</span>` +
        (!p.won ? b('here', p.here ? t('markAbsent') : t('checkIn')) : '') +
        (opts.qr && p.here ? b('qr', t('showQr')) : '') +
        (p.here && !p.won && ['off', 'wait'].includes(signal(p)) ? b('board', t('letBoardPlay')) : '') +
        (play ? `<em>${t('playFor')}</em>` + play : '') +
        (won ? b('redraw', t('redraw')) : '');
      once('chosen', html, () => {
        $('.chosen').innerHTML = html;
      });
    }
    once('quiz', [s.quiz, E.asks(s.rounds)], () => {
      if (own) return; // typed here just now: leave the fields and the cursor alone
      const f = (k, w, v, x) => `<label class="${w}">${t(k)}<input name="${w}" value="${esc(v)}" ${x || ''}></label>`,
        q = s.quiz;
      $('.quiz').hidden = !E.asks(s.rounds);
      $('.quiz').innerHTML =
        `<h3>${t('quizTitle')}</h3>${f('quizAsk', 'ask', T.two(q.ask), 'maxlength="120"')}${f('quizAnswer', 'answer', q.answer, 'inputmode="numeric" maxlength="11"')}${f('quizUnit', 'unit', T.two(q.unit), 'maxlength="24"')}<p>${t('quizNote')}</p>`;
    });
    once('dummy', [s.dummy, !!v.demo], () => {
      if (own) return;
      $('.dummy').innerHTML =
        `<h3>${t('dummyTitle')}</h3><textarea name="dummy" rows="3" aria-label="${t('dummyTitle')}" spellcheck="false" ${v.demo ? 'disabled' : ''}>${esc(E.dummyLines(s.dummy, T.two))}</textarea><p>${t('dummyHow')}</p>`;
    });
    const gifts = s.rounds.map((r, i) =>
      r.prizes.map((x, k) => {
        const o = s.guests.find((y) => y.won && y.won.r === i && y.won.prize === k);
        return [x, o ? o.id : 0, o ? o.name : '', o ? o.got : false];
      }),
    );
    once('gifts', gifts, () => {
      $('.gifts').innerHTML = gifts
        .map(
          (r, i) =>
            `<li><h3>${t('round', i + 1, gifts.length)}</h3><ul>${r.map(([x, id, name, got]) => `<li><span>${esc(T.two(x))}</span>${id ? `<label><input type="checkbox" data-got="${id}" ${got ? 'checked' : ''}> <b>${esc(name)}</b></label>` : `<i>${t('nobody')}</i>`}</li>`).join('')}</ul></li>`,
        )
        .join('');
    });
    once('log', s.log.length, () => {
      $('.log').innerHTML =
        s.log
          .slice()
          .reverse()
          .map(
            (l) =>
              `<li><time>${Math.floor(l.t / 60000)}:${String(Math.floor(l.t / 1000) % 60).padStart(2, '0')}</time> ${esc(t(l.key, ...l.args))}</li>`,
          )
          .join('') || `<li>${t('nobody')}</li>`;
    });
  }

  /* the seconds run on between two messages from the server, and so does the phone in the middle */
  function tick() {
    if (!s) return;
    const v = s.view,
      left = v.left == null ? null : s.paused ? v.left : Math.max(0, v.left - (performance.now() - at)),
      e = $('#left');
    if (e && left != null) {
      const n = String(Math.ceil(left / 1000));
      if (e.textContent !== n) e.textContent = n;
    }
    if (!peek) return;
    const box = $('.peek');
    box.hidden = !s.phones;
    if (box.hidden || !box.offsetWidth) return;
    const now = { ...v, left };
    peek.render(E.mine(s, me, now), { ...E.show(now), names: v.names });
  }

  function attach(node, send, choose, more) {
    el = node;
    act = send;
    look = choose;
    opts = more || {};
    shell();
    if (opts.preview)
      setInterval(() => {
        if (el.offsetParent) tick();
      }, 250);
    addEventListener('keydown', (e) => {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        !el.offsetParent ||
        e.target.closest('input,select,textarea,button,a,dialog,[role=tab]') ||
        document.querySelector('dialog[open]')
      )
        return;
      const b = { KeyP: '#pause', KeyT: '#more', ...(opts.keys ? { Space: '#go' } : {}) }[e.code];
      if (b) {
        e.preventDefault();
        $(b).click();
      }
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.closest('#ready')) {
        $('#ready').close();
        if (b.value === 'yes') act({ type: 'next' });
      } else if (b.id === 'go' && opts.ask && s.phase === 'lobby') $('#ready').showModal();
      else if (b.id === 'go') act({ type: 'next' });
      else if (b.id === 'practice') act({ type: 'next', demo: true });
      else if (b.id === 'pause') act({ type: 'pause' });
      else if (b.id === 'more') act({ type: 'more' });
      else if (b.dataset.f) {
        only = b.dataset.f;
        render(s, me);
      } else if (b.dataset.tab) {
        tab = b.dataset.tab;
        show();
      } else if (b.dataset.id) look(+b.dataset.id);
      else if (b.dataset.do) {
        const d = b.dataset.do;
        const move = playing(s.view) && playing(s.view).does[d];
        if (move) act({ ...move(b), id: me });
        if (d === 'qr') opts.qr(me);
        if (d === 'board') act({ type: 'here', id: me, on: true, noPhone: true });
        if (d === 'here') {
          const on = !E.guest(s, me).here;
          act({ type: 'here', id: me, on });
          if (on && opts.qr) opts.qr(me);
        }
        if (d === 'redraw') act({ type: 'redraw', id: me });
      }
    });
    el.addEventListener('input', (e) => {
      if (e.target.id === 'find') {
        find = e.target.value;
        render(s, me);
      }
    });
    el.addEventListener('change', (e) => {
      const x = e.target;
      if (x.name === 'dummy') {
        sig.dummy = ''; // shows what was kept of it
        act({ type: 'dummy', prizes: x.value.split('\n') });
        render(s, me);
        return;
      }
      if (x.closest('.quiz')) {
        const f = $('.quiz');
        own = true;
        const ok = act({
          type: 'quiz',
          ask: f.ask.value,
          unit: f.unit.value,
          answer: f.answer.value.replace(/[,\s]/g, ''),
        });
        own = false;
        if (ok === false) {
          sig.quiz = '';
          render(s, me);
        }
        return;
      }
      if (x.id === 'phones') act({ type: 'mode', phones: x.checked });
      if (x.dataset.plan) act({ type: 'plan', round: +x.dataset.plan, demo: x.checked });
      if (x.dataset.round) act({ type: 'game', round: +x.dataset.round, game: x.value });
      if (x.dataset.got) act({ type: 'got', id: +x.dataset.got, on: x.checked });
    });
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = e.target.dataset.do;
      if (d) {
        act({ ...playing(s.view).does[d](e.target), id: me });
        return;
      }
      if (e.target.id !== 'add') return;
      const i = $('#newname');
      if (act({ type: 'add', name: i.value })) i.value = '';
    });
  }
  root.Host = {
    attach,
    render,
    relang() {
      shell();
      if (peek) peek.relang();
    },
  };
})(globalThis);
