(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const D = window.Draw,
    S = window.Stage,
    snd = S.sound;
  const KEY = 'gift-board-v1',
    HOLD = 15000;

  /* sets[k] is one circle: each person gives to the next, the last to the first. shown is how many sets are on record. */
  const blank = () => ({ people: [], notes: [], fileName: '', sets: null, shown: 0, sound: true });
  let state = blank();
  let view = '',
    busy = false,
    auto = false,
    timer = 0,
    run = 0,
    swapAt = 0,
    landed = -1e9,
    stale = false;

  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const total = () => state.people.length;
  const count = () => state.sets.length;
  const finished = () => !!state.sets && state.shown === count();
  const pairs = (k) =>
    state.sets[k].map((p, i, s) => ({
      no: i + 1,
      a: state.people[p],
      b: state.people[s[(i + 1) % s.length]],
      to: ((i + 1) % s.length) + 1,
    }));
  const drawnBefore = (k) => state.sets.slice(0, k).reduce((n, s) => n + s.length, 0);
  const say = (t) => {
    $('live').textContent = t;
  };
  const unit = () => {
    const r = document.createElement('div');
    r.style.cssText = 'position:absolute;width:calc(var(--u) * 100)';
    document.body.append(r);
    const w = r.offsetWidth / 100;
    r.remove();
    return w || 1;
  };
  const tall = () => innerWidth <= innerHeight;
  /* gifts still to draw, always as wide as the first number */
  const left = (drawn) => String(total() - drawn).padStart(String(total()).length, '0');

  let noticeTimer = 0;
  function notice(text) {
    clearTimeout(noticeTimer);
    $('notice').textContent = text;
    $('notice').hidden = !text;
    if (text)
      noticeTimer = setTimeout(() => {
        $('notice').hidden = true;
      }, 9000);
  }

  /* ---- saved in this browser only ---- */
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      notice('This browser is not saving the draw. Keep this tab open, and save the results as Excel when you finish.');
    }
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!s || !Array.isArray(s.people) || !s.people.every((p) => p && p.label && typeof p.deptKey === 'string'))
        return;
      const n = s.people.length,
        flat = Array.isArray(s.sets) && s.sets.every(Array.isArray) ? s.sets.flat() : [];
      const whole =
        n > 2 &&
        flat.length === n &&
        new Set(flat).size === n &&
        flat.every((i) => Number.isInteger(i) && i >= 0 && i < n) &&
        s.sets.every((x) => x.length > 1);
      const text = (v) => (v == null ? '' : String(v));
      state = {
        ...blank(),
        people: s.people.map((p) => ({
          ...p,
          no: text(p.no),
          name: text(p.name),
          label: text(p.label),
          dept: text(p.dept),
        })),
        notes: Array.isArray(s.notes) ? s.notes : [],
        fileName: String(s.fileName || ''),
        sound: s.sound !== false,
        sets: whole ? s.sets : null,
        shown: whole ? Math.min(s.sets.length, Math.max(0, s.shown | 0)) : 0,
      };
    } catch (e) {
      /* nothing usable is saved */
    }
  }

  /* ---- confirm ---- */
  function ask({ title, body, yes, no, typed }) {
    const d = $('dialog');
    if (d.open) return Promise.resolve(false);
    $('dTitle').textContent = title;
    $('dBody').textContent = body;
    $('dYes').textContent = yes;
    $('dNo').textContent = no || 'Keep it';
    $('dTyped').hidden = !typed;
    $('dInput').value = '';
    $('dYes').disabled = !!typed;
    d.returnValue = '';
    d.showModal();
    (typed ? $('dInput') : $('dNo')).focus();
    return new Promise((done) => d.addEventListener('close', () => done(d.returnValue === 'yes'), { once: true }));
  }
  $('dYes').value = 'yes';
  $('dNo').onclick = () => $('dialog').close('');
  $('dInput').oninput = () => {
    $('dYes').disabled = $('dInput').value.trim().toUpperCase() !== 'RESET';
  };

  function askToErase(title, yes) {
    const n = state.shown;
    return ask({
      title,
      yes,
      typed: n > 0,
      no: n ? 'Keep this draw' : 'Go back',
      body: n
        ? `This erases ${n === count() ? 'the whole draw' : `${n} of ${count()} sets already drawn`}. You cannot undo it.`
        : 'No set has been drawn yet, so nothing is lost.',
    });
  }

  /* ---- load a list ---- */
  async function useRows(rows, fileName) {
    const { people, notes } = D.readPeople(rows);
    if (people.length < 3)
      throw new Error(
        people.length
          ? `Only ${plural(people.length, 'person was', 'people were')} found. The draw needs at least 3, with full names in column D.`
          : 'No names were found. Put full names in column D of the first sheet.',
      );
    clearTimeout(timer);
    auto = false;
    if (state.sets && !(await askToErase('Replace the list?', 'Replace the list'))) {
      if (view === 'stage') controls();
      return;
    }
    stop();
    state = { ...state, people, notes, fileName, sets: null, shown: 0 };
    save();
    show('check');
  }
  async function openFile(file) {
    if (!file) return;
    if (busy) {
      notice('Wait for this set to finish, then load the file.');
      return;
    }
    notice('');
    try {
      if (file.size > 20e6)
        throw new Error('This file is over 20 MB. Remove pictures and extra sheets, save it and try again.');
      await useRows(await Xlsx.read(await file.arrayBuffer()), file.name);
    } catch (e) {
      notice(
        e instanceof RangeError || e instanceof TypeError
          ? 'This file could not be read. Save it again in Excel as .xlsx and try once more.'
          : e.message,
      );
    }
  }
  function sampleRows() {
    const first = 'Anan Boon Chai Dao Ek Fah Gop Hansa Ice Jom Kanya Lek Mali Nok Oat Pim Rin Som Ton Wan'.split(' ');
    const last = 'Arun Bunma Chaiyo Dechar Inta Kaewta Lertsri Manee Nakorn Phasuk'.split(' ');
    const depts = [
      'Sales',
      'Sales',
      'Sales',
      'Marketing',
      'Finance',
      'IT',
      'Operations',
      'Operations',
      'Human Resources',
      'Legal',
    ];
    return Array.from({ length: 100 }, (_, i) => ({
      row: i + 1,
      cells: [
        String(i + 1),
        '',
        '',
        'Mx. ' + first[i % 20] + ' ' + last[(i * 3 + Math.floor(i / 20)) % 10],
        depts[(i * 7 + Math.floor(i / 10)) % 10],
      ],
    }));
  }

  /* ---- pace: slow to teach, quick in the middle, slow again for the last set. Seconds. ---- */
  const MOVES = ['down', 'outside', 'pairs', 'shuffle', 'slam', 'up', 'centre'];
  function pace(k, sets, n) {
    const last = sets > 1 && k === sets - 1,
      first = k === 0,
      second = k === 1;
    const p = last
      ? { call: 0.75, roll: 6, gap: 3, tense: 9 }
      : first
        ? { call: 0.75, roll: 5, gap: 2.4, tense: 6 }
        : second
          ? { call: 0.5, roll: 4, gap: 1.8, tense: 5 }
          : { call: 0.32, roll: 3.4, gap: 1.2, tense: 4 };
    const move = first || second || last ? 'shuffle' : MOVES[(k - 2) % MOVES.length];
    const tenseAt = p.call * n + 0.5 + p.roll + p.gap * Math.max(0, n - 3);
    return { ...p, move, tenseAt, end: tenseAt + p.tense };
  }
  function lockTimes(k, sets, n) {
    const p = pace(k, sets, n),
      seq = Array.from({ length: n }, (_, i) => i),
      locks = Array(n).fill(p.end);
    const out = seq.map((i) => (i % 2 ? n - 1 - (i >> 1) : i >> 1));
    const order = {
      down: seq,
      up: seq.slice().reverse(),
      outside: out,
      centre: out.slice().reverse(),
      pairs: D.shuffle(seq, D.randomInt),
      shuffle: D.shuffle(seq, D.randomInt),
      slam: seq,
    }[p.move];
    if (p.move === 'slam') return { ...p, locks, tenseAt: p.end - 5 };
    const from = p.tenseAt - p.gap * (n - 3);
    order.slice(0, Math.max(0, n - 3)).forEach((row, j) => {
      const late = p.move === 'shuffle' ? (Math.random() - 0.5) * p.gap * 0.7 : 0;
      locks[row] = from + p.gap * (p.move === 'pairs' ? 2 * (j >> 1) + 1 : j) + late;
    });
    return { ...p, locks };
  }
  function minutes() {
    const sizes = D.setSizes(total());
    return Math.max(
      1,
      Math.ceil((sizes.reduce((s, n, k) => s + pace(k, sizes.length, n).end + HOLD / 1000, 0) + 8 - HOLD / 1000) / 60),
    );
  }

  /* ---- check the list ---- */
  /* Roomy when it fits, tighter when it does not, and a fade when there is still more to scroll to. */
  function fitDepts() {
    const list = $('depts'),
      over = () => list.scrollHeight > list.clientHeight + 2 || list.scrollWidth > list.clientWidth + 2; // columns overflow sideways
    list.className = '';
    if (over()) list.classList.add('dense');
    if (over()) list.classList.add('more');
  }
  function renderCheck() {
    requestAnimationFrame(fitDepts);
    const depts = D.departments(state.people),
      same = D.fewestSame(state.people),
      n = total(),
      sizes = D.setSizes(n);
    $('headcount').textContent = n + ' people';
    $('same').textContent =
      same === 0
        ? 'Nobody will draw someone from their own department.'
        : `At least ${plural(same, 'gift has', 'gifts have')} to stay inside ${depts[0].name}, because ${depts[0].count} of ${n} people work there. The draw keeps it at ${same}.`;
    $('depts').replaceChildren(
      ...depts.map((d) => {
        const li = el('li', d.name);
        li.append(el('b', d.count));
        return li;
      }),
    );
    $('plan').textContent =
      `${sizes.length === 1 ? `One set of ${n}` : `${sizes.length} sets of ${Math.min(...sizes) === Math.max(...sizes) ? sizes[0] : `${Math.min(...sizes)} to ${Math.max(...sizes)}`} people`}, about ${plural(minutes(), 'minute', 'minutes')} on auto-play.${S.calm.matches ? ' This computer has reduced motion on, so names appear without turning.' : ''}`;
    $('notes').hidden = !state.notes.length;
    $('notes').firstElementChild.textContent = plural(state.notes.length, 'row to check', 'rows to check');
    $('notes').lastElementChild.replaceChildren(...state.notes.map((t) => el('li', t)));
    $('people').replaceChildren(
      ...state.people.map((p) => {
        const tr = el('tr');
        tr.append(el('td', p.no), el('td', p.name), el('td', p.label), el('td', p.dept));
        return tr;
      }),
    );
    S.setLamps({ total: tall() ? 0 : n, lit: n, chase: false, party: false });
  }

  /* ---- the board ---- */
  const counter = new S.Line($('counter')),
    bigCount = new S.Line($('bigCount')),
    words = [new S.Line($('word1')), new S.Line($('word2'))];
  const EMPTY = { text: '' };

  /* The rows are shuffled once per set, so the next row down never gives a receiver away. */
  const orders = new WeakMap();
  function boardOrder(k) {
    const set = state.sets[k];
    if (!orders.has(set))
      orders.set(
        set,
        D.shuffle(
          set.map((_, i) => i),
          D.randomInt,
        ),
      );
    const list = pairs(k);
    return orders.get(set).map((i) => list[i]);
  }
  function buildRows(k) {
    const box = $('rows'),
      list = boardOrder(k),
      narrow = tall(),
      u = unit();
    $('stage').dataset.mode = 'rows';
    const rows = list.map((pair) => {
      const row = el('div', null, 'row'),
        left = el('div'),
        right = el('div');
      row.append(left, el('p', 'gives to'), right);
      return { pair, row, left: new S.Flap(left), right: new S.Flap(right) };
    });
    box.replaceChildren(...rows.map((r) => r.row));
    const h = rows[0].left.el.clientHeight,
      w = rows[0].left.el.clientWidth;
    const name = narrow ? Math.min(20, h * 0.36) : Math.min(h * 0.6, 68 * u),
      dept = Math.min(name * 0.6, 34 * u);
    box.style.setProperty('--name', name + 'px');
    box.style.setProperty('--dept', dept + 'px');
    const card = (p, tone) => {
      const pad = narrow ? 18 : 56 * u,
        noteSize = narrow ? 12 : Math.max(dept * 0.68, S.fit(p.dept, 600, dept, w * 0.44));
      const note = narrow ? 0 : Math.min(S.measure(p.dept, 600) * noteSize + 4, w * 0.44) + 18 * u;
      return { text: p.label, note: p.dept, noteSize, tone, size: S.fit(p.label, 700, name, w - pad - note) };
    };
    rows.forEach((r) => {
      r.giver = card(r.pair.a);
      r.giverOn = card(r.pair.a, 'given');
      r.maybe = card(r.pair.b);
      r.final = card(r.pair.b, 'lit');
      r.rest = card(r.pair.b, 'still');
      r.left.show(EMPTY);
      r.right.show(EMPTY);
    });
    return rows;
  }
  function settle(r) {
    r.left.show(r.giverOn);
    r.right.show(r.rest);
    r.row.classList.add('on');
  }

  /* One clock drives every flap. Each row turns through names still in play until its moment comes. */
  function roll(rows, plan, id, onLock) {
    const n = rows.length,
      open = new Set(rows),
      t0 = performance.now();
    let tense = false,
      beat = 0,
      clack = 0;
    rows.forEach((r, i) => {
      r.at = plan.call * n + 0.5 + i * 0.05;
      r.lock = plan.locks[i];
      r.prev = r.next = EMPTY;
      r.called = false;
    });
    const pick = (r) => {
      const pool = [...open].filter((o) => o.pair.b !== r.pair.a && o.maybe !== r.next);
      return pool.length ? pool[D.randomInt(pool.length)].maybe : r.next === EMPTY ? r.maybe : r.next;
    };
    return new Promise((done) => {
      const step = (now) => {
        if (id !== run) return done();
        const t = (now - t0) / 1000;
        rows.forEach((r, i) => {
          const called = (t - i * plan.call) / 0.4;
          if (called > 0 && !r.shown) {
            r.left.turn(EMPTY, r.giver, Math.min(1, called));
            r.shown = called >= 1;
          }
          if (called > 0 && !r.called) {
            r.called = true;
            snd.call();
          }
          if (r.done || t < r.at) return;
          if (!r.len || t >= r.at + r.len) {
            if (r.ending) {
              r.right.turn(r.prev, r.next, 1);
              r.done = true;
              open.delete(r);
              r.left.flipTo(r.giverOn, 300);
              r.row.classList.add('on');
              onLock(r, n - open.size);
              return;
            }
            r.prev = r.next;
            r.at = t;
            r.ending = t >= r.lock;
            r.next = r.ending ? r.final : pick(r);
            const left = r.lock - t;
            r.len = r.ending
              ? 0.36
              : left < 0.5
                ? Math.max(0.12, left)
                : tense
                  ? 0.2 + 0.3 * Math.max(0, 1 - left / plan.tense)
                  : 0.12 + Math.random() * 0.06;
            if (t - clack > 0.05) {
              clack = t;
              snd.clack(tense ? 0.5 : 0.16);
            }
          }
          const p = Math.min(1, (t - r.at) / r.len);
          r.right.turn(r.prev, r.next, p);
        });
        if (!tense && t > plan.tenseAt) {
          tense = true;
          $('stage').classList.add('tense');
          $('status').textContent =
            open.size > 3
              ? 'All at once'
              : plural(open.size, 'to go', 'to go').replace('3', 'Three').replace('2', 'Two').replace('1', 'One');
        }
        if (tense && t > beat) {
          beat = t + 0.85;
          snd.heart();
        }
        open.size ? requestAnimationFrame(step) : done();
      };
      requestAnimationFrame(step);
    });
  }

  async function playSet() {
    if (busy || view !== 'stage' || !state.sets || finished() || performance.now() - landed < 900) return;
    clearTimeout(timer);
    busy = true;
    const id = ++run,
      k = state.shown,
      base = drawnBefore(k),
      plan = lockTimes(k, count(), state.sets[k].length);
    snd.wake();
    S.sweep();
    $('menu').open = false;
    $('status').textContent = '';
    $('stage').classList.add('running');
    heading(k, base);
    controls();
    const rows = buildRows(k);
    S.setLamps({ total: total(), lit: base, from: base, to: base + rows.length, chase: true, party: false });
    if (S.calm.matches) {
      for (const r of rows) {
        settle(r);
        counter.set(left(base + rows.indexOf(r) + 1));
        await wait(250);
        if (id !== run) return;
      }
    } else {
      await roll(rows, plan, id, (r, done) => {
        S.setLamps({ lit: base + done, from: base + done });
        counter.set(left(base + done), 420);
        done < rows.length ? snd.lock(done) : snd.slam();
      });
    }
    if (id !== run) return;
    state.shown = k + 1;
    save();
    S.setLamps({ lit: base + rows.length, chase: false });
    S.burst(innerWidth * 0.2, innerHeight, 70, 1700, 0.8);
    S.burst(innerWidth * 0.8, innerHeight, 70, 1700, 0.8);
    $('stage').classList.remove('tense');
    $('status').textContent = '';
    say(
      `Set ${k + 1}. ` +
        pairs(k)
          .map(({ a, b }) => `${a.label} gives to ${b.label}`)
          .join('. ') +
        '.',
    );
    if (finished()) {
      snd.bell();
      await wait(S.calm.matches ? 3000 : 7000);
      if (id === run) finale(true);
      return;
    }
    await wait(S.calm.matches ? 0 : 700);
    if (id !== run) return;
    snd.bell();
    ready();
    if (auto) timer = setTimeout(playSet, HOLD);
  }
  function ready() {
    busy = false;
    landed = performance.now();
    $('stage').classList.remove('running', 'tense');
    $('status').textContent = '';
    if (stale) {
      stale = false;
      renderStage();
    } else controls();
  }

  function finale(celebrate) {
    busy = false;
    auto = false;
    $('stage').classList.remove('running', 'tense');
    $('stage').dataset.mode = 'big';
    $('big').dataset.show = 'words';
    if (celebrate && !S.calm.matches) words.forEach((w) => w.set(' '.repeat(9)));
    words[0].set('Cheers to', celebrate ? 420 : 0, 90);
    setTimeout(() => words[1].set('all of us', celebrate ? 420 : 0, 90), celebrate && !S.calm.matches ? 800 : 0);
    $('bigTitle').textContent = 'and a great year ahead';
    $('bigTools').hidden = false;
    S.setLamps({ total: total(), lit: total(), chase: false, party: true });
    S.paperRain(true);
    if (celebrate) {
      snd.fanfare();
      [0.08, 0.5, 0.92].forEach((x, i) =>
        setTimeout(() => {
          if (view === 'stage') S.burst(innerWidth * x, innerHeight, 150, 2300, 0.9);
        }, i * 260),
      );
      say('Cheers to all of us, and a great year ahead.');
    }
    controls();
  }

  function heading(k, drawn) {
    $('setName').textContent = `Set ${k + 1} of ${count()}`;
    counter.set(left(drawn));
  }
  function controls() {
    const done = finished(),
      next = state.shown + 1;
    $('draw').textContent = `Draw set ${next}`;
    $('draw').hidden = done || busy;
    $('auto').hidden = done || (busy && !auto);
    $('auto').textContent = auto ? 'Pause auto-play' : 'Auto-play';
    $('auto').setAttribute('aria-pressed', auto);
    $('bigGo').textContent = done ? 'Swap gifts' : 'Draw set 1';
    ['sound', 'bigSound'].forEach((b) => {
      $(b).setAttribute('aria-pressed', state.sound);
      $(b).textContent = state.sound ? 'Sound on' : 'Sound off';
    });
    ['full', 'bigFull'].forEach((b) => {
      $(b).textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
    });
  }
  function renderStage() {
    $('stage').classList.remove('running', 'tense');
    $('status').textContent = '';
    controls();
    if (finished()) return finale(false);
    const k = state.shown;
    S.setLamps({ total: total(), lit: drawnBefore(k), chase: false, party: false });
    if (k) {
      heading(k - 1, drawnBefore(k));
      buildRows(k - 1).forEach(settle);
      return;
    }
    $('stage').dataset.mode = 'big';
    $('big').dataset.show = 'count';
    bigCount.set(left(0));
    $('bigTitle').textContent = 'gifts to give';
    $('bigTools').hidden = false;
  }
  function stop() {
    run++;
    busy = false;
    auto = false;
    clearTimeout(timer);
    $('stage').classList.remove('running', 'tense');
  }

  /* ---- swap list: one set at a time, in circle order ---- */
  function renderSwap(found) {
    const list = pairs(swapAt),
      n = list.length,
      narrow = tall(),
      u = unit();
    $('swapTitle').textContent = `Set ${swapAt + 1} of ${count()}: swap gifts`;
    $('list').replaceChildren(
      ...list.map(({ no, a, b, to }) => {
        const li = el('li', null, 'give' + (a === found ? ' found' : '')),
          from = el('div', null, 'p'),
          dest = el('div', null, 'p to');
        from.append(el('b', a.label), el('i', a.dept));
        dest.append(el('span', to, 'no'), el('b', b.label), el('i', b.dept));
        from.title = a.name;
        dest.title = b.name;
        li.append(el('span', no, 'no'), from, el('span', 'gives to', 'arrow'), dest);
        return li;
      }),
    );
    const h = $('list').firstChild.clientHeight,
      name = narrow ? 17 : Math.min(h * 0.62, 66 * u);
    $('list')
      .querySelectorAll('.p')
      .forEach((p) => {
        const b = p.querySelector('b'),
          i = p.querySelector('i'),
          most = p.clientWidth * 0.42,
          noteSize = narrow ? 12 : Math.max(21 * u, S.fit(i.textContent, 600, 30 * u, most));
        i.style.fontSize = noteSize + 'px';
        const note = narrow ? 0 : Math.min(S.measure(i.textContent, 600) * noteSize, most) + 24 * u,
          no = p.querySelector('.no') ? (narrow ? 38 : 142 * u) : 0;
        b.style.fontSize = S.fit(b.textContent, 700, name, p.clientWidth - note - no) + 'px';
      });
    $('prev').disabled = swapAt === 0;
    const end = swapAt >= state.shown - 1;
    $('next').textContent = !end ? 'Next set' : finished() ? 'Finish' : 'Draw next';
    $('how').textContent = `Pass your gift to the next number. ${n} passes to 1.`;
  }
  function turn(by) {
    if (by > 0 && swapAt >= state.shown - 1) return show('stage');
    const k = Math.min(state.shown - 1, Math.max(0, swapAt + by));
    if (k !== swapAt) {
      swapAt = k;
      $('search').value = '';
      renderSwap();
    }
  }
  let hit = 0;
  function find(again) {
    const q = D.clean($('search').value).toLowerCase();
    if (!q) return renderSwap();
    const has = (p) =>
      p.label.toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || p.no.toLowerCase() === q;
    const all = state.sets.slice(0, state.shown).flatMap((_, k) =>
      pairs(k)
        .filter((x) => has(x.a))
        .map((x) => ({ ...x, k })),
    );
    hit = again ? hit + 1 : 0;
    if (!all.length) {
      renderSwap();
      const later =
        !finished() &&
        state.sets
          .slice(state.shown)
          .flat()
          .map((i) => state.people[i])
          .find(has);
      $('how').textContent = later ? `${later.label} is not on the board yet.` : 'No match. Try a first name.';
      return;
    }
    const m = all[hit % all.length];
    swapAt = m.k;
    renderSwap(m.a);
    $('how').textContent =
      `${m.a.label} is number ${m.no} in set ${m.k + 1} and gives to ${m.b.label.replace(/\.$/, '')}.` +
      (all.length > 1 ? ` Match ${(hit % all.length) + 1} of ${all.length}, press Enter for the next.` : '');
  }
  function exportResults() {
    const rows = [
      [
        'Set',
        'Place in set',
        'Giver no.',
        'Giver',
        'Giver department',
        'Gives to no.',
        'Gives to',
        'Gives to department',
      ],
    ];
    for (let k = 0; k < state.shown; k++)
      pairs(k).forEach(({ no, a, b }) => rows.push([k + 1, no, a.no, a.name, a.dept, b.no, b.name, b.dept]));
    const link = el('a'),
      url = URL.createObjectURL(Xlsx.write(rows, [7, 13, 11, 32, 24, 13, 32, 24], 'Gift list'));
    link.href = url;
    link.download = finished() ? 'gift-list.xlsx' : `gift-list-sets-1-to-${state.shown}.xlsx`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  /* ---- moving between views ---- */
  function show(next) {
    view = next;
    document.body.dataset.view = next;
    ['setup', 'check', 'stage', 'swap'].forEach((v) => {
      $(v).hidden = v !== next;
    });
    S.sweep();
    $('menu').open = false;
    scrollTo(0, 0);
    if (next === 'setup') S.setLamps({ total: 90, lit: 0, chase: false, party: true });
    if (next === 'check') renderCheck();
    if (next === 'stage') renderStage();
    if (next === 'swap') {
      S.setLamps({ total: 0, chase: false, party: false });
      $('search').value = '';
      swapAt = finished() ? 0 : state.shown - 1;
      renderSwap();
    }
    const focus = { check: 'toStage', stage: $('stage').dataset.mode === 'big' ? 'bigGo' : 'draw', swap: 'next' }[next];
    if (focus) $(focus).focus({ preventScroll: true });
  }
  const home = () => show(!total() ? 'setup' : !state.sets ? 'check' : 'stage');
  const pause = () => {
    clearTimeout(timer);
    auto = false;
    $('menu').open = false;
    controls();
  };

  async function startOver() {
    if (busy) return;
    pause();
    if (!(await askToErase('Start over?', 'Erase and start over'))) return;
    stop();
    state.sets = null;
    state.shown = 0;
    save();
    show('check');
  }

  $('pick').onclick = $('other').onclick = () => $('file').click();
  $('file').onchange = () => {
    const f = $('file').files[0];
    $('file').value = '';
    openFile(f);
  };
  $('sample').onclick = () => {
    notice('');
    useRows(sampleRows(), 'Sample names');
  };
  $('toStage').onclick = () => {
    state.sets = D.makeDraw(state.people);
    state.shown = 0;
    save();
    snd.wake();
    show('stage');
  };
  $('draw').onclick = playSet;
  $('bigGo').onclick = () => (finished() ? show('swap') : playSet());
  $('auto').onclick = () => {
    auto = !auto;
    clearTimeout(timer);
    controls();
    if (auto && !busy) {
      landed = -1e9;
      playSet();
    }
  };
  $('revealAll').onclick = async () => {
    pause();
    const more = count() - state.shown;
    if (
      !(await ask({
        title: 'Reveal all?',
        body: `The last ${plural(more, 'set is', 'sets are')} settled at once, without the board. The swap list then shows everyone.`,
        yes: 'Reveal all',
        no: 'Keep drawing',
      }))
    )
      return;
    state.shown = count();
    save();
    finale(true);
  };
  $('reset').onclick = $('bigReset').onclick = startOver;
  $('sound').onclick = $('bigSound').onclick = () => {
    state.sound = !state.sound;
    snd.set(state.sound);
    snd.wake();
    save();
    controls();
  };
  $('full').onclick = $('bigFull').onclick = () => {
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    if (p) p.catch(() => notice('This browser did not allow full screen. Try F11.'));
  };
  document.addEventListener('fullscreenchange', controls);
  document.addEventListener('pointerdown', (e) => {
    if ($('menu').open && !$('menu').contains(e.target)) $('menu').open = false;
  });
  /* After a mouse click, let go of the button, so Space still draws. Keyboard users keep their place. */
  $('stage').addEventListener('click', (e) => {
    if (e.target.closest('.menu div')) $('menu').open = false;
    if (e.detail && document.activeElement && document.activeElement !== document.body && !$('dialog').open)
      document.activeElement.blur();
  });
  $('toSwap').onclick = () => {
    pause();
    show('swap');
  };
  $('back').onclick = home;
  $('save').onclick = exportResults;
  $('prev').onclick = () => turn(-1);
  $('next').onclick = () => turn(1);
  $('search').oninput = () => find(false);
  $('search').onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      find(true);
    }
  };

  /* Space, Enter and presentation clickers draw the next set, or turn the swap list. */
  document.addEventListener('keydown', (e) => {
    if ($('dialog').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && $('menu').open) {
      $('menu').open = false;
      $('draw').focus({ preventScroll: true });
      return;
    }
    const inField = e.target.matches && e.target.matches('input'),
      onControl = e.target.closest && e.target.closest('button,input,summary');
    const fwd = e.key === 'PageDown' || e.key === 'ArrowRight',
      back = e.key === 'PageUp' || e.key === 'ArrowLeft';
    if (view === 'swap' && !(inField && e.key.startsWith('Arrow'))) {
      if (fwd) {
        e.preventDefault();
        turn(1);
      }
      if (back) {
        e.preventDefault();
        turn(-1);
      }
      return;
    }
    if (view !== 'stage') return;
    if (fwd || ((e.key === ' ' || e.key === 'Enter') && !onControl)) {
      e.preventDefault();
      if (e.repeat || busy) return;
      finished() ? show('swap') : playSet();
    } else if (e.repeat && (e.key === ' ' || e.key === 'Enter')) e.preventDefault();
  });

  let drags = 0;
  const hasFile = (e) => e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
  addEventListener('dragenter', (e) => {
    if (hasFile(e)) {
      drags++;
      document.body.classList.add('dropping');
    }
  });
  addEventListener('dragleave', (e) => {
    if (hasFile(e) && --drags <= 0) {
      drags = 0;
      document.body.classList.remove('dropping');
    }
  });
  addEventListener('dragover', (e) => {
    if (hasFile(e)) e.preventDefault();
  });
  addEventListener('drop', (e) => {
    if (!hasFile(e)) return;
    e.preventDefault();
    drags = 0;
    document.body.classList.remove('dropping');
    if (!$('dialog').open) openFile(e.dataTransfer.files[0]);
  });

  /* Another tab changed the draw: follow it, so two tabs never disagree. */
  addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    const draw = (s) => JSON.stringify([s.people, s.sets, s.shown]);
    try {
      const other = JSON.parse(e.newValue);
      if (other && draw(other) === draw(state)) return;
    } catch (x) {
      /* fall through and reload */
    }
    stop();
    if ($('dialog').open) $('dialog').close('');
    state = blank();
    load();
    home();
  });

  addEventListener('resize', () => {
    if (view === 'check') fitDepts();
  });
  let resizing = 0;
  addEventListener('resize', () => {
    clearTimeout(resizing);
    resizing = setTimeout(() => {
      if (view === 'swap') $('search').value ? find(false) : renderSwap();
      else if (view === 'stage') {
        if (busy) stale = true;
        else renderStage();
      }
    }, 150);
  });

  load();
  snd.set(state.sound);
  Promise.all(['500', '600', '700'].map((w) => document.fonts.load(w + ' 20px "Chakra Petch"', 'Aก')))
    .catch(() => {})
    .then(home);
})();
