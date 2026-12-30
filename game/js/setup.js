/* The host's preparation: who is invited, what is given away, and starting over. */
(function (root) {
  'use strict';
  const T = root.Text,
    E = root.Engine,
    t = (...a) => T.t(...a),
    { esc } = root.Screen;
  const lines = (x) =>
    x
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  const blank = () =>
    ['minority', 'sell', 'minority', 'sell', 'guess'].map((game, i) => ({ game, slow: i > 2, prizes: [] }));
  let el,
    send,
    done,
    key = '',
    form = null,
    waiting = false;
  const $ = (q) => el.querySelector(q);

  function read() {
    if (!$('#names')) return;
    form.names = $('#names').value;
    form.phones = !!$('[name=mode][value=phones]:checked');
    form.rounds = [...el.querySelectorAll('.round')].map((r) => ({
      game: r.querySelector('select').value,
      slow: r.querySelector('input').checked,
      text: r.querySelector('textarea').value,
    }));
    if ($('#ask'))
      form.quiz = {
        ask: $('#ask').value.trim(),
        unit: $('#unit').value.trim(),
        answer: $('#answer').value.replace(/[,\s]/g, ''),
      };
  }
  function counts() {
    $('.many').textContent = t('setGuestsHow', lines(form.names).length);
    el.querySelectorAll('.round').forEach((r, i) => {
      r.querySelector('.n').textContent = t('setPrizes', lines(form.rounds[i].text).length);
    });
  }
  function draw(open, none) {
    const off = open ? '' : 'disabled',
      quiz = form.rounds.some((r) => r.game === 'guess');
    el.innerHTML = `${open ? '' : `<p class="locked">${t('setLocked')}</p>`}<form><fieldset ${off}>
      <section><h2>${t('setGuests')}</h2><p class="many"></p><textarea id="names" rows="16" aria-label="${t('setGuests')}" spellcheck="false">${esc(form.names)}</textarea></section>
      <section><div class="modes" role="radiogroup" aria-label="${t('modeH')}"><h2>${t('modeH')}</h2>${['screen', 'phones'].map((k) => `<label><input type="radio" name="mode" value="${k}" ${(k === 'phones') === form.phones ? 'checked' : ''}><b>${t('mode_' + k)}</b><span>${t('mode_' + k + 'How')}</span></label>`).join('')}</div><h2>${t('setRounds')}</h2>${form.rounds.map((r, i) => `<div class="round"><div><b>${i + 1}</b><select aria-label="${t('round', i + 1, form.rounds.length)}">${E.GAMES.map((g) => `<option value="${g}" ${g === r.game ? 'selected' : ''}>${t(g)}</option>`).join('')}</select><label><input type="checkbox" ${r.slow ? 'checked' : ''}> ${t('setSlow')}</label><button type="button" class="btn" data-drop="${i}">${t('setDrop')}</button></div><p class="n"></p><textarea rows="5" aria-label="${t('prizes')} ${i + 1}" spellcheck="false">${esc(r.text)}</textarea></div>`).join('')}<button type="button" class="btn" data-more>${t('setAdd')}</button>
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
  function render(m) {
    const none = !!m.empty,
      open = none || m.d.phase === 'lobby',
      now = JSON.stringify([
        T.lang,
        none,
        open,
        none ? 0 : [m.d.phones, m.d.rounds, m.d.quiz, m.d.guests.map((p) => p.name)],
      ]);
    if (now === key) return;
    if (waiting) {
      waiting = false;
      key = now;
      done();
      return;
    } // saved: back to the desk
    key = now;
    form = none
      ? {
          phones: false,
          names: '',
          rounds: blank().map((r) => ({ ...r, text: '' })),
          quiz: { ask: '', unit: '', answer: '' },
        }
      : {
          phones: m.d.phones,
          names: m.d.guests.map((p) => p.name).join('\n'),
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
        draw(true, !document.querySelector('.danger-zone'));
      }
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !('drop' in b.dataset || 'more' in b.dataset)) return;
      read();
      if ('drop' in b.dataset) form.rounds.splice(+b.dataset.drop, 1);
      else form.rounds.push({ game: 'minority', slow: false, text: '' });
      draw(true, !document.querySelector('.danger-zone'));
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
      const guests = lines(form.names),
        rounds = form.rounds.map((r) => ({ game: r.game, slow: r.slow, prizes: lines(r.text) })),
        asks = rounds.some((r) => r.game === 'guess');
      if (
        !guests.length ||
        !rounds.length ||
        rounds.some((r) => !r.prizes.length) ||
        (asks && (!form.quiz.ask || !/^\d{1,9}$/.test(form.quiz.answer)))
      ) {
        $('.said').textContent = t('setNeed') + (asks ? '. ' + t('setNeedQuiz') : '');
        return;
      }
      if (rounds.some((r) => r.prizes.length > 10) || guests.length > 150) {
        $('.said').textContent = t('setTooMany');
        return;
      }
      if (
        send({
          type: 'setup',
          guests,
          rounds,
          phones: form.phones,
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
