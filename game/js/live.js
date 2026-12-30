/* The real party: joins a phone, the big screen or the host's desk to the server, and stays joined. */
(function (root) {
  'use strict';
  const { Text: T, Screen, Fx } = root,
    page = document.body.dataset.page,
    $ = (i) => document.getElementById(i),
    t = (...a) => T.t(...a);
  const store = (k, v) => {
    try {
      if (v === undefined) return localStorage.getItem('lucky-' + k);
      if (v === null) localStorage.removeItem('lucky-' + k);
      else localStorage.setItem('lucky-' + k, v);
    } catch (e) {
      /* a private window still plays */
    }
    return null;
  };
  const CRED = { phone: 'code', checkin: 'checkin' }[page] || 'key';
  let ws = null,
    cred = store(CRED),
    heard = 0,
    wait = 500,
    again = 0,
    joined = false,
    last = null,
    at = 0;

  T.lang = store('lang') || ((navigator.language || '').startsWith('th') ? 'th' : 'en');
  if (page === 'phone' && location.hash.length > 1) {
    cred = location.hash.slice(1);
    store(CRED, cred);
    history.replaceState(null, '', location.pathname);
  } // the code does not stay in the address bar

  const hidden = (i, on) => {
    const e = typeof i === 'string' ? $(i) : i;
    if (e.hidden !== on) e.hidden = on; // saying it again makes the browser look at the whole page again
  };

  /* ---- the line to the server ---- */
  function net(key) {
    if ($('net').dataset.k === (key || '')) return;
    $('net').hidden = !key;
    $('net').textContent = key ? t(key) : '';
    $('net').dataset.k = key || '';
  }
  function connect() {
    clearTimeout(again);
    if (!cred) return gate();
    const w = (ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws'));
    heard = Date.now();
    w.onopen = () => w.send(JSON.stringify({ hello: page, code: cred, key: cred }));
    w.onmessage = (e) => {
      if (w !== ws) return;
      heard = Date.now();
      if (e.data === 'pong') return;
      const m = JSON.parse(e.data);
      if (m.no) {
        cred = null;
        ws = null;
        store(CRED, null);
        last = null;
        w.close();
        return gate({ code: 'badCode', key: 'badKey', nokey: 'noKey' }[m.no]);
      }
      wait = 500;
      joined = true;
      net('');
      $('gate').hidden = true;
      last = m;
      at = performance.now();
      show();
    };
    w.onclose = (e) => {
      if (w !== ws) return;
      if (e.code === 4001) {
        ws = null;
        cred = null;
        store(CRED, null);
        last = null;
        return gate('badCode');
      }
      net(joined ? 'offline' : 'noServer');
      again = setTimeout(connect, wait + Math.random() * 400);
      wait = Math.min(5000, wait * 1.7);
    };
  }
  const send = (a) => {
    if (!ws || ws.readyState !== 1) {
      net('offline');
      return false;
    }
    ws.send(JSON.stringify({ a }));
    return true;
  };
  setInterval(() => {
    if (!ws || ws.readyState !== 1) return;
    const v = last && (last.v || (last.m && last.m.v) || (last.d && last.d.view)),
      quiet = v && v.left != null ? 5000 : 20000; // ask less often while nothing is counting: the free plan counts messages
    if (Date.now() - heard > quiet + 9000) {
      const w = ws;
      w.onclose({ code: 1006 });
      ws = null;
      w.close();
    } else if (Date.now() - heard > quiet) ws.send('ping');
  }, 2500);
  const wake = () => {
    if (document.visibilityState === 'visible' && cred && (!ws || ws.readyState > 1)) {
      wait = 500;
      connect();
    }
  };
  document.addEventListener('visibilitychange', wake);
  addEventListener('online', wake);

  function gate(why) {
    joined = false;
    net('');
    hide();
    $('gate').hidden = false;
    document.querySelector('.wrong').textContent = why ? t(why) : '';
    $('cred').value = '';
    $('cred').focus();
  }
  $('gate').onsubmit = (e) => {
    e.preventDefault();
    const v = $('cred').value.trim();
    if (!v) return;
    cred = v;
    store(CRED, v);
    wait = 500;
    document.querySelector('.wrong').textContent = '';
    connect();
  };

  function words() {
    document.documentElement.lang = T.lang;
    for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
    $('lang').textContent = T.lang === 'th' ? 'English' : 'ไทย';
    if ($('net').dataset.k) $('net').textContent = t($('net').dataset.k);
  }
  $('lang').onclick = () => {
    T.lang = T.lang === 'th' ? 'en' : 'th';
    store('lang', T.lang);
    words();
    relang();
    if (last) show();
  };
  if ($('cast')) root.Cast.attach($('cast'));

  /* ---- the four pages ---- */
  let show, hide, relang;
  /* the QR that signs one guest in, with the code under it for whoever cannot scan */
  function square(c) {
    const q = root.qrcode(0, 'M');
    q.addData(`${location.origin}/play#${c}`);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return `<svg viewBox="-4 -4 ${n + 8} ${n + 8}" role="img" aria-label="QR"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${d}" fill="#000"/></svg><p class="code">${c.slice(0, 4)} ${c.slice(4)}</p>`;
  }
  if (page === 'checkin') {
    root.Checkin.attach($('checkin'), send, square);
    show = () => {
      $('empty').hidden = !last.empty;
      $('checkin').hidden = !!last.empty;
      if (!last.empty) root.Checkin.render(last);
    };
    hide = () => {
      $('checkin').hidden = $('empty').hidden = true;
      for (const d of document.querySelectorAll('dialog[open]')) d.close();
    };
    relang = () => root.Checkin.relang();
  }
  if (page === 'phone') {
    let names = {},
      loud = store('quiet') !== '1';
    const foot = document.querySelector('.foot'),
      CALM = ['lobby', 'intro', 'settled', 'end'];
    const solo = root.Solo.make($('solo'), send);
    const draw = () => {
      const left = last.m.v.left,
        m =
          left == null || last.m.v.paused
            ? last.m
            : { ...last.m, v: { ...last.m.v, left: Math.max(0, left - (performance.now() - at)) } };
      hidden('solo', false);
      hidden('mute', !m.phones);
      hidden(foot, !CALM.includes(m.v.phase)); // nothing to hit by mistake next to the game's button
      solo.render(m, m.phones ? { ...last.v, names } : null);
    };
    show = () => {
      if (last.names) names = last.names;
      hidden('leave', false);
      draw();
    };
    hide = () => {
      $('solo').hidden = $('leave').hidden = $('mute').hidden = true;
      foot.hidden = false;
    };
    const hear = () => {
      $('mute').textContent = t(loud ? 'soundOn' : 'soundOff');
      $('mute').setAttribute('aria-pressed', loud);
    };
    relang = () => {
      solo.relang();
      hear();
    };
    hear();
    $('mute').onclick = () => {
      loud = !loud;
      store('quiet', loud ? null : '1');
      Fx.sound.set(loud);
      hear();
    };
    /* between two messages only the seconds and the first moments of a scene change by themselves */
    let second = '';
    setInterval(() => {
      if (!last) return;
      const { left, paused } = last.m.v,
        now = left == null || paused ? '' : Math.ceil(Math.max(0, left - (performance.now() - at)) / 500);
      if (now === second && !solo.moving()) return;
      second = now;
      draw();
    }, 100);
    const again = () => {
      solo.relang();
      if (last) draw();
    };
    addEventListener('resize', again);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', again); // sizes were measured with other letters
    $('leave').onclick = () => {
      const w = ws;
      ws = null;
      cred = null;
      store(CRED, null);
      last = null;
      if (w) w.close();
      gate();
    };
    let lock = null;
    const awake = () => {
      if (navigator.wakeLock && document.visibilityState === 'visible')
        navigator.wakeLock
          .request('screen')
          .then((x) => {
            lock = x;
          })
          .catch(() => {});
    };
    let woke = false;
    addEventListener('pointerup', () => {
      if (!lock || lock.released) awake();
      if (!woke && loud && last && last.m.phones) {
        woke = true;
        Fx.sound.set(true);
      }
    }); // a phone may only sound after a touch
  }
  if (page === 'screen') {
    let started = false;
    Screen.attach($('screen'));
    show = () => {
      hidden('empty', !last.empty);
      hidden('screen', !!last.empty);
      hidden('begin', started);
      if (!last.empty) Screen.render(last.v);
      else Screen.reset();
    };
    hide = () => {
      for (const i of ['screen', 'empty', 'begin']) $(i).hidden = true;
    };
    relang = () => Screen.relang();
    $('begin').onclick = () => {
      started = true;
      $('begin').hidden = true;
      Fx.sound.set(true);
      const d = document.documentElement;
      if (d.requestFullscreen) d.requestFullscreen().catch(() => {});
    };
    addEventListener('keydown', (e) => {
      if (!last || last.empty || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,button'))
        return;
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) {
        e.preventDefault();
        send({ type: 'next', turn: last.turn });
      }
    });
    if (document.fonts)
      document.fonts.ready.then(() => {
        Screen.relang();
        if (last) show();
      });
  }
  if (page === 'host') {
    let me = null,
      setting = false;
    const E = root.Engine,
      act = (a) => send(a.type === 'next' ? { ...a, turn: last.turn } : a);
    const code = (id) => last.codes[id] || '';
    function qr(id) {
      const p = last.d.guests.find((x) => x.id === id),
        c = code(id);
      if (!p || !c) return;
      $('qr').innerHTML =
        `<h2>${Screen.esc(p.name)}</h2><p>${t('scanMe')}</p>${square(c)}<button class="btn main">${t('close')}</button>`;
      $('qr').querySelector('button').onclick = () => $('qr').close();
      $('qr').dataset.id = id;
      if (!$('qr').open) $('qr').showModal();
    }
    root.Host.attach(
      $('host'),
      act,
      (id) => {
        me = id;
        show();
      },
      { qr, preview: true, keys: true, ask: true },
    );
    root.Setup.attach($('setup'), send, () => {
      setting = false;
      show();
    });
    show = () => {
      const none = !!last.empty;
      if (none) setting = true;
      $('setup').hidden = !setting;
      $('host').hidden = setting;
      $('setupOpen').hidden = none;
      $('setupOpen').textContent = t(setting ? 'backDesk' : 'setup');
      $('results').hidden = none || !last.d.guests.some((p) => p.won);
      $('big').hidden = none || last.d.phones;
      $('door').hidden = none || setting;
      if (setting) return root.Setup.render(last);
      if (!last.d.guests.some((p) => p.id === me)) me = last.d.guests[0].id;
      root.Host.render(last.d, me);
      if ($('qr').open) {
        const p = last.d.guests.find((x) => x.id === +$('qr').dataset.id);
        if (p && p.phone === 'on' && $('qr').dataset.was !== 'on') $('qr').close();
        $('qr').dataset.was = p ? p.phone : '';
      } else {
        const p = last.d.guests.find((x) => x.id === me);
        $('qr').dataset.was = p ? p.phone : '';
      }
    };
    hide = () => {
      $('setup').hidden =
        $('host').hidden =
        $('results').hidden =
        $('setupOpen').hidden =
        $('big').hidden =
        $('door').hidden =
          true;
      if ($('qr').open) $('qr').close();
    };
    relang = () => {
      root.Host.relang();
      root.Setup.relang();
    };
    $('setupOpen').onclick = () => {
      setting = !setting;
      root.Setup.relang();
      show();
    };
    $('results').onclick = () => {
      const d = last.d;
      root.Xlsx.save(
        [
          {
            name: t('winnersSheet'),
            widths: [8, 36, 20, 34, 26, 10],
            text: [1, 2, 3, 4],
            rows: [
              ['roundH', 'prizeH', 'staffH', 'fileName', 'deptH', 'gotH'].map((k) => t(k)),
              ...d.guests
                .filter((p) => p.won)
                .sort((x, y) => x.won.r - y.won.r || x.won.prize - y.won.prize)
                .map((p) => [
                  p.won.r + 1,
                  T.two(d.rounds[p.won.r].prizes[p.won.prize]),
                  p.staff,
                  p.name,
                  p.dept,
                  p.got ? '✓' : '',
                ]),
            ],
          },
        ],
        'winners.xlsx',
      );
    };
  }
  words();
  hide();
  connect();
})(globalThis);
