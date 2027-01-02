/* The trial: one page holds the big screen, one phone and the host. The state lives here; later a server will hold it. */
(function (root) {
  'use strict';
  const { Engine: E, Sample, Screen, Host, Coach, Text: T, Fx } = root,
    KEY = 'lucky-draw-trial-v1',
    $ = (i) => document.getElementById(i);
  const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  let s,
    me = 1,
    saved = 0,
    last = performance.now(),
    sure = 0,
    loud = false,
    kept = null; // kept: the whole party, set aside while one game is tried

  /* the made-up evening shows its first round before it is played for real, as a real one may */
  const party = () => {
    const d = Sample.make();
    d.rounds[0].demo = true;
    return E.create(d);
  };
  const load = () => {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.speak === 'en') T.lang = 'en';
      if (d && d.s && d.s.v === E.VERSION && (!d.kept || d.kept.s.v === E.VERSION)) {
        s = d.s;
        me = d.me || 1;
        kept = d.kept || null;
      }
    } catch (e) {
      /* start fresh */
    }
  };
  const save = () => {
    saved = performance.now();
    try {
      localStorage.setItem(KEY, JSON.stringify({ s, me, kept, speak: T.lang }));
    } catch (e) {
      /* a private window still plays */
    }
  };
  const act = (a) => {
    const ok = E.act(s, a, rng);
    if (ok) {
      save();
      draw();
    }
    return ok;
  };
  const look = (id) => {
    me = id;
    save();
    draw();
  };
  /* No big screen: three phones side by side, so that both sides of every moment can be seen. The other two follow someone still in and someone out. */
  let pad,
    trio,
    others = [0, 0];
  function solo(v) {
    const inn = (v.alive || v.pool || []).filter((id) => id !== me),
      here = s.guests.filter((p) => p.here && p.id !== me).map((p) => p.id),
      gone =
        v.phase === 'lobby' || v.phase === 'end'
          ? []
          : ((s.g && s.g.pool) || []).filter((id) => id !== me && !(v.alive || []).includes(id));
    if (v.phase === 'end') {
      const won = v.taken.map((x) => x.id);
      inn.splice(0, inn.length, ...won.filter((id) => id !== me));
      gone.push(...here.filter((id) => !won.includes(id)));
    }
    if (!inn.includes(others[0])) others[0] = inn[0] || here[0];
    // while nobody is out it stays with whoever it follows: a new guest at every draw would build the phone again each time
    if (gone.length ? !gone.includes(others[1]) : !here.includes(others[1]) || others[1] === others[0])
      others[1] = gone[0] || here.find((id) => id !== others[0]) || here[0];
    const shown = { ...E.show(v), names: v.names };
    [me, ...others].forEach((id, i) => trio[i].render(E.mine(s, id, v), shown));
  }
  function draw() {
    const v = E.view(s),
      no = !!s.phones;
    document.body.classList.toggle('noscreen', no);
    $('screen').hidden = no;
    $('trio').hidden = !no;
    document
      .querySelectorAll('[data-mode]')
      .forEach((b) => b.setAttribute('aria-pressed', (b.dataset.mode === 'phones') === !!s.phones));
    if (no) solo(v);
    else {
      Screen.render(v);
      pad.render(E.mine(s, me, v), null);
    }
    if (kept) Coach.render(s, me);
    else Host.render(E.desk(s), me);
    {
      const go = $('go'),
        b = $('step'),
        w = go ? go.firstChild.textContent : '';
      if (b.lastChild.textContent !== w) b.lastChild.textContent = w;
      b.disabled = !go || go.disabled;
    }
  }
  function mode() {
    document.body.classList.toggle('trying', !!kept);
    $('coach').hidden = !kept;
    Screen.mark(kept ? me : 0);
    Coach.reset();
  }
  function tryOne(game) {
    if (!kept) kept = { s, me };
    const phones = s.phones;
    s = Coach.make(game);
    s.phones = phones;
    me = 1;
    Screen.reset();
    mode();
    save();
    draw();
    scrollTo(0, 0);
  }
  function leave() {
    if (!kept) return;
    const { phones } = s;
    ({ s, me } = kept);
    s.phones = phones;
    kept = null;
    Screen.reset();
    mode();
    save();
    draw();
  }

  function words() {
    document.documentElement.lang = T.lang;
    document.title = T.t('title');
    for (const e of document.querySelectorAll('[data-t]')) e.textContent = T.t(e.dataset.t);
    $('try').innerHTML =
      `<option value="">${T.t('pickGame')}</option>` +
      E.GAMES.map((g) => `<option value="${g}">${T.t(g + '_name')}</option>`).join('');
    document.querySelector('.games').innerHTML =
      E.GAMES.map((g) => `<button type="button" data-game="${g}">${T.t(g + '_name')}</button>`).join('') +
      `<button type="button" data-game="" class="all">${T.t('wholeParty')}</button>`;
    turn();
    $('lang').textContent = T.lang === 'th' ? 'English' : 'ไทย';
    $('over').textContent = T.t('startOver');
  }
  /* on a phone the game has the whole display: one bar under the thumb, and everything else in a sheet */
  const turn = (to) => {
    if (to) document.body.dataset.tab = to;
    $('swap').textContent = T.t(document.body.dataset.tab === 'host' ? 'toPhone' : 'toHost');
    document
      .querySelectorAll('[data-show]')
      .forEach((x) => x.setAttribute('aria-pressed', x.dataset.show === document.body.dataset.tab));
  };
  const tools = (on) => {
    if (on === document.body.classList.contains('menu')) return;
    document.body.classList.toggle('menu', on);
    $('scrim').hidden = !on;
    $('menu').setAttribute('aria-expanded', on);
    (on ? document.querySelector('#tools [data-mode]') : $('menu')).focus({ preventScroll: true });
  };
  $('menu').onclick = () => tools(true);
  $('scrim').onclick = () => tools(false);
  $('swap').onclick = () => {
    turn(document.body.dataset.tab === 'host' ? 'phone' : 'host');
    scrollTo(0, 0);
  };
  $('step').onclick = () => act({ type: 'next' });
  document.querySelector('.games').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    tools(false);
    if (b.dataset.game) {
      turn('phone');
      tryOne(b.dataset.game);
    } else leave();
  };
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') tools(false);
  });
  root.Cast.attach($('cast'));
  load();
  if (!s) s = party();
  trio = [...document.querySelectorAll('#trio .one,#trio .two,#trio .three')].map((n, i) =>
    root.Solo.make(n, act, i === 0),
  );
  pad = root.Solo.make($('pad'), act);
  for (const b of document.querySelectorAll('[data-mode]'))
    b.onclick = () => {
      act({ type: 'mode', phones: b.dataset.mode === 'phones' });
      tools(false);
      scrollTo(0, 0);
    };
  words();
  Screen.attach($('screen'));
  Host.attach($('host'), act, look, {});
  Coach.attach($('coach'), (what) => {
    if (what === 'next') act({ type: 'next' });
    else if (what === 'leave') leave();
    else {
      const g = s.rounds[0].game;
      tryOne(what === 'again' ? g : Coach.after(g));
    }
  });
  $('try').onchange = (e) => {
    const g = e.target.value;
    e.target.value = '';
    e.target.blur();
    if (g) tryOne(g);
  };
  mode();

  $('lang').onclick = () => {
    T.lang = T.lang === 'th' ? 'en' : 'th';
    words();
    Screen.relang();
    trio.forEach((x) => x.relang());
    pad.relang();
    Host.relang();
    save();
    draw();
  };
  $('sound').onclick = () => {
    loud = !loud;
    $('sound').setAttribute('aria-pressed', loud);
    Fx.sound.set(loud);
  };
  $('full').onclick = () => {
    const f = $('screen');
    if (document.fullscreenElement) document.exitFullscreen();
    else if (f.requestFullscreen) f.requestFullscreen().catch(() => {});
  };
  $('over').onclick = () => {
    if (!sure) {
      $('over').textContent = T.t('confirmStartOver');
      sure = setTimeout(() => {
        sure = 0;
        $('over').textContent = T.t('startOver');
      }, 4000);
      return;
    }
    clearTimeout(sure);
    sure = 0;
    $('over').textContent = T.t('startOver');
    {
      const { phones } = s;
      s = party();
      s.phones = phones;
    }
    me = 1;
    Screen.reset();
    save();
    draw();
  };
  for (const b of document.querySelectorAll('[data-show]')) b.onclick = () => turn(b.dataset.show);
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,button,[role=tab]')) return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) {
      e.preventDefault();
      if (kept) Coach.go();
      else act({ type: 'next' });
    }
  });
  setInterval(() => {
    const now = performance.now(),
      ms = Math.min(1000, now - last),
      before = s.phase;
    last = now;
    if (kept) Coach.pace(s, me);
    E.tick(s, ms, rng);
    if (!s.paused) Sample.play(s, (a) => E.act(s, a, rng), me);
    if (s.phase !== before || now - saved > 1500) save();
    draw();
  }, 100);
  try {
    draw();
  } catch (e) {
    console.warn('The saved game could not be shown. Starting a new one.', e);
    s = party();
    me = 1;
    kept = null;
    Screen.reset();
    mode();
    save();
    draw();
  }
  if (document.fonts)
    document.fonts.ready.then(() => {
      Screen.relang();
      draw();
    });
  root.Trial = {
    get state() {
      return s;
    },
    set state(x) {
      s = x;
      Screen.reset();
      draw();
    },
    act,
    look,
  };
})(globalThis);
