/* The trial: one page holds the big screen, one phone and the host. The state lives here; later a server will hold it. */
(function (root) {
  'use strict';
  const { Engine: E, Sample, Screen, Phone, Host, Text: T, Fx } = root, KEY = 'lucky-draw-trial-v1', $ = (i) => document.getElementById(i);
  const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  let s, me = 1, saved = 0, last = performance.now(), sure = 0, loud = false;

  const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.s && d.s.v === 1) { s = d.s; me = d.me || 1; T.lang = d.lang === 'th' ? 'th' : 'en'; } } catch (e) { /* start fresh */ } };
  const save = () => { saved = performance.now(); try { localStorage.setItem(KEY, JSON.stringify({ s, me, lang: T.lang })); } catch (e) { /* a private window still plays */ } };
  const act = (a) => { const ok = E.act(s, a, rng, T.questions.length); if (ok) { save(); draw(); } return ok; };
  const look = (id) => { if (id !== me && s.g && s.g.hold && s.g.hold[me]) E.act(s, { type: 'release', id: me }, rng, T.questions.length); me = id; save(); draw(); };
  function draw() { Screen.render(E.view(s)); Phone.render(s, me); Host.render(s, me); }

  function words() {
    document.documentElement.lang = T.lang; document.title = T.t('title');
    for (const e of document.querySelectorAll('[data-t]')) e.textContent = T.t(e.dataset.t);
    $('lang').textContent = T.lang === 'th' ? 'English' : 'ไทย'; $('over').textContent = T.t('over');
  }
  $('cast').innerHTML = root.Cast.sheet();
  load(); if (!s) s = E.create(Sample.make());
  words(); Screen.attach($('screen')); Phone.attach($('phone'), act); Host.attach($('host'), act, look);

  $('lang').onclick = () => { T.lang = T.lang === 'th' ? 'en' : 'th'; words(); Screen.relang(); Phone.relang(); Host.relang(); save(); draw(); };
  $('sound').onclick = () => { loud = !loud; $('sound').setAttribute('aria-pressed', loud); Fx.sound.set(loud); };
  $('full').onclick = () => { const f = $('screen'); if (document.fullscreenElement) document.exitFullscreen(); else if (f.requestFullscreen) f.requestFullscreen().catch(() => {}); };
  $('over').onclick = () => {
    if (!sure) { $('over').textContent = T.t('sure'); sure = setTimeout(() => { sure = 0; $('over').textContent = T.t('over'); }, 4000); return; }
    clearTimeout(sure); sure = 0; $('over').textContent = T.t('over'); s = E.create(Sample.make()); me = 1; Screen.reset(); save(); draw();
  };
  for (const b of document.querySelectorAll('[data-show]')) b.onclick = () => { document.body.dataset.tab = b.dataset.show; document.querySelectorAll('[data-show]').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,button,[role=tab]')) return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); act({ type: 'next' }); }
  });
  setInterval(() => {
    const now = performance.now(), ms = Math.min(1000, now - last), before = s.phase; last = now;
    E.tick(s, ms, rng);
    if (!s.paused) Sample.play(s, (a) => E.act(s, a, rng, T.questions.length), me);
    if (s.phase !== before || now - saved > 1500) save();
    draw();
  }, 100);
  draw(); if (document.fonts) document.fonts.ready.then(() => { Screen.relang(); draw(); });
  root.Trial = { get state() { return s; }, set state(x) { s = x; Screen.reset(); draw(); }, act, look };
})(globalThis);
