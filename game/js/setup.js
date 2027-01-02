/* The host's preparation: who is invited, what is given away, and starting over. */
(function (root) {
  'use strict';
  const T = root.Text,
    E = root.Engine,
    { Lists: L, Xlsx } = root,
    t = (...a) => T.t(...a),
    { esc } = root.Screen;
  const blank = () =>
    ['minority', 'sell', 'minority', 'stop', 'guess'].map((game, i, all) => ({
      game,
      slow: i > 2,
      demo: all.indexOf(game) === i, // the first time a game is played
      prizes: [],
    }));
  let el,
    send,
    done,
    key = '',
    form = null,
    report = null,
    waiting = false;
  const $ = (q) => el.querySelector(q);

  function read() {
    if (!$('#names')) return;
    form.names = $('#names').value;
    form.phones = !!$('[name=mode][value=phones]:checked');
    form.rounds = [...el.querySelectorAll('.round')].map((r) => ({
      game: r.querySelector('select').value,
      slow: r.querySelector('[name=slow]').checked,
      demo: r.querySelector('[name=demo]').checked,
      text: r.querySelector('textarea').value,
    }));
    form.dummy = $('#dummy').value;
    if ($('#ask'))
      form.quiz = {
        ask: $('#ask').value.trim(),
        unit: $('#unit').value.trim(),
        answer: $('#answer').value.replace(/[,\s]/g, ''),
      };
  }
  function counts() {
    const guests = L.guests(form.names),
      twice = L.repeats(guests);
    $('.many').textContent = t('setGuestsHow', guests.length);
    $('.twice').textContent = twice.length
      ? t('setTwice', twice.slice(0, 6).join(', ') + (twice.length > 6 ? ` +${twice.length - 6}` : ''))
      : '';
    el.querySelectorAll('.round').forEach((r, i) => {
      r.querySelector('.n').textContent = t('setPrizes', L.prizes(form.rounds[i].text).length);
    });
  }
  function draw(open, none) {
    const off = open ? '' : 'disabled',
      quiz = E.asks(form.rounds);
    el.innerHTML = `${open ? '' : `<p class="locked">${t('setLocked')}</p>`}<div class="excel"><div><h2>${t('fileTitle')}</h2><p>${t('fileHow')}</p></div><button type="button" class="btn" data-get>${t(none && !form.names.trim() ? 'fileGet' : 'fileGetNow')}</button>${open ? `<button type="button" class="btn main" data-put>${t('filePut')}</button><input type="file" accept=".xlsx" hidden>` : ''}<div class="read" role="status">${told()}</div></div><form><fieldset ${off}>
      <section><h2>${t('setGuests')}</h2><p class="many"></p><p class="twice" role="status"></p><textarea id="names" wrap="off" rows="16" aria-label="${t('setGuests')}" spellcheck="false">${esc(form.names)}</textarea></section>
      <section><div class="modes" role="radiogroup" aria-label="${t('modeH')}"><h2>${t('modeH')}</h2>${['screen', 'phones'].map((k) => `<label><input type="radio" name="mode" value="${k}" ${(k === 'phones') === form.phones ? 'checked' : ''}><b>${t('mode_' + k)}</b><span>${t('mode_' + k + 'How')}</span></label>`).join('')}</div><h2>${t('setRounds')}</h2>${form.rounds.map((r, i) => `<div class="round"><div><b>${i + 1}</b><select aria-label="${t('round', i + 1, form.rounds.length)}">${E.GAMES.map((g) => `<option value="${g}" ${g === r.game ? 'selected' : ''}>${t(g + '_name')}</option>`).join('')}</select><label><input type="checkbox" name="demo" ${r.demo ? 'checked' : ''}> ${t('demoFirst')}</label><label><input type="checkbox" name="slow" ${r.slow ? 'checked' : ''}> ${t('setSlow')}</label><button type="button" class="btn" data-drop="${i}">${t('setDrop')}</button></div><p class="n"></p><textarea rows="5" aria-label="${t('prizes')} ${i + 1}" spellcheck="false">${esc(r.text)}</textarea></div>`).join('')}<button type="button" class="btn" data-more>${t('setAdd')}</button>
      <div class="ask"><h2>${t('dummyTitle')}</h2><p>${t('dummyHow')}</p><textarea id="dummy" rows="4" aria-label="${t('dummyTitle')}" spellcheck="false">${esc(form.dummy)}</textarea></div>
      ${quiz ? `<div class="ask"><h2>${t('quizTitle')}</h2><label>${t('quizAsk')}<input id="ask" maxlength="120" value="${esc(form.quiz.ask)}"></label><label>${t('quizAnswer')}<input id="answer" inputmode="numeric" maxlength="11" value="${esc(form.quiz.answer)}"></label><label>${t('quizUnit')}<input id="unit" maxlength="24" value="${esc(form.quiz.unit)}"></label></div>` : ''}</section></fieldset>
      ${open ? `<div class="save"><button class="btn main">${t('setSave')}</button><p class="said" role="status"></p></div>` : ''}</form>
      ${
        none
          ? ''
          : `<section class="danger-zone">${[
              ['again', 'againAll', 'againHow'],
              ['erase', 'eraseAll', 'eraseHow'],
            ]
              .map(
                ([k, a, b]) =>
                  `<form data-wipe="${k}"><h2>${t(a)}</h2><p>${t(b)}</p><label>${t('typeReset')}<input name="word" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button class="btn">${t(a)}</button></form>`,
              )
              .join('')}</section>`
      }`;
    counts();
  }
  /* what the last file held, and what to look at in it */
  function told() {
    if (!report) return '';
    const say = ([k, ...a]) => esc(t(k, ...a)),
      { bad, good, notes } = report;
    return `<b class="${bad ? 'bad' : ''}">${say(bad || good)}</b>${notes.length ? `<ul>${notes.map((n) => `<li>${say(n)}</li>`).join('')}</ul>` : ''}`;
  }
  /* The file only fills the form. Nothing leaves this computer before Save. */
  async function put(file, again) {
    let notes = [];
    try {
      const got = L.fromSheets(await Xlsx.read(await file.arrayBuffer())),
        { guests, prizes } = got;
      notes = got.notes;
      read();
      if (!guests && !prizes) throw new Error(notes.length ? 'fileEmpty' : 'fileNoHead');
      if (guests) form.names = guests.map(L.line).join('\n');
      if (prizes)
        form.rounds = prizes.map((list, i) => ({
          ...(form.rounds[i] || { game: E.GAMES[0], slow: false, demo: false }),
          text: list.join('\n'),
        }));
      const n = [guests ? guests.length : 0, prizes ? prizes.flat().length : 0, prizes ? prizes.length : 0];
      report = { good: [guests && prizes ? 'fileBoth' : guests ? 'fileOnlyGuests' : 'fileOnlyPrizes', ...n], notes };
    } catch (e) {
      report = { bad: [/^file[A-Z]/.test(e.message) ? e.message : 'fileBroken'], notes };
    }
    again();
  }
  const redraw = () => draw(true, !el.querySelector('.danger-zone'));
  function render(m) {
    const none = !!m.empty,
      open = none || m.d.phase === 'lobby',
      now = JSON.stringify([
        T.lang,
        none,
        open,
        none ? 0 : [m.d.phones, m.d.rounds, m.d.dummy, m.d.quiz, m.d.guests.map(L.line)],
      ]);
    if (now === key) return;
    if (waiting) {
      waiting = false;
      report = null;
      key = now;
      done();
      return;
    } // saved: back to the desk
    key = now;
    form = none
      ? {
          phones: false,
          dummy: E.dummies().map(T.two).join('\n'),
          names: '',
          rounds: blank().map((r) => ({ ...r, text: '' })),
          quiz: { ask: '', unit: '', answer: '' },
        }
      : {
          phones: m.d.phones,
          dummy: m.d.dummy.map(T.two).join('\n'),
          names: m.d.guests.map(L.line).join('\n'),
          rounds: m.d.rounds.map((r) => ({ ...r, text: r.prizes.join('\n') })),
          quiz: { ...m.d.quiz, answer: m.d.quiz.ask ? m.d.quiz.answer : '' },
        };
    draw(open, none);
  }
  function attach(node, act, over) {
    el = node;
    send = act;
    done = over;
    el.addEventListener('input', (e) => {
      if (e.target.closest('[data-wipe]')) return;
      read();
      counts();
    });
    el.addEventListener('change', (e) => {
      if (e.target.matches('select')) {
        read();
        redraw();
      }
      if (e.target.type === 'file' && e.target.files[0]) put(e.target.files[0], redraw);
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b && 'put' in b.dataset) return $('[type=file]').click();
      if (b && 'get' in b.dataset) {
        read();
        return Xlsx.save(
          L.toSheets(
            L.guests(form.names),
            form.rounds.map((r) => L.prizes(r.text)),
          ),
          'lucky-draw.xlsx',
        );
      }
      if (!b || !('drop' in b.dataset || 'more' in b.dataset)) return;
      read();
      if ('drop' in b.dataset) form.rounds.splice(+b.dataset.drop, 1);
      else form.rounds.push({ game: E.GAMES[0], slow: false, demo: false, text: '' });
      redraw();
    });
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      const wipe = e.target.dataset.wipe;
      if (wipe) {
        if (e.target.word.value.trim() === 'RESET' && send({ type: wipe, word: 'RESET' })) {
          e.target.word.value = '';
          key = '';
        } else e.target.word.focus();
        return;
      }
      read();
      const guests = L.guests(form.names),
        rounds = form.rounds.map((r) => ({ game: r.game, slow: r.slow, demo: r.demo, prizes: L.prizes(r.text) })),
        asks = E.asks(rounds);
      if (
        !guests.length ||
        !rounds.length ||
        rounds.some((r) => !r.prizes.length) ||
        (asks && (!form.quiz.ask || !/^\d{1,9}$/.test(form.quiz.answer)))
      ) {
        $('.said').textContent = t('setNeed') + (asks ? '. ' + t('setNeedQuiz') : '');
        return;
      }
      const { MAX } = L;
      if (
        rounds.some((r) => r.prizes.length > MAX.prizes) ||
        guests.length > MAX.guests ||
        rounds.length > MAX.rounds
      ) {
        $('.said').textContent = t('setTooMany');
        return;
      }
      if (
        send({
          type: 'setup',
          guests,
          rounds,
          phones: form.phones,
          dummy: L.prizes(form.dummy),
          quiz: { ...form.quiz, answer: +form.quiz.answer || 0 },
        })
      ) {
        $('.said').textContent = t('setSaved');
        waiting = true;
        key = '';
      }
    });
  }
  root.Setup = {
    attach,
    render,
    relang() {
      if (form && el.firstChild) read();
      key = '';
    },
  };
})(globalThis);
