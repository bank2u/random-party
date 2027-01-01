/* The big screen: a 1920 x 1080 picture, scaled to fit. Every guest is one character that walks from scene to scene.
   What happens inside a round is drawn by games/<name>/view.js, with the helpers in `kit`. */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a),
    two = (s) => T.two(s);
  /* the game that is being played, or nothing between two games */
  const SHARED = ['lobby', 'intro', 'winners', 'settled', 'end'];
  const view = (v) => root.Games.views[v.game];
  const playing = (v) => (SHARED.includes(v.phase) ? null : view(v));
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const pen = document.createElement('canvas').getContext('2d'),
    wide = new Map(); // measuring is slow, and the same names come again and again
  if (document.fonts && document.fonts.addEventListener)
    document.fonts.addEventListener('loadingdone', () => wide.clear()); // measured with the wrong letters
  const wideAt = (text, size, weight = 700) => {
    const k = weight + '|' + text;
    let w = wide.get(k);
    if (w == null) {
      if (wide.size > 600) wide.clear();
      pen.font = `${weight} 100px Mitr, Tahoma, sans-serif`;
      wide.set(k, (w = pen.measureText(text).width));
    }
    return (w * size) / 100;
  };
  const fit = (text, size, width, weight) => Math.floor(Math.min(size, (width / wideAt(text, 100, weight)) * 98));
  /* the paper every page stands on, so a phone and the big screen are the same colour in the same moment */
  const ground = (v) =>
    ['lobby', 'end'].includes(v.phase) ? 'red' : v.winners ? 'win' : (view(v) && view(v).screen.ground(v)) || 'ink';
  let el,
    art,
    scene,
    host,
    key = '',
    was = {},
    tokens = new Map(),
    mine = 0,
    W = 116,
    H = 150;

  function attach(node) {
    host = node;
    host.innerHTML =
      '<div class="screen"><div class="scene"></div><div class="folk"></div><div class="over"></div><canvas class="paper" aria-hidden="true"></canvas></div>';
    el = host.firstChild;
    scene = el.children[0];
    art = el.children[1];
    root.Fx.attach(el.querySelector('canvas'));
    new ResizeObserver(size).observe(host);
    size();
  }
  function size() {
    const k = Math.min(host.clientWidth / 1920, host.clientHeight / 1080) || 0.1;
    el.style.transform = `translate(${(host.clientWidth - 1920 * k) / 2}px,${(host.clientHeight - 1080 * k) / 2}px) scale(${k})`;
  }

  /* ---- places for characters: { x, y, s, mood, cls }. x and y are the middle of the feet. ---- */
  function grid(ids, box, max, extra) {
    const out = {},
      n = ids.length;
    if (!n) return out;
    let s = max,
      cols = 1;
    for (; s > 0.3; s -= 0.02) {
      cols = Math.max(1, Math.floor(box.w / (W * s)));
      if (Math.ceil(n / cols) * H * s <= box.h) break;
    }
    let rows = Math.ceil(n / cols);
    cols = Math.ceil(n / rows);
    const gapX = Math.min(box.w / cols, W * s * 1.35),
      gapY = Math.min(box.h / rows, H * s * 1.25),
      top = box.end ? box.y + box.h - rows * gapY : box.y + (box.h - rows * gapY) / 2;
    ids.forEach((id, i) => {
      const r = Math.floor(i / cols),
        inRow = r === rows - 1 ? n - r * cols : cols;
      out[id] = Object.assign(
        { x: box.x + box.w / 2 + ((i % cols) - (inRow - 1) / 2) * gapX, y: top + (r + 1) * gapY - 6, s },
        extra,
      );
    });
    return out;
  }
  const crowd = (ids, extra) => grid(ids, { x: 50, y: 800, w: 1820, h: 260 }, 0.72, extra);

  /* a game with a list of the best so far: they stand beside the board, and everyone else below */
  const beside = (v, gone, mood = 'nervous') => {
    const all = {};
    for (const [id, p] of Object.entries(crowd(v.pool)))
      all[id] = gone(+id) ? { ...p, mood: 'out', cls: 'gone' } : { ...p, mood };
    v.board.forEach((x, i) => {
      if (x.id == null) return; // whose it is comes later
      all[x.id] = { x: 1440, y: 268 + (i + 1) * ROW + 8, s: 0.56, mood: 'happy', cls: 'bare quick' };
    });
    return all;
  };

  const opened = (v) => (v.winners ? v.winners.filter((w) => w.prize).length : 0);
  /* how this prize was won, in the words of the game */
  const said = (v, w) => (w.extra ? t('luckyExtra') : w.mark != null && view(v).mark ? view(v).mark(w.mark) : '');

  function place(v) {
    if (v.phase === 'lobby') return grid(v.pool, { x: 490, y: 340, w: 1390, h: 710 }, 1.15); // beside the presenter
    if (v.phase === 'intro') return crowd(v.alive);
    if (playing(v)) return playing(v).screen.place(v, kit);
    const all = {};
    if (v.winners) {
      const now = inTurn(v) ? opened(v) - 1 : -1;
      cards(v).forEach((c) => {
        const w = v.winners[c.i];
        if (c.i === now) {
          all[w.id] = { x: SPOT.x + 290, y: SPOT.y + SPOT.h - 88, s: 2.5, mood: 'happy', cls: 'star' };
          return;
        }
        all[w.id] = {
          x: c.x + c.w / 2,
          y: c.y + c.h * (c.big > 2 ? 0.68 : inTurn(v) ? 0.64 : 0.6),
          s: c.big,
          mood: 'happy',
          cls: 'star',
        };
      });
    } else if (v.phase === 'end')
      v.taken.forEach((w, i) => {
        const c = endSpot(i, v.taken.length);
        all[w.id] = { x: c.x + 45, y: c.y + 108, s: 0.66, mood: 'happy', cls: 'bare' };
      });
    return all;
  }
  /* one prize at a time: the newest stands large in the middle, and everyone has a small place below */
  const inTurn = (v) => v.one && v.phase === 'winners';
  const SPOT = { x: 410, y: 210, w: 1100, h: 470 };
  function cards(v) {
    const n = v.winners.length;
    if (inTurn(v)) {
      const w = Math.min(300, 1800 / n - 16);
      return v.winners.map((_, i) => ({
        i,
        w,
        h: 310,
        x: 960 + (i - n / 2) * (w + 16) + 8,
        y: 730,
        big: Math.min(1.35, w / 150),
      }));
    }
    const top = n > 5 ? Math.ceil(n / 2) : n,
      rows = n > top ? 2 : 1,
      w = rows === 2 ? 420 : Math.min(420, 1780 / n - 20),
      h = rows === 2 ? 400 : 560;
    return v.winners.map((_, i) => {
      const r = i < top ? 0 : 1,
        inRow = r ? n - top : top,
        c = r ? i - top : i;
      return {
        i,
        w,
        h,
        x: 960 + (c - inRow / 2) * (w + 24) + 12,
        y: (rows === 2 ? 210 : 300) + r * (h + 22),
        big: rows === 2 ? 1.65 : 2.5,
      };
    });
  }
  const endSpot = (i, n) => {
    const rows = Math.ceil(n / 5);
    return { x: 60 + Math.floor(i / rows) * 364, y: 220 + (i % rows) * Math.min(134, 820 / rows) };
  };

  function folk(v) {
    const want = place(v),
      came = document.createDocumentFragment();
    for (const id in v.names) {
      const p = want[id];
      if (!p || tokens.has(id)) continue;
      const d = document.createElement('div');
      d.className = 'who';
      d.innerHTML = `<div class="body"></div><b></b>`;
      d.style.setProperty('--beat', 1.3 + ((id * 37) % 60) / 100 + 's');
      d.style.setProperty('--off', -((id * 53) % 200) / 100 + 's');
      d.style.setProperty('--walk', ((id * 29) % 30) / 100 + 's');
      d.style.transform = `translate(${p.x}px,1250px) scale(${p.s})`;
      came.append(d);
      tokens.set(id, { d, sig: '' });
    }
    if (came.firstChild) {
      art.append(came);
      void art.offsetWidth; // once for all of them: they start below the picture and walk in
    }
    for (const [id, name] of Object.entries(v.names)) {
      const k = tokens.get(id),
        p = want[id];
      if (!k) continue;
      const sig = p ? [Math.round(p.x), Math.round(p.y), p.s.toFixed(2), p.mood, p.cls, name].join() : 'none';
      if (sig === k.sig) continue;
      k.sig = sig;
      if (!p) {
        k.d.className = 'who hide';
        continue;
      }
      const mood = p.mood || 'idle';
      const look = mood + (p.cls === 'star' ? '-full' : ''); // in the crowd only heads; a winner shows from head to foot
      if (k.look !== look) {
        k.look = look;
        k.d.firstChild.innerHTML = root.Cast.svg(+id, mood, p.cls === 'star');
      }
      if (k.name !== name) {
        k.name = name;
        k.d.lastChild.textContent = name;
        k.d.lastChild.style.fontSize = fit(name, 25, 104, 700) + 'px';
      }
      k.d.className = `who ${mood} ${p.cls || ''} ${+id === mine ? 'mine' : ''}`;
      if (+id === mine) k.d.dataset.you = t('you');
      k.d.style.transform = `translate(${p.x}px,${p.y}px) scale(${p.s})`;
      k.d.style.zIndex = Math.round(p.y / 10) + (p.cls === 'star' ? 200 : 0) + (+id === mine ? 100 : 0);
    }
    for (const [id, k] of tokens)
      if (!(id in v.names)) {
        k.d.remove();
        tokens.delete(id);
      }
  }

  /* ---- scenery ---- */
  const secs = (ms) => Math.ceil(ms / 1000);
  const head = (v, title, sub) =>
    `<header>${v.demo ? `<p class="demo1">${t('practice')}</p>` : `<p>${v.r >= 0 ? t('round', v.r + 1, v.rounds) : ''}</p>`}<h1 style="font-size:${fit(title, 96, 1240)}px">${esc(title)}</h1>${sub ? `<h2>${esc(sub)}</h2>` : ''}<i class="clock" hidden></i></header>`;
  /* before a game starts: [what is coming, what to know], and the seconds as large as they go */
  const countdown = ([line, more]) => `<div class="soon"><p>${esc(line)}</p><b></b><strong>${esc(more)}</strong></div>`;
  const count = (e, left) => {
    const n = String(Math.max(1, secs(left || 0)));
    if (!e || e.textContent === n) return;
    e.textContent = n;
    e.classList.toggle('last', n === '1');
    e.style.animation = 'none'; // every number lands again
    void e.offsetWidth;
    e.style.animation = '';
  };
  const soon = (v) => !!playing(v) && !!view(v).countdown && view(v).countdown(v);
  const ROW = 76;
  /* the presenter says something: a large one with words beside it, or a small one that only stands there */
  const presenter = (pose, x, y, w) =>
    `<div class="presents" style="left:${x}px;top:${y}px;width:${w}px">${root.Presenter.svg(pose)}</div>`;
  const says = ([line, more], x, y, w, size) =>
    `<div class="says" style="left:${x}px;top:${y}px;width:${w}px"><b style="font-size:${fit(line, size, w - 80)}px">${esc(line)}</b>${more ? `<span style="font-size:${Math.round(Math.max(30, size * 0.42))}px">${esc(more)}</span>` : ''}</div>`;
  /* before a result: nobody knows yet, and the host decides when it starts */
  const announce = (v) => !!playing(v) && !!view(v).announce && view(v).announce(v);
  const board = (title) => `<div class="board"><h3>${title}</h3><ol></ol></div>`;

  function build(v) {
    switch (v.phase) {
      case 'lobby':
        return `<div class="lobby"><h1>${t('title')}</h1><p><b class="count">${v.here}</b> ${t('guestsHere')}</p></div>${says([t('hello'), t('helloMore')], 50, 370, 410, 56)}${presenter('talk', 50, 590, 420)}`;
      case 'intro': {
        const name = t(v.game + '_name'),
          lines = (f) =>
            v.prizes.reduce((n, p) => {
              const w = wideAt(two(p), f, 600);
              return n + (w < 540 ? 1 : Math.ceil(w / 440)); // a line that wraps ends at a word, so it is not full
            }, 0);
        let size = 46;
        while (size > 20 && lines(size) * size * 1.5 > 560) size--;
        return `${presenter('talk', 40, 240, 370)}<div class="intro"><div><p>${t('round', v.r + 1, v.rounds)}</p><h1 style="font-size:${fit(name, 150, 700)}px">${esc(name)}</h1><h2>${esc(t(v.game + '_how'))}</h2></div><ul style="--fs:${size}px"><li>${v.last ? t('bigRound') : t('prizesTonight')}</li>${v.prizes.map((p) => `<li>${esc(two(p))}</li>`).join('')}</ul></div>`;
      }
      case 'winners':
      case 'settled': {
        const list = cards(v);
        const spot = inTurn(v) && v.winners[opened(v) - 1],
          mark = spot && said(v, spot);
        return (
          head(v, t('winners')) +
          (inTurn(v)
            ? presenter(spot ? 'cheer' : 'talk', 30, 260, 350) +
              `<div class="first ${spot ? 'open' : ''}" style="left:${SPOT.x}px;top:${SPOT.y}px;width:${SPOT.w}px;height:${SPOT.h}px">${
                spot
                  ? `<div><p style="--size:${fit(two(spot.prize), 92, 1100)}px">${esc(two(spot.prize))}</p>${mark ? `<small>${esc(mark)}</small>` : ''}</div>`
                  : '<strong>?</strong>'
              }</div>`
            : '') +
          list
            .map((c) => {
              const w = v.winners[c.i],
                prize = w.prize ? two(w.prize) : '?',
                tag = inTurn(v) ? '' : said(v, w);
              return `<div class="card ${w.prize ? 'open' : ''} ${inTurn(v) ? 'low' : ''}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px"><p style="font-size:${inTurn(v) ? Math.max(18, fit(prize, 34, (c.w - 30) * 1.6)) : fit(prize, c.big > 2 ? 58 : 46, c.w - 40)}px">${esc(prize)}</p>${tag ? `<small style="font-size:${fit(tag, 28, c.w - 40, 500)}px">${esc(tag)}</small>` : ''}</div>`;
            })
            .join('')
        );
      }
      case 'end':
        return (
          `<div class="ending"><h1>${t('allWinners')}</h1></div>` +
          (v.taken.length > 15 // three rows leave room below for a proper goodbye
            ? presenter('cheer', 1640, 8, 205)
            : says([t('say_end'), v.taken.length ? t('say_settled') : ''], 820, 760, 900, 80) +
              presenter('cheer', 330, 630, 420)) +
          v.taken
            .map((w, i) => {
              const c = endSpot(i, v.taken.length),
                p = two(w.prize),
                n = v.names[w.id];
              return `<div class="entry" style="left:${c.x + 92}px;top:${c.y + 16}px"><b style="font-size:${fit(n, 38, 256)}px">${esc(n)}</b><span style="font-size:${fit(p, 28, 256, 500)}px">${esc(p)}</span></div>`;
            })
            .join('')
        );
    }
    if (soon(v)) return head(v, '') + countdown(soon(v));
    if (announce(v)) return head(v, '') + presenter('wait', 130, 190, 590) + says(announce(v), 780, 300, 1010, 120);
    return playing(v) ? playing(v).screen.build(v, kit) : '';
  }

  const $ = (q) => scene.querySelector(q),
    text = (q, s) => {
      const e = $(q);
      if (e && e.textContent !== String(s)) e.textContent = s;
    };
  const kit = {
    esc,
    fit, // (text, largest size, width, weight): the font size that fits
    grid, // (ids, { x, y, w, h }, largest scale, extra): places in rows
    crowd, // everyone in a strip along the bottom
    beside,
    presenter, // (pose, x, y, width): the presenter, standing by
    head: (...a) => head(...a),
    board,
    $,
    text, // (selector, words): writes only when the words changed
  };
  function clock(v) {
    const c = $('.clock');
    if (c) {
      c.hidden = v.left == null || !!$('.soon,.noclock'); // a scene that shows the time itself
      if (v.left != null) {
        text('.clock', secs(v.left));
        c.classList.toggle('hot', v.left < 5500);
      }
    }
  }

  function render(v) {
    const now = [
      root.Text.lang,
      v.r,
      v.phase,
      v.q,
      v.winners && JSON.stringify(v.winners),
      v.phase === 'lobby' && v.here,
      v.ask,
    ].join('/');
    if (now !== key) {
      key = now;
      el.dataset.phase = v.phase;
      scene.innerHTML = build(v);
    }
    el.dataset.phase = v.phase;
    host.dataset.ground = ground(v);
    el.classList.toggle('paused', v.paused);
    const over = el.children[2];
    if (v.paused !== was.paused || over.dataset.l !== root.Text.lang) {
      over.dataset.l = root.Text.lang;
      over.innerHTML = v.paused ? `<h1>${t('paused')}</h1>` : '';
    }
    clock(v);
    if (soon(v)) count($('.soon b'), v.left);
    if (playing(v)) playing(v).screen.live(v, kit);
    if ($('.board')) {
      const { value, diff, empty } = view(v),
        o = $('.board ol'),
        rows =
          (v.board || [])
            .map((x) => {
              const name = x.id == null ? '?' : v.names[x.id];
              return `<li><b style="font-size:${fit(name, 34, 190)}px">${esc(name)}</b><strong style="font-size:${fit(value(x.n, x, v), 44, 170)}px">${value(x.n, x, v)}${diff ? `<small>${x.id == null ? '?' : esc(diff(x, v))}</small>` : ''}</strong></li>`;
            })
            .join('') || `<li class="none">${empty(v)}</li>`;
      if (o.dataset.now !== rows) {
        o.dataset.now = rows;
        o.innerHTML = rows;
      }
    }
    folk(v);
    sounds(v); // last: a picture that fails must never set off paper again and again
    was = { ...v, sec: v.left == null ? null : secs(v.left), open: opened(v) };
  }

  function sounds(v) {
    const S = root.Fx.sound,
      B = root.Fx.burst,
      entered = was.phase && (v.phase !== was.phase || v.r !== was.r); // opening the page is not a moment to celebrate
    if (v.left != null && was.sec != null && secs(v.left) !== was.sec && secs(v.left) <= 5) S.tick();
    if (v.named > was.named && v.phase === was.phase) {
      // the names of the best come up one by one
      if (v.named < v.board.length) S.tap();
      else {
        S.good();
        B(1600, 420, 90, 1200, 2.4);
      }
    }
    if (playing(v)) playing(v).screen.sound(v, was, { sound: S, burst: B, entered });
    if (entered) {
      if (v.phase === (v.one ? 'settled' : 'winners') && !(v.slow && !v.one)) {
        S.grand();
        B(260, 1080, 80, 1900, 0.9);
        B(1660, 1080, 80, 1900, 0.9);
      }
      if (v.phase === 'end') {
        S.grand();
        B(260, 1080, 160, 2000, 1);
        B(1660, 1080, 160, 2000, 1);
      }
    }
    const open = opened(v);
    if (v.phase === 'winners' && (v.slow || v.one) && was.phase === 'winners' && open > (was.open || 0)) {
      const c = v.one ? SPOT : cards(v)[open - 1];
      open === v.winners.length && v.last ? S.grand() : S.open();
      B(c.x + c.w / 2, c.y + c.h * 0.6, open === v.winners.length ? 200 : 80, 1500, 3);
    }
  }
  root.Screen = {
    countdown,
    count,
    attach,
    render,
    mark(id) {
      mine = id;
    },
    reset() {
      key = '';
      was = {};
      tokens.clear();
      art.replaceChildren();
      root.Fx.sweep();
    },
    relang() {
      key = '';
    },
    esc,
    fit,
    ground,
  };
})(globalThis);
