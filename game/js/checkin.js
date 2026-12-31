/* The check-in page: find a guest, tap the name, and the QR is there. It knows nothing about the draw and cannot touch it. */
(function (root) {
  'use strict';
  const T = root.Text,
    t = (...a) => T.t(...a),
    { esc } = root.Screen;
  let el,
    send,
    square,
    s = null, // { c: the guests, codes }
    find = '',
    only = 'absent',
    said = '',
    open = 0, // the guest whose QR is showing
    waited = false, // that guest had no phone connected when it opened
    added = null, // { name, after } of a guest who was just added, until the server says the number
    sig = {};
  const $ = (q) => el.querySelector(q),
    guest = (id) => s.c.find((p) => p.id === id),
    about = (p) => [p.staff, p.dept].filter(Boolean).join(' · ');
  const once = (k, v, f) => {
    const j = JSON.stringify([T.lang, v]);
    if (sig[k] === j) return;
    sig[k] = j;
    f();
  };

  function shell() {
    sig = {};
    el.innerHTML = `<div class="seek"><p class="arrivals"></p><input id="find" type="search" autocomplete="off" spellcheck="false" placeholder="${t('findAny')}" aria-label="${t('findAny')}" value="${esc(find)}"><div class="filter" role="group"></div><p class="news" role="status"></p></div>
      <ul class="folks"></ul><button type="button" class="btn" id="new">${t('newGuest')}</button>
      <dialog id="qr" aria-labelledby="qrName"></dialog>
      <dialog id="add" aria-labelledby="addH"><form method="dialog"><h2 id="addH">${t('newGuest')}</h2>
        <label>${t('fileName')}<input name="who" required maxlength="40" autocomplete="off"></label>
        <label>${t('staffH')} (${t('optional')})<input name="staff" maxlength="20" autocomplete="off"></label>
        <label>${t('deptH')} (${t('optional')})<input name="dept" maxlength="40" autocomplete="off"></label>
        <p class="bad" role="alert"></p><button class="btn main">${t('addAndShow')}</button><button type="button" class="btn" data-no>${t('close')}</button></form></dialog>`;
    $('#qr').addEventListener('close', closed);
  }

  /* who is on the list now. Words in the box look through everyone, whatever the filter says */
  const SORT = {
    absent: (p) => !p.here,
    here: (p) => p.here,
    wait: (p) => p.here && p.phone !== 'on' && !p.noPhone,
  };
  function rows() {
    const words = find.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return s.c.filter(SORT[only]);
    const exact = s.c.filter((p) => p.staff && p.staff.toLowerCase() === find.trim().toLowerCase());
    return exact.length
      ? exact
      : s.c.filter((p) => words.every((w) => `${p.name} ${p.staff} ${p.dept}`.toLowerCase().includes(w)));
  }

  function render(state) {
    s = state;
    const list = rows(),
      asked = !!find.trim(),
      count = Object.fromEntries(Object.keys(SORT).map((k) => [k, s.c.filter(SORT[k]).length]));
    once('arrivals', [count.here, s.c.length], () => {
      $('.arrivals').innerHTML = `<b>${count.here}<small>/${s.c.length}</small></b> ${t('arrived')}`;
    });
    once('filter', [count, only, asked], () => {
      $('.filter').innerHTML = Object.keys(SORT)
        .map(
          (k) =>
            `<button type="button" data-f="${k}" aria-pressed="${k === only && !asked}">${t('filter_' + k)} <b>${count[k]}</b></button>`,
        )
        .join('');
    });
    once('said', said, () => {
      $('.news').textContent = said;
    });
    once('folks', [list, asked && find], () => {
      const ul = $('.folks'),
        at = ul.scrollTop,
        had = ul.contains(document.activeElement) && document.activeElement.dataset.id;
      ul.innerHTML =
        list
          .map((p) => {
            const [k, word] = !p.here
              ? ['absent', '']
              : p.phone === 'on'
                ? ['on', t('filter_here')]
                : p.noPhone
                  ? ['on', t('guestNoPhone')]
                  : ['wait', t('filter_wait')];
            return `<li><button type="button" data-id="${p.id}" class="${k}"><b>${esc(p.name)}</b><span>${esc(about(p))}</span><i>${esc(word)}</i></button></li>`;
          })
          .join('') ||
        `<li class="none">${esc(asked ? t('noMatch', find.trim()) : t(only === 'absent' ? 'allHere' : 'nobody'))}</li>`;
      ul.scrollTop = at;
      const b = had && ul.querySelector(`[data-id="${had}"]`);
      if (b) b.focus({ preventScroll: true });
    });
    if (added) {
      const p = s.c.find((x) => x.id > added.after && x.name === added.name);
      if (p) {
        added = null;
        show(p.id);
      }
    }
    if (!open) return;
    const p = guest(open);
    if (!p) return shut('');
    if (p.phone === 'on' && waited) return shut(t('saidReady', p.name));
    if (p.phone !== 'on') waited = true; // it dropped while the QR was open: the next one counts
    draw(p);
  }

  /* ---- the QR ---- */
  function choose(id) {
    const p = guest(id);
    if (!p.here && !send({ type: 'here', id, on: true })) return; // no line: the page says so at the top
    show(id);
  }
  function show(id) {
    const p = guest(id);
    open = id;
    waited = p.phone !== 'on';
    said = '';
    sig.qr = '';
    draw(p);
    if (!$('#qr').open) $('#qr').showModal();
  }
  function draw(p) {
    const code = s.codes[p.id] || '';
    once('qr', [p.name, about(p), code, p.phone === 'on', p.won], () => {
      $('#qr').innerHTML =
        `<h2 id="qrName">${esc(p.name)}</h2><p class="about">${esc(about(p))}</p><p>${t(p.phone === 'on' ? 'phoneIsIn' : 'scanMe')}</p>${square(code, s.c, p)}<div class="pair">${p.phone === 'on' ? '' : `<button type="button" class="btn" data-no-phone>${t('guestNoPhone')}</button>`}${p.won ? '' : `<button type="button" class="btn" data-undo>${t('wrongPerson')}</button>`}</div><button type="button" class="btn main" data-close>${t('close')}</button>`;
    });
  }
  /* closes the QR, says what happened, and is ready for the next person in the line */
  function shut(word, keep) {
    said = word;
    open = 0;
    if (!keep) find = $('#find').value = '';
    if ($('#qr').open) $('#qr').close();
    render(s);
    if (matchMedia('(pointer:fine)').matches) $('#find').focus(); // on a phone this would only open the keyboard
  }
  /* closed with Escape or the button: the guest is here, but the phone is still to come */
  function closed() {
    if (!open) return;
    const p = guest(open);
    shut(!p || p.phone === 'on' ? '' : t(p.noPhone ? 'saidNoPhone' : 'saidWaiting', p.name));
  }

  function attach(node, act, qr) {
    el = node;
    send = act;
    square = qr;
    shell();
    el.addEventListener('input', (e) => {
      if (e.target.id !== 'find') return;
      find = e.target.value;
      said = '';
      render(s);
    });
    el.addEventListener('keydown', (e) => {
      if (e.target.id !== 'find' || e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      const list = rows();
      if (find.trim() && list.length === 1) choose(list[0].id);
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.f) {
        only = d.f;
        find = $('#find').value = '';
        render(s);
      } else if (d.id) choose(+d.id);
      else if ('close' in d) closed();
      else if ('noPhone' in d) {
        const p = guest(open);
        if (send({ type: 'here', id: p.id, on: true, noPhone: true })) shut(t('saidNoPhone', p.name));
      } else if ('undo' in d) {
        const p = guest(open);
        if (send({ type: 'here', id: p.id, on: false })) shut(t('saidUndone', p.name), true);
      } else if ('no' in d) $('#add').close();
      else if (b.id === 'new') {
        const f = $('#add form'),
          x = rows().length ? '' : find.trim(); // what was typed and not found
        f.reset();
        f[/^[\w./-]*\d[\w./-]*$/.test(x) ? 'staff' : 'who'].value = x;
        $('#add .bad').textContent = '';
        $('#add').showModal();
      }
    });
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target,
        [name, staff, dept] = [f.who, f.staff, f.dept].map((x) => x.value.replace(/\s+/g, ' ').trim()),
        same = staff && s.c.find((p) => p.staff.toLowerCase() === staff.toLowerCase());
      if (!name) return f.who.focus();
      if (same) {
        $('#add .bad').textContent = t('staffTaken', same.name);
        return;
      }
      added = { name, after: Math.max(0, ...s.c.map((p) => p.id)) };
      if (send({ type: 'add', name, staff, dept })) $('#add').close();
      else added = null;
    });
  }
  root.Checkin = {
    attach,
    render,
    relang() {
      open = 0;
      shell();
    },
  };
})(globalThis);
