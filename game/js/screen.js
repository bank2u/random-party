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
    ['lobby', 'end'].includes(v.phase)
      ? 'red'
      : v.winners
        ? { who: 'sky', host: 'red', ask: 'red' }[v.at] || 'win'
        : (view(v) && view(v).screen.ground(v)) || 'ink';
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
    if (v.winners && v.one) return stand(v);
    const all = {};
    if (v.winners) {
      cards(v).forEach((c) => {
        all[v.winners[c.i].id] = {
          x: c.x + c.w / 2,
          y: c.y + c.h * (c.big > 2 ? 0.68 : 0.6),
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
  /* One prize at a time: where the winners stand, from head to foot. Nobody while the presenter speaks, and the picture of
     one winner is drawn by `poster` */
  const FEET = { who: [890, 620, 920], ask: [860, 610, 910], done: [800, 540, 860] }; // of one row, or of two
  function stand(v) {
    if (v.at === 'host' || v.at === 'open') return {};
    const list = v.at === 'ask' ? v.winners.filter((w) => !w.prize) : v.winners,
      one = list.length <= 7,
      feet = FEET[v.at || 'done'].slice(one ? 0 : 1),
      cols = one ? list.length : Math.ceil(list.length / 2),
      step = Math.min(360, 1800 / cols),
      s = Math.min(one ? 2.7 : 1.45, step / 130),
      out = {};
    list.forEach((w, i) => {
      const row = i < cols ? 0 : 1,
        inRow = row ? list.length - cols : cols;
      out[w.id] = {
        x: 960 + ((i % cols) - (inRow - 1) / 2) * step,
        y: feet[row] + 28 * s, // the name has its own place, where it may take two lines
        feet: feet[row],
        step,
        s,
        mood: v.at === 'ask' ? 'nervous' : 'happy',
        cls: 'star bare',
      };
    });
    return out;
  }
  function cards(v) {
    const n = v.winners.length;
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
      const full = /^star/.test(p.cls),
        look = mood + (full ? '-full' : ''); // in the crowd only heads; a winner shows from head to foot
      if (k.look !== look) {
        k.look = look;
        k.d.firstChild.innerHTML = root.Cast.svg(+id, mood, full);
      }
      if (k.name !== name) {
        k.name = name;
        k.d.lastChild.textContent = name;
        k.d.lastChild.style.fontSize = fit(name, 25, 104, 700) + 'px';
      }
      k.d.className = `who ${mood} ${p.cls || ''} ${+id === mine ? 'mine' : ''}`;
      if (+id === mine) k.d.dataset.you = t('you');
      k.d.style.transform = `translate(${p.x}px,${p.y}px) scale(${p.s})`;
      k.d.style.zIndex = Math.round(p.y / 10) + (full ? 200 : 0) + (+id === mine ? 100 : 0);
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
  /* the largest letters with which a text fills its box, on as many lines as it takes. Words stay whole while they can */
  const room = (text, size, w, h) => {
    const rows = (f) => {
      let n = 1,
        x = 0;
      for (const word of text.split(' ')) {
        const long = wideAt(word, f, 600);
        if (long > w) {
          if (f > 60) return 99;
          n += Math.ceil(long / (w * 0.85)); // Thai has no spaces, so the browser breaks it
          x = 0;
        } else if (x && x + wideAt(' ' + word, f, 600) > w) {
          n++;
          x = long;
        } else x += long + (x ? wideAt(' ', f, 600) : 0);
      }
      return n;
    };
    while (size > 24 && rows(size) * size * 1.3 > h) size -= 2;
    return size;
  };
  /* The winners of a game that opens its prizes by itself. Each picture has one subject: all of them, the presenter, one
     prize, one winner, and all of them again with what they got. Where it is: `turnTo` in js/engine.js */
  const RAYS = '<div class="rays"></div>';
  const title1 = (line, more) => `<div class="title1"><h1>${esc(line)}</h1>${more ? `<p>${esc(more)}</p>` : ''}</div>`;
  const nth = (v) => t('prizeNo', v.turn.k, v.winners.length);
  function oneByOne(v) {
    const n = v.winners.length;
    if (v.at === 'who') return head(v, '') + title1(...theyWin(v)) + tags(v, (w) => (w.extra ? t('luckyExtra') : ''));
    if (v.at === 'host')
      return (
        head(v, '') +
        presenter('wait', 190, 190, 640) +
        says([t('prizesNext'), n > 1 ? t('whoGetsWhich') : ''], 920, 380, 860, 96)
      );
    if (v.at === 'ask') {
      const prize = two(v.turn.prize);
      return `<div class="beam"></div><div class="pool"></div><div class="plate"><div><p>${nth(v)}</p><h1 style="font-size:${room(prize, 140, 1500, 190)}px">${esc(prize)}</h1></div></div>${tags(v, () => '')}`;
    }
    if (v.at === 'open') return v.turn ? poster(v) : '';
    return (
      RAYS +
      (oneRow(v) ? '<div class="band all"></div>' : '') +
      head(v, '') +
      title1(t('roundWinners')) +
      tags(v, (w) => two(w.prize))
    );
  }
  const theyWin = (v) => {
    const n = v.winners.length;
    return n > 1 ? [t('theyWin', n), t('theyWinMore')] : [t('oneWins'), t('oneWinsMore')];
  };
  const oneRow = (v) => v.winners.length <= 7;
  /* the name of each one who stands, and a line below it */
  function tags(v, say) {
    return Object.entries(stand(v))
      .map(([id, p]) => {
        const name = v.names[id],
          line = say(v.winners.find((w) => w.id === +id)),
          big = p.s > 1.45,
          w = p.step - 20;
        return `<div class="tag1" data-id="${id}" style="left:${p.x - w / 2}px;top:${p.feet + 14}px;width:${w}px"><b style="font-size:${room(name, big ? 56 : 36, w, big ? 92 : 50)}px">${esc(name)}</b>${line ? `<span style="font-size:${room(line, big ? 34 : 28, w, big ? 130 : 66)}px">${esc(line)}</span>` : ''}</div>`;
      })
      .join('');
  }
  function poster(v) {
    const w = v.winners.find((x) => x.id === v.turn.id),
      name = v.names[w.id],
      prize = two(v.turn.prize),
      mark = said(v, w);
    return `${RAYS}<div class="band"></div><div class="star1">${root.Cast.svg(w.id, 'happy', true)}</div><div class="name1"><p>${t('congrats')}</p><h1 style="font-size:${room(name, 300, 940, 400)}px">${esc(name)}</h1></div><div class="gift1"><h2 style="font-size:${room(prize, 112, 940, mark ? 150 : 200)}px">${esc(prize)}</h2>${mark ? `<p>${esc(mark)}</p>` : ''}</div>`;
  }
  /* A light that goes round the last ones while a prize waits for its winner. It never slows down and never lands: this page
     does not know who it will be either. `node` is the scene, and the light goes out with it. show(i) moves it */
  function hop(node, n, show, held) {
    if (n > 1 && root.Fx.calm.matches) return; // everyone stays bright: one light that stands still would seem to choose
    let i = Math.floor(Math.random() * n);
    show(i);
    if (n < 2) return;
    const on = () => {
      if (!node.isConnected) return;
      if (!held() && node.offsetParent) show((i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n));
      setTimeout(on, 170);
    };
    setTimeout(on, 500); // long enough to read the prize first
  }
  function light(v) {
    const at = stand(v),
      ids = Object.keys(at),
      beam = $('.beam'),
      pool = $('.pool'),
      names = scene.querySelectorAll('.tag1'),
      w = W * at[ids[0]].s * 1.25;
    beam.style.width = pool.style.width = w + 'px';
    hop(
      beam,
      ids.length,
      (i) => {
        const p = at[ids[i]];
        beam.style.transform = `translateX(${p.x - w / 2}px) scaleY(${(p.feet + 10) / 1000})`;
        pool.style.transform = `translate(${p.x - w / 2}px,${p.feet - 34}px)`;
        names.forEach((x) => x.classList.toggle('lit', x.dataset.id === ids[i]));
        ids.forEach((id, j) => tokens.get(id) && tokens.get(id).d.classList.toggle('lit', i === j));
      },
      () => el.classList.contains('paused'),
    );
  }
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
        return `<div class="intro"><div><p>${t('round', v.r + 1, v.rounds)}</p><h1 style="font-size:${fit(name, 190, 1000)}px">${esc(name)}</h1><h2>${esc(t(v.game + '_how'))}</h2></div><ul style="--fs:${size}px"><li>${v.last ? t('bigRound') : t('prizesTonight')}</li>${v.prizes.map((p) => `<li>${esc(two(p))}</li>`).join('')}</ul></div>`;
      }
      case 'winners':
      case 'settled':
        if (v.one) return oneByOne(v);
        return (
          head(v, t('winners')) +
          cards(v)
            .map((c) => {
              const w = v.winners[c.i],
                prize = w.prize ? two(w.prize) : '?',
                tag = said(v, w);
              return `<div class="card ${w.prize ? 'open' : ''}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px"><p style="font-size:${fit(prize, c.big > 2 ? 58 : 46, c.w - 40)}px">${esc(prize)}</p>${tag ? `<small style="font-size:${fit(tag, 28, c.w - 40, 500)}px">${esc(tag)}</small>` : ''}</div>`;
            })
            .join('')
        );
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
      v.winners && JSON.stringify([v.winners, v.at]),
      v.phase === 'lobby' && v.here,
      v.ask,
    ].join('/');
    const fresh = now !== key;
    el.dataset.phase = v.phase;
    el.dataset.at = v.one && v.winners ? v.at || (oneRow(v) ? 'row' : 'rows') : '';
    if (fresh) {
      key = now;
      scene.innerHTML = build(v);
    }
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
    if (fresh && v.at === 'ask') light(v);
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
    if (v.one && v.at !== was.at && was.phase && v.winners) {
      if (v.at === 'who') S.good();
      if (v.at === 'host') S.tap();
      if (v.at === 'ask') S.lock();
      if (v.at === 'open') {
        open === v.winners.length && v.last ? S.grand() : S.open();
        B(480, 760, 120, 1700, 2.6);
      }
    }
    if (v.phase === 'winners' && v.slow && !v.one && was.phase === 'winners' && open > (was.open || 0)) {
      const c = cards(v)[open - 1];
      open === v.winners.length && v.last ? S.grand() : S.open();
      B(c.x + c.w / 2, c.y + c.h * 0.6, open === v.winners.length ? 200 : 80, 1500, 3);
    }
  }
  root.Screen = {
    room,
    theyWin,
    nth,
    hop,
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
