(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const D = window.Draw, S = window.Stage, snd = S.sound;
  const KEY = 'gift-circle-v1';
  const FIRST_SPIN = 3600, NEXT_SPIN = 2000, SOLO_SPIN = 4400, AFTER_ROW = 450;
  const dwell = (rows) => 2600 + rows * 800;

  /* order[i] gives to order[i + 1]; shown is how many of those are already on screen. */
  let state = { people: [], notes: [], fileName: '', order: null, shown: 0, size: 1, sound: true };
  let view = '', busy = false, auto = false, timer = 0, run = 0, page = 0, pages = 1;

  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const total = () => state.people.length;
  const giver = (i) => state.people[state.order[i]];
  const receiver = (i) => state.people[state.order[(i + 1) % total()]];
  const finished = () => !!state.order && state.shown === total();
  const say = (t) => { $('live').textContent = t; };

  let noticeTimer = 0;
  function notice(text) {
    clearTimeout(noticeTimer);
    $('notice').textContent = text;
    $('notice').hidden = !text;
    if (text) noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 9000);
  }

  /* ---- saved in this browser only ---- */
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { notice('This browser is not saving the draw. Keep this tab open, and save the results as Excel when you finish.'); }
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!s || !Array.isArray(s.people) || (s.people.length && !s.people.every((p) => p && p.label && typeof p.deptKey === 'string'))) return;
      const n = s.people.length;
      const whole = Array.isArray(s.order) && s.order.length === n && new Set(s.order).size === n && s.order.every((i) => Number.isInteger(i) && i >= 0 && i < n);
      state = { ...state, ...s, notes: Array.isArray(s.notes) ? s.notes : [], order: whole ? s.order : null, shown: whole ? Math.min(n, Math.max(0, s.shown | 0)) : 0, size: Math.min(5, Math.max(1, s.size | 0)) };
    } catch (e) { /* nothing usable is saved */ }
  }

  /* ---- confirm ---- */
  function ask({ title, body, yes, no, typed }) {
    const d = $('dialog');
    if (d.open) return Promise.resolve(false);
    $('dTitle').textContent = title; $('dBody').textContent = body;
    $('dYes').textContent = yes; $('dNo').textContent = no || 'Keep it';
    $('dTyped').hidden = !typed; $('dInput').value = ''; $('dYes').disabled = !!typed;
    d.returnValue = '';
    d.showModal();
    (typed ? $('dInput') : $('dNo')).focus();
    return new Promise((done) => d.addEventListener('close', () => done(d.returnValue === 'yes'), { once: true }));
  }
  $('dYes').value = 'yes';
  $('dNo').onclick = () => $('dialog').close('');
  $('dInput').oninput = () => { $('dYes').disabled = $('dInput').value.trim().toUpperCase() !== 'RESET'; };

  function askToErase(title, yes) {
    const n = state.shown;
    return ask({ title, yes, typed: n > 0, no: n ? 'Keep this draw' : 'Go back',
      body: n ? `This erases ${n === total() ? 'all ' + plural(n, 'result', 'results') : `${n} of ${total()} results already drawn`}. You cannot undo it.` : 'No names have been drawn yet, so nothing is lost.' });
  }

  /* ---- load a list ---- */
  async function useRows(rows, fileName) {
    const { people, notes } = D.readPeople(rows);
    if (people.length < 3) throw new Error(people.length ? `Only ${plural(people.length, 'person was', 'people were')} found. The draw needs at least 3, with full names in column B.` : 'No names were found. Put full names in column B of the first sheet.');
    if (state.order && !(await askToErase('Replace the list?', 'Replace the list'))) return;
    stop();
    state = { ...state, people, notes, fileName, order: null, shown: 0, size: D.suggestRound(people.length) };
    save(); show('check');
  }
  async function openFile(file) {
    if (!file) return;
    if (busy) { notice('Wait for this round to finish, then load the file.'); return; }
    notice('');
    try {
      if (file.size > 20e6) throw new Error('This file is over 20 MB. Copy the three columns into a new workbook and try again.');
      await useRows(await Xlsx.read(await file.arrayBuffer()), file.name);
    } catch (e) {
      notice(e instanceof RangeError || e instanceof TypeError ? 'This file could not be read. Save it again in Excel as .xlsx and try once more.' : e.message);
    }
  }
  function sampleRows() {
    const first = 'Anan Boon Chai Dao Ek Fah Gop Hansa Ice Jom Kanya Lek Mali Nok Oat Pim Rin Som Ton Wan'.split(' ');
    const last = 'Arun Bunma Chaiyo Dechar Inta Kaewta Lertsri Manee Nakorn Phasuk'.split(' ');
    const depts = ['Sales', 'Sales', 'Sales', 'Marketing', 'Finance', 'IT', 'Operations', 'Operations', 'Human Resources', 'Legal'];
    return Array.from({ length: 100 }, (_, i) => ({ row: i + 1, cells: [String(i + 1), 'Mx. ' + first[i % 20] + ' ' + last[(i * 3 + Math.floor(i / 20)) % 10], depts[(i * 7 + Math.floor(i / 10)) % 10]] }));
  }

  /* ---- check the list ---- */
  function estimate(n, size) {
    let ms = 0;
    for (let left = n; left > 0; left -= size) { const k = Math.min(size, left); ms += (k === 1 && size === 1 ? SOLO_SPIN : FIRST_SPIN + (k - 1) * NEXT_SPIN) + k * AFTER_ROW + dwell(k); }
    return Math.max(1, Math.round(ms / 60000));
  }
  function renderCheck() {
    const depts = D.departments(state.people), same = D.fewestSame(state.people), n = total();
    $('headcount').textContent = n + ' people';
    $('same').textContent = same === 0 ? 'Nobody will draw someone from their own department.'
      : `At least ${plural(same, 'gift has', 'gifts have')} to stay inside ${depts[0].name}, because ${depts[0].count} of ${n} people work there. The draw keeps it at ${same}.`;
    $('depts').replaceChildren(...depts.map((d) => { const li = el('li', d.name); li.append(el('b', d.count)); return li; }));
    $('sizes').replaceChildren(...[1, 2, 3, 4, 5].map((k) => {
      const l = el('label'), r = el('input');
      r.type = 'radio'; r.name = 'size'; r.value = k; r.checked = k === state.size;
      r.onchange = () => { state.size = k; save(); tell(); };
      l.append(r, el('span', k));
      return l;
    }));
    const tell = () => { $('estimate').textContent = `${plural(Math.ceil(n / state.size), 'round', 'rounds')}, about ${plural(estimate(n, state.size), 'minute', 'minutes')} on auto-play.${S.calm.matches ? ' This computer has reduced motion on, so names appear without spinning.' : ''}`; };
    tell();
    $('notes').hidden = !state.notes.length;
    $('notes').firstElementChild.textContent = plural(state.notes.length, 'row to check', 'rows to check');
    $('notes').lastElementChild.replaceChildren(...state.notes.map((t) => el('li', t)));
    $('people').replaceChildren(...state.people.map((p) => { const tr = el('tr'); tr.append(el('td', p.no), el('td', p.name), el('td', p.label), el('td', p.dept)); return tr; }));
    S.setChain(n, n);
  }

  /* ---- the stage ---- */
  const pen = document.createElement('canvas').getContext('2d');
  function fit(text, base, width) {
    pen.font = '600 100px Mitr, "Noto Sans Thai", Tahoma, sans-serif';
    return Math.max(14, Math.min(base, (width / pen.measureText(text).width) * 97));
  }
  function person(node, p, base, width) {
    node.firstChild.textContent = p.label;
    node.lastChild.textContent = p.dept;
    node.style.setProperty('--name', fit(p.label, base, width) + 'px');
  }
  const who = () => { const d = el('div', null, 'who'); d.append(el('b'), el('span')); return d; };

  /* Lay out the rows from..to at the largest size this screen allows. */
  function buildRows(from, to) {
    const box = $('rows'), k = to - from;
    $('stage').dataset.mode = 'rows';
    box.className = k === 1 ? 'one' : '';
    const rows = Array.from({ length: k }, (_, j) => {
      const row = el('div', null, 'row'), left = who(), strip = el('div', null, 'strip');
      strip.append(who(), who());
      strip.style.setProperty('--paper', S.color(from + j));
      row.append(left, el('p', 'gives to', 'gives'), strip);
      return { i: from + j, row, left, strip };
    });
    box.style.setProperty('--name', '1px'); box.style.setProperty('--dept', '1px');
    box.replaceChildren(...rows.map((r) => r.row));
    const narrow = innerWidth <= 900, h = box.clientHeight / k;
    const name = k === 1 && !narrow ? h * 0.3 : h * (narrow ? 0.3 : 0.46), dept = Math.max(k === 1 ? name * 0.36 : name * 0.46, 13);
    box.style.setProperty('--dept', Math.min(dept, h * 0.24) + 'px');
    rows.forEach((r) => {
      r.leftBase = k === 1 && !narrow ? name * 0.62 : name * (narrow ? 0.7 : 0.92);
      r.base = name;
      r.leftWidth = r.left.clientWidth * (narrow ? 0.6 : 1);
      r.width = r.strip.clientWidth - 2 * parseFloat(getComputedStyle(r.strip.firstChild).paddingLeft);
      person(r.left, giver(r.i), r.leftBase, r.leftWidth);
    });
    return rows;
  }
  function settle(r) {
    const [a, b] = r.strip.children;
    b.hidden = true; a.hidden = false; a.style.transform = '';
    person(a, receiver(r.i), r.base, r.width);
    r.row.classList.add('on');
    r.strip.classList.add('landed');
  }

  /* Names roll past, slower and slower, until the drawn one stops. */
  function spin(r, ms, id) {
    const left = []; for (let j = r.i + 1; j <= total(); j++) if (j % total() !== r.i) left.push(state.people[state.order[j % total()]]);
    const others = D.shuffle(left.slice(1), D.randomInt), steps = Math.round(ms / 115), last = receiver(r.i);
    const seq = Array.from({ length: steps }, (_, j) => others[j % others.length]).concat(last);
    const slots = [...r.strip.children], held = [-1, -1];
    let prev = 0;
    return new Promise((done) => {
      const t0 = performance.now();
      const step = (now) => {
        if (id !== run) return done();
        const t = Math.min(Math.max((now - t0) / ms, 0), 1), pos = (1 - (1 - t) ** 3) * steps, at = Math.floor(pos);
        [at, at + 1].forEach((j) => {
          const s = j % 2;
          slots[s].hidden = !seq[j];
          if (!seq[j]) return;
          if (held[s] !== j) { person(slots[s], seq[j], r.base, r.width); held[s] = j; }
          slots[s].style.transform = `translateY(${(j - pos) * 100}%)`;
        });
        const crossed = Math.round(pos);
        if (crossed !== prev) { prev = crossed; snd.tick(t); }
        t < 1 ? requestAnimationFrame(step) : done();
      };
      requestAnimationFrame(step);
    });
  }

  async function countdown(id) {
    for (let n = 3; n > 0; n--) {
      if (id !== run) return;
      $('count').replaceChildren(el('span', n));
      $('count').className = 'on';
      snd.beat(n);
      await wait(900);
    }
    $('count').className = '';
  }

  async function playRound() {
    if (busy || view !== 'stage' || !state.order || finished()) return;
    clearTimeout(timer);
    busy = true;
    const id = ++run, from = state.shown, to = Math.min(from + state.size, total());
    snd.wake();
    progress(); controls();
    S.snowfall(false);
    if (from === 0 && !S.calm.matches) { $('stage').dataset.mode = 'count'; await countdown(id); if (id !== run) return; }
    const rows = buildRows(from, to);
    for (const [j, r] of rows.entries()) {
      r.row.classList.add('on');
      if (!S.calm.matches) {
        document.body.classList.add('rolling');
        if (r.i === total() - 1) { await wait(500); r.row.style.visibility = 'hidden'; await dimmed(rows, () => countdown(id)); r.row.style.visibility = ''; }
        else await spin(r, j ? NEXT_SPIN : rows.length === 1 ? SOLO_SPIN : FIRST_SPIN, id);
      }
      if (id !== run) return;
      document.body.classList.remove('rolling');
      settle(r);
      state.shown = r.i + 1;
      save();
      const b = r.strip.getBoundingClientRect();
      S.addLink(b);
      S.confetti(b.left + b.width / 2, b.top + b.height / 2, 46, 900, Math.PI * 1.7);
      snd.land(r.i);
      say(`${giver(r.i).label}, ${giver(r.i).dept}, gives to ${receiver(r.i).label}, ${receiver(r.i).dept}.`);
      progress();
      await wait(AFTER_ROW);
      if (id !== run) return;
    }
    if (finished()) {
      await wait(S.calm.matches ? 1500 : 3200);
      if (id !== run) return;
      busy = false; auto = false;
      finale(true);
      return;
    }
    busy = false;
    controls();
    if (auto) timer = setTimeout(playRound, dwell(rows.length));
  }
  async function dimmed(rows, work) {
    $('rows').style.opacity = 0.12;
    await work();
    $('rows').style.opacity = '';
  }

  function finale(celebrate) {
    $('stage').dataset.mode = 'finale';
    const same = D.countSame(state.order, state.people);
    $('finaleText').textContent = `${total()} gifts, one circle. ` + (same ? `${plural(same, 'gift stays', 'gifts stay')} in the same department.` : 'Nobody drew their own department.');
    if (celebrate) {
      S.setChain(total(), total()); S.closeRing(); snd.finale();
      [0.1, 0.5, 0.9].forEach((x, i) => setTimeout(() => S.confetti(innerWidth * x, innerHeight, 150, 2100, 0.9), 900 + i * 220));
      say('Everyone has a gift.');
    } else S.setChain(total(), total(), true);
    progress(); controls();
    S.snowfall(true);
  }

  function progress() {
    $('progress').textContent = finished() ? '' : state.shown || busy ? `${state.shown} of ${total()} drawn` : 'Ready';
  }
  function controls() {
    const done = finished();
    $('draw').hidden = $('auto').hidden = $('revealAll').hidden = done;
    $('draw').disabled = $('revealAll').disabled = $('reset').disabled = busy;
    $('toResults').disabled = busy || !state.shown;
    $('toResults').className = done ? 'btn main' : 'btn small';
    $('draw').textContent = state.shown || busy ? 'Draw next' : 'Start the countdown';
    $('auto').setAttribute('aria-pressed', auto);
    $('auto').textContent = auto ? 'Pause auto-play' : 'Auto-play';
    $('sound').setAttribute('aria-pressed', state.sound);
    $('sound').textContent = state.sound ? 'Sound on' : 'Sound off';
    $('full').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  }
  function renderStage() {
    progress(); controls();
    if (finished()) return finale(false);
    S.setChain(total(), state.shown);
    if (state.shown) buildRows(Math.max(0, state.shown - state.size), state.shown).forEach(settle);
    else {
      $('stage').dataset.mode = 'ready';
      S.snowfall(true);
      $('readyCount').textContent = total() + ' gifts';
      $('readyText').textContent = 'Whoever gets a gift gives the next one, until the circle closes.';
    }
  }
  function stop() { run++; busy = false; auto = false; clearTimeout(timer); $('count').className = ''; $('rows').style.opacity = ''; document.body.classList.remove('rolling'); }

  /* ---- results ---- */
  function renderResults() {
    const q = D.clean($('search').value).toLowerCase(), done = finished();
    const list = Array.from({ length: state.shown }, (_, i) => ({ i, a: giver(i), b: receiver(i) }))
      .filter(({ a, b }) => !q || [a.label, a.name, a.dept, b.label, b.name, b.dept].some((t) => t.toLowerCase().includes(q)))
      .sort((x, y) => x.a.label.localeCompare(y.a.label, ['en', 'th']));
    $('resultsText').textContent = `${done ? '' : `${state.shown} of ${total()} drawn so far. `}The person on the left gives to the person on the coloured paper.`;
    const grid = $('grid'), rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const cols = innerWidth <= 900 ? 1 : 3, rows = Math.max(1, Math.floor((grid.clientHeight + 0.7 * rem) / (5.2 * rem)));
    grid.style.setProperty('--cols', cols);
    pages = Math.max(1, Math.ceil(list.length / (cols * rows)));
    page = Math.min(page, pages - 1);
    grid.replaceChildren(...list.slice(page * cols * rows, (page + 1) * cols * rows).map(({ i, a, b }) => {
      const li = el('li'), l = who(), r = who();
      [[l, a], [r, b]].forEach(([n, p]) => { n.firstChild.textContent = p.label; n.lastChild.textContent = p.dept; n.title = p.name; });
      r.classList.add('to'); r.style.setProperty('--paper', S.color(i));
      li.append(l, el('span', ' gives to ', 'visually-hidden'), r);
      return li;
    }));
    if (!list.length) grid.append(el('li', q ? 'No match. Try a first name or a department.' : 'Nothing has been drawn yet.'));
    $('page').textContent = `Page ${page + 1} of ${pages}`;
    $('prev').disabled = page === 0; $('next').disabled = page >= pages - 1;
  }
  function turn(by) { const p = Math.min(pages - 1, Math.max(0, page + by)); if (p !== page) { page = p; renderResults(); } }
  function exportResults() {
    const rows = [['Draw', 'Giver no.', 'Giver', 'Giver department', 'Gives to no.', 'Gives to', 'Gives to department']];
    for (let i = 0; i < state.shown; i++) { const a = giver(i), b = receiver(i); rows.push([i + 1, a.no, a.name, a.dept, b.no, b.name, b.dept]); }
    const link = el('a'), url = URL.createObjectURL(Xlsx.write(rows, [8, 11, 32, 24, 13, 32, 24], 'Gift list'));
    link.href = url; link.download = finished() ? 'gift-list.xlsx' : `gift-list-${state.shown}-of-${total()}.xlsx`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  /* ---- moving between views ---- */
  function show(next) {
    view = next;
    S.sweep();
    document.body.dataset.view = next;
    ['setup', 'check', 'stage', 'results'].forEach((v) => { $(v).hidden = v !== next; });
    scrollTo(0, 0);
    if (next === 'setup') S.setChain(44, 44);
    if (next === 'check') renderCheck();
    if (next === 'stage') renderStage();
    if (next === 'results') { S.setChain(0, 0); $('search').value = ''; page = 0; renderResults(); }
    const focus = { check: 'toStage', stage: finished() ? 'toResults' : 'draw', results: 'search' }[next];
    if (focus) $(focus).focus({ preventScroll: true });
  }
  const home = () => show(!total() ? 'setup' : !state.order ? 'check' : 'stage');

  async function startOver() {
    if (busy) return;
    clearTimeout(timer); auto = false; controls();
    if (!(await askToErase('Start over?', 'Erase and start over'))) return;
    stop();
    state.order = null; state.shown = 0;
    save(); show('check');
  }

  $('pick').onclick = $('other').onclick = () => $('file').click();
  $('file').onchange = () => { const f = $('file').files[0]; $('file').value = ''; openFile(f); };
  $('sample').onclick = () => useRows(sampleRows(), 'Sample names');
  $('toStage').onclick = () => { state.order = D.makeDraw(state.people); state.shown = 0; save(); snd.wake(); show('stage'); };
  $('draw').onclick = playRound;
  $('auto').onclick = () => { auto = !auto; clearTimeout(timer); controls(); if (auto && !busy) playRound(); };
  $('revealAll').onclick = async () => {
    clearTimeout(timer); auto = false; controls();
    const left = total() - state.shown;
    if (!(await ask({ title: 'Reveal all?', body: `The last ${plural(left, 'name appears', 'names appear')} at once, without the draw.`, yes: 'Reveal all', no: 'Keep drawing' }))) return;
    state.shown = total(); save(); finale(true);
  };
  $('reset').onclick = $('reset2').onclick = startOver;
  $('sound').onclick = () => { state.sound = !state.sound; snd.set(state.sound); snd.wake(); save(); controls(); };
  $('full').onclick = () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (p) p.catch(() => notice('This browser did not allow full screen. Try F11.')); };
  document.addEventListener('fullscreenchange', controls);
  $('toResults').onclick = () => { clearTimeout(timer); auto = false; show('results'); };
  $('back').onclick = home;
  $('save').onclick = exportResults;
  $('prev').onclick = () => turn(-1);
  $('next').onclick = () => turn(1);
  $('search').oninput = () => { page = 0; renderResults(); };

  /* Space, Enter and presentation clickers draw the next round. */
  document.addEventListener('keydown', (e) => {
    if ($('dialog').open || e.ctrlKey || e.metaKey || e.altKey) return;
    const onControl = e.target.closest && e.target.closest('button,input,summary');
    if (view === 'results' && !(e.target.matches && e.target.matches('input') && e.key.startsWith('Arrow'))) {
      if (e.key === 'PageDown' || e.key === 'ArrowRight') { e.preventDefault(); turn(1); }
      if (e.key === 'PageUp' || e.key === 'ArrowLeft') { e.preventDefault(); turn(-1); }
    }
    if (view !== 'stage') return;
    if (e.key === 'PageDown' || e.key === 'ArrowRight' || ((e.key === ' ' || e.key === 'Enter') && !onControl)) {
      e.preventDefault();
      if (!e.repeat) playRound();
    } else if (e.repeat && (e.key === ' ' || e.key === 'Enter')) e.preventDefault();
  });

  let drags = 0;
  const hasFile = (e) => e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
  addEventListener('dragenter', (e) => { if (hasFile(e)) { drags++; document.body.classList.add('dropping'); } });
  addEventListener('dragleave', (e) => { if (hasFile(e) && --drags <= 0) { drags = 0; document.body.classList.remove('dropping'); } });
  addEventListener('dragover', (e) => { if (hasFile(e)) e.preventDefault(); });
  addEventListener('drop', (e) => { if (!hasFile(e)) return; e.preventDefault(); drags = 0; document.body.classList.remove('dropping'); if (!$('dialog').open) openFile(e.dataTransfer.files[0]); });

  /* Another tab changed the draw: follow it, so two tabs never disagree. */
  addEventListener('storage', (e) => { if (e.key !== KEY) return; stop(); if ($('dialog').open) $('dialog').close(''); state = { people: [], notes: [], fileName: '', order: null, shown: 0, size: 1, sound: true }; load(); home(); });

  let resizing = 0;
  addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => { if (view === 'results') renderResults(); else if (view === 'stage' && !busy) renderStage(); }, 150); });

  load();
  snd.set(state.sound);
  document.fonts.load('600 20px Mitr', 'Aก').catch(() => {}).then(home);
})();
