/* Plays the trial in a real browser: phone, host, reload, and layout at four sizes. node game/tests/browser.js [folder for pictures, or -] [1, 2, 3 or 4 for one part] */
const { chromium } = require('playwright'), assert = require('node:assert'), path = require('node:path');
const shots = process.argv[2] === '-' ? '' : process.argv[2], part = process.argv[3], url = 'file://' + path.join(__dirname, '..', 'index.html') + '#drafts';
(async () => {
  const browser = await chromium.launch(), errors = [], asked = [];
  const open = async (width, height, more) => {
    const p = await (await browser.newContext({ viewport: { width, height }, ...more })).newPage();
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) asked.push(r.url()); });
    await p.goto(url); return p;
  };
  const skip = (p, ms) => p.evaluate((n) => { for (let t = 0; t < n; t += 100) { Engine.tick(Trial.state, 100, Math.random); Sample.play(Trial.state, (a) => Engine.act(Trial.state, a, Math.random, 10), 1); } }, ms);
  const phase = (p) => p.evaluate(() => Trial.state.phase), go = (p) => p.click('#go');

  /* on a phone these sit in the menu sheet, so press them where they are */
  const press = (p, sel) => p.locator(sel).first().dispatchEvent('click'), choose = (p, g) => p.locator('#try').selectOption(g, { force: true });
  const playing = async () => {
    const p = await open(1440, 900);
    await go(p); await go(p);
    await p.click('#pad .half.s1'); assert.equal(await p.evaluate(() => Trial.state.g.picks[1]), 1);
    await p.click('#pad .half.s0'); assert.equal(await p.evaluate(() => Trial.state.g.picks[1]), 0);
    assert.equal(await p.locator('#pad .half.s0').getAttribute('aria-pressed'), 'true');
    await p.click('#pause'); assert.ok(await p.evaluate(() => Trial.state.paused)); assert.ok(await p.locator('#go').isDisabled()); await p.click('#pause');
    const before = await p.evaluate(() => JSON.stringify([Trial.state.phase, Trial.state.g.q, Trial.state.g.picks[1]]));
    await p.reload(); assert.equal(await p.evaluate(() => JSON.stringify([Trial.state.phase, Trial.state.g.q, Trial.state.g.picks[1]])), before, 'a reload keeps the round');
    await p.click('#over'); assert.equal(await phase(p), 'pick', 'one press erases nothing'); await p.click('#over'); assert.equal(await phase(p), 'lobby');
    // the balloon, by finger and by key
    await p.selectOption('[data-round="1"]', 'balloon'); await p.evaluate(() => { Trial.state.rounds[0].game = 'balloon'; });
    await go(p); await go(p); assert.equal(await phase(p), 'ready');
    const b = await p.locator('#phone .hold').boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down();
    await p.waitForTimeout(400); assert.ok(await p.evaluate(() => Trial.state.g.hold[1]), 'still held after a redraw');
    await skip(p, 10000); assert.equal(await phase(p), 'blow');
    await p.waitForTimeout(300); await p.mouse.up(); await p.waitForTimeout(150);
    assert.ok(await p.evaluate(() => Trial.state.g.rel.some((x) => x.id === 1)), 'letting go counts');
    // check in a guest who was late
    await p.click('.people .absent'); await p.click('[data-do=here]'); assert.equal(await p.evaluate(() => Trial.state.guests.filter((x) => x.here).length), 71);
    await p.fill('#newname', '<b>Zed</b>'); await p.press('#newname', 'Enter'); assert.equal(await p.locator('.people b b').count(), 0, 'names are text');
  };

  const OLD = ['minority', 'doors', 'balloon'], NEW = ['bulls', 'sell', 'lift', 'guess'], RUSH = ['rush'];
  const layout = async (width, height, name, lang, games) => {
    const p = await open(width, height);
    if (lang) await press(p, '#lang');
    const bad = [];
    for (const game of games) {
      await p.evaluate((g) => { const s = Engine.create(Sample.make()); s.rounds[0].game = g; Trial.state = s; }, game);
      for (let i = 0; i < 24 && (await p.evaluate(() => Trial.state.r)) < 1; i++) {
        const ph = await phase(p);
        if (ph === 'pick') await skip(p, 12000); if (ph === 'ready') await skip(p, 3000); if (ph === 'run') await skip(p, 5000); if (ph === 'trade') await skip(p, 16000); if (ph === 'guess') await skip(p, 14000); if (ph === 'roll') await skip(p, 2500); if (ph === 'rush') await skip(p, 20000); if (ph === 'offer') await skip(p, 4000);
        if (ph === 'offer') await p.evaluate(() => { const w = Engine.view(Trial.state).winners.find((x) => x.risk == null); if (w) Trial.look(w.id); });
        await p.waitForTimeout(130);
        const found = await p.evaluate(() => {
          const out = [], ph = document.getElementById('phone');
          if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page is wider than the window');
          if (ph.offsetParent) { const r = ph.getBoundingClientRect(); for (const b of ph.querySelectorAll('button,h2,p')) { const q = b.getBoundingClientRect(); if (q.left < r.left || q.right > r.right || q.bottom > r.bottom + 1) out.push('off the phone: ' + b.textContent); } if (ph.scrollHeight > ph.clientHeight + 1) out.push('phone scrolls');
            const box = [...ph.querySelectorAll('.me svg,.talk button,.talk h2,.talk p')].filter((e) => e.matches('svg') || e.textContent).map((e) => [e, e.getBoundingClientRect()]);
            box.forEach(([a, q], i) => box.slice(i + 1).forEach(([c, w]) => { if (Math.min(q.right, w.right) - Math.max(q.left, w.left) > 14 && Math.min(q.bottom, w.bottom) - Math.max(q.top, w.top) > 14) out.push(`overlap on the phone: ${a.textContent || 'character'} / ${c.textContent}`); })); }
          const k = document.querySelector('.screen').getBoundingClientRect(), s = k.width / 1920;
          for (const e of document.querySelectorAll('.scene h1,.scene h2,.scene b,.scene p,.scene span,.scene small,.scene strong,.scene h3')) { if (!e.textContent.trim() || !e.getClientRects().length) continue; const g = document.createRange(); g.selectNodeContents(e); const q = g.getBoundingClientRect(); if (q.left < k.left - 2 || q.right > k.left + 1920 * s + 2 || q.bottom > k.top + 1080 * s + 2) out.push('off the screen: ' + e.textContent); }
          return out;
        });
        found.forEach((f) => bad.push(`${name} ${game} ${ph}: ${f}`));
        if (shots && ['pick', 'ready', 'offer', 'closing', 'cut', ...(!OLD.includes(game) ? ['huddle', 'rush', 'rushed', 'run', 'trade', 'closed', 'guess', 'roll', 'answer', 'reveal', 'winners'] : [])].includes(ph)) { await p.waitForTimeout(900); await p.screenshot({ path: path.join(shots, `${name}-${game}-${ph}.png`) }); }
        if (ph === 'ready') await skip(p, 10000); else if (ph === 'blow') await skip(p, 40000); else if (['run', 'bell', 'trade', 'roll', 'huddle', 'rush'].includes(ph)) await skip(p, { run: 12000, bell: 5000, trade: 40000, roll: 9000, huddle: 9000, rush: 45000 }[ph]); else if (ph === 'cut') { await skip(p, 9000); await p.evaluate(() => Trial.act({ type: 'next' })); } else await p.evaluate(() => Trial.act({ type: 'next' }));
      }
    }
    assert.deepEqual([...new Set(bad)], []);
  };
  /* every question fits its box, on the big screen and on a phone, in both languages */
  const questions = async (width, height) => {
    const p = await open(width, height);
    for (const lang of ['en', 'th']) {
      const bad = await p.evaluate(() => {
        const out = [], s = Engine.create(Sample.make()); s.rounds[0].game = 'minority'; Trial.state = s; Trial.act({ type: 'next' }); Trial.act({ type: 'next' }); if (s.g.q !== 0) out.push('the opener is not first');
        const check = (q) => { for (const b of document.querySelectorAll('.side b,.scene h1,#phone .k,#phone h2')) { const g = document.createRange(); g.selectNodeContents(b); const t = g.getBoundingClientRect(), o = (b.closest('.side') || b.closest('.k') || b.closest('.screen') || b.closest('#phone')).getBoundingClientRect(); if (t.left < o.left - 1 || t.right > o.right + 1 || t.top < o.top - 1 || t.bottom > o.bottom + 1) out.push(q + ': ' + b.textContent); } };
        for (let q = 0; q < Text.questions.length; q++) { const c = JSON.parse(JSON.stringify(s)); c.g.q = q; Trial.state = c; check(q); Trial.act({ type: 'pick', id: 1, choice: 1 }); Trial.act({ type: 'next' }); Trial.act({ type: 'next' }); check(q); }
        return out;
      });
      assert.deepEqual(bad, [], lang); await p.evaluate(() => { const c = Engine.create(Sample.make()); Trial.state = c; }); await press(p, '#lang');
    }
  };

  /* the newer games, played by one guest from the first word to the result */
  const rushing = async (width, height, name) => {
    const p = await open(width, height), shot = (n) => shots && p.screenshot({ path: path.join(shots, `rush-${name}-${n}.png`) }), light = (c) => p.evaluate((c) => { while (Trial.state.phase === 'rush' && Engine.view(Trial.state).light !== c) { Engine.tick(Trial.state, 100, Math.random); Sample.play(Trial.state, (a) => Engine.act(Trial.state, a, Math.random, 10), 1); } }, c);
    await press(p, '#lang'); await choose(p, 'rush'); await p.click('#coach .main'); assert.equal(await phase(p), 'huddle'); await p.waitForTimeout(1200); await shot('huddle');
    await skip(p, 9000); await p.waitForTimeout(250); const taps = () => p.evaluate(() => [Trial.state.g.taps[1] || 0, Trial.state.g.slips[1] || 0]);
    const b = await p.locator('#pad .tap').boundingBox(), hit = () => p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    for (let i = 0; i < 4; i++) await hit(); assert.deepEqual(await taps(), [4, 0]);
    await light('stop'); await light('go'); await light('stop'); await p.waitForSelector('#pad[data-tone=stop]'); await p.waitForTimeout(800); await hit(); await hit(); await p.waitForTimeout(300); assert.equal((await taps())[1], 1); await shot('stop');
    await light('go'); await skip(p, 1500); await p.waitForTimeout(400); await shot('go'); await p.locator('#pad .tap').focus(); const was = (await taps())[0]; await p.keyboard.press('Enter'); assert.equal((await taps())[0], was + 1, 'keys work');
    await skip(p, 45000); await p.waitForTimeout(900); assert.equal(await phase(p), 'rushed'); await shot('end');
  };
  /* what an earlier visit left behind must never spoil the page */
  const leftovers = async () => {
    const p = await open(1440, 900);
    const visit = async (change) => {
      await p.evaluate((change) => { const s = Engine.create(Sample.make()); s.rounds[0].game = 'balloon'; const go = () => Engine.act(s, { type: 'next' }, Math.random, 10); go(); go(); while (s.phase !== 'popped') { Engine.tick(s, 200, Math.random); Sample.play(s, (a) => Engine.act(s, a, Math.random, 10), 0); }
        if (change === 'old') { s.v = 1; delete s.quiz; delete s.g.skip; } if (change === 'broken') delete s.g.skip; if (change === 'winners') go();
        addEventListener('pagehide', () => localStorage.setItem('lucky-draw-trial-v1', JSON.stringify({ s, me: 1, kept: null, lang: 'th' }))); }, change);
      await p.addInitScript(() => { window.shots = 0; addEventListener('DOMContentLoaded', () => 0); let fx; Object.defineProperty(window, 'Fx', { configurable: true, get: () => fx, set: (x) => { const b = x.burst; x.burst = (...a) => { window.shots++; b(...a); }; fx = x; } }); });
      await p.reload(); await p.waitForTimeout(700); return p.evaluate(() => [Trial.state.phase, window.shots, Text.lang]);
    };
    assert.deepEqual(await visit('old'), ['lobby', 0, 'th']); assert.deepEqual(await visit('broken'), ['lobby', 0, 'th']); assert.deepEqual(await visit('winners'), ['winners', 0, 'th']);
    await p.evaluate(() => { while (Trial.state.phase !== 'intro') Trial.act({ type: 'next' }); while (Trial.state.phase !== 'winners') { Trial.act({ type: 'next' }); Engine.tick(Trial.state, 500, Math.random); } }); await p.waitForTimeout(300); assert.ok(await p.evaluate(() => window.shots) > 0, 'real winners still get paper');
  };
  const desk = async () => {
    const p = await open(1440, 900); await press(p, '#lang'); await p.click('[data-tab=prizes]');
    await p.fill('.quiz [name=ask]', 'กาแฟกี่แก้ว?'); await p.fill('.quiz [name=answer]', '1,250'); await p.press('.quiz [name=answer]', 'Tab');
    assert.deepEqual(await p.evaluate(() => [Trial.state.quiz.ask, Trial.state.quiz.answer]), ['กาแฟกี่แก้ว?', 1250]);
    await p.fill('.quiz [name=answer]', 'many'); await p.press('.quiz [name=answer]', 'Tab'); assert.equal(await p.evaluate(() => Trial.state.quiz.answer), 1250); await p.waitForTimeout(200); assert.equal(await p.inputValue('.quiz [name=answer]'), '1250');
    if (shots) await p.screenshot({ path: path.join(shots, 'desk-quiz.png') });
    await p.evaluate(() => { const s = Engine.create({ ...Sample.make(), quiz: Trial.state.quiz }); s.rounds[0].game = 'guess'; Trial.state = s; }); await go(p); await go(p); await p.click('[data-tab=guests]');
    await p.fill('#for input', '900'); await p.press('#for input', 'Enter'); assert.equal(await p.evaluate(() => Trial.state.g.guess[1].n), 900);
    assert.ok(!(await p.locator('#screen').textContent()).includes('1,250'), 'the answer stays at the desk');
  };
  const newer = async (width, height, name) => {
    const p = await open(width, height), shot = (n) => shots && p.waitForTimeout(700).then(() => p.screenshot({ path: path.join(shots, `new-${name}-${n}.png`) }));
    await press(p, '#lang');
    const main = async () => { await p.click('#coach .main'); await p.waitForTimeout(150); };
    await choose(p, 'sell'); await shot('sell-intro'); await main(); await skip(p, 5100); assert.equal(await phase(p), 'trade'); await skip(p, 9000); await shot('sell'); await p.click('[data-a=sell]'); assert.ok(await p.evaluate(() => Trial.state.g.sold[1])); assert.equal(await p.locator('[data-a=sell]').count(), 0, 'one sale only');
    await skip(p, 40000); assert.equal(await phase(p), 'closed'); await shot('sell-end'); await main(); assert.equal(await phase(p), 'winners');
    await p.click('[data-c=again]'); await main(); await skip(p, 45200); assert.equal(await phase(p), 'closed', 'the bell sells for you'); assert.ok(await p.evaluate(() => Trial.state.g.sold[1]));
    await press(p, '[data-c=leave]'); await choose(p, 'guess'); await main(); assert.equal(await p.locator('#coach .main').count(), 0);
    await p.click('#pad input'); await p.keyboard.type('5'); await skip(p, 1500); await p.waitForTimeout(250); await p.keyboard.type('00'); await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => Trial.state.g.guess[1].n), 500, 'typing survives a redraw');
    await skip(p, 9000); await shot('guess'); await main(); await main(); await skip(p, 2500); await shot('roll'); await skip(p, 9000); await p.waitForTimeout(300); assert.equal(await phase(p), 'answer'); assert.equal(await p.locator('.rolling strong').textContent(), '512'); await shot('answer'); await main(); assert.equal(await phase(p), 'winners');
    await press(p, '[data-c=leave]'); await choose(p, 'bulls'); await main(); await p.click('#phone .k.s0'); await main(); await main(); await skip(p, 5000); await shot('run'); await skip(p, 12000); assert.equal(await phase(p), 'reveal'); await shot('reveal');
    await press(p, '[data-c=leave]'); await choose(p, 'lift'); await main(); await p.click('#phone .gate:nth-child(3)'); await skip(p, 9000); assert.equal((await p.locator('.door em').allTextContents()).join(''), '', 'no crowd shown yet'); await shot('lift'); await main(); await main(); await shot('lift-open'); await main(); await main(); await shot('lift-last');
  };

  /* one game at a time, by hand */
  const trying = async (width, height, name) => {
    const p = await open(width, height), say = () => p.locator('#coach h2').textContent(), shot = (n) => shots && p.screenshot({ path: path.join(shots, `try-${name}-${n}.png`) });
    const fits = async () => assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#coach *,#phone button')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < 0 || (e.closest('#phone') && r.bottom > innerHeight + 1); }).map((e) => e.textContent)), [], name);
    await press(p, '#lang'); await go2(p); const whole = await p.evaluate(() => Trial.state.t);
    await choose(p, 'balloon'); await fits(); await p.click('#coach .main'); assert.equal(await phase(p), 'ready');
    await p.waitForTimeout(500); await shot('hold'); await fits();
    const b = await p.locator('#phone .hold').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down();
    await p.waitForTimeout(300); await shot('holding'); await skip(p, 10000); assert.equal(await phase(p), 'blow'); await p.evaluate(() => { const g = Trial.state.g; g.popAt = g.blowAt + 35000; }); await skip(p, 6000); await p.waitForTimeout(900); await shot('blow'); assert.equal(await p.locator('#phone .talk p').textContent().catch(() => ''), '', 'no old advice once it grows'); const held = await say();
    await p.mouse.up(); await p.waitForTimeout(200); assert.notEqual(await say(), held); await shot('letgo');
    await skip(p, 40000); await p.click('#coach .main'); await p.waitForTimeout(900); assert.equal(await phase(p), 'winners'); await shot('won'); await fits();
    await p.click('[data-c=again]'); await p.click('#coach .main'); await skip(p, 10100); await p.waitForTimeout(900); assert.equal(await phase(p), 'blow', 'it starts without you');
    assert.ok(await p.evaluate(() => Engine.view(Trial.state).skipped.includes(1))); await shot('late'); await fits(); await press(p, '[data-c=leave]'); await choose(p, 'doors'); await p.click('#coach .main'); assert.equal(await p.locator('#coach .main').count(), 0, 'waits for a door'); await skip(p, 9000);
    await p.click('#phone .gate:nth-child(2)'); await p.waitForTimeout(1200); await shot('door'); await fits();
    for (let i = 0; i < 9 && (await phase(p)) !== 'winners'; i++) { if ((await phase(p)) === 'cut') await skip(p, 30000); await p.waitForTimeout(150); await p.click('#coach .main'); if (i === 1) { await p.waitForTimeout(1200); await shot('shut'); } }
    assert.equal(await phase(p), 'winners');
    await press(p, '[data-c=leave]'); assert.equal(await phase(p), 'intro', 'the party is still there'); assert.ok(await p.evaluate(() => Trial.state.t) < whole + 5000);
  };
  /* on a phone the game has the display, the bar is under the thumb and the page itself never scrolls */
  const still = (p) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect.target.closest('#tools')).map((a) => a.finished.catch(() => 0))).then(() => 0));
  const handy = async (width, height, mode) => {
    const p = await open(width, height), at = (s) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, h: r.height }; }, s);
    await p.click('#menu'); await still(p); const sheet = await at('#tools'); assert.ok(sheet.t > 0 && sheet.b <= height + 1); await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => document.activeElement.id), 'menu');
    await p.click('#menu'); await still(p); await p.click(`[data-mode=${mode}]`); await still(p); const box = await at(mode === 'phones' ? '.one' : '#pad'), bar = await at('.thumb');
    assert.ok(box.h > height * (mode === 'phones' ? .85 : .45), 'the game is ' + box.h); assert.ok(bar.b <= height + 1 && bar.t >= box.b - 1); assert.equal(await p.evaluate(() => document.documentElement.scrollHeight), height);
    await p.click('#swap'); assert.ok(await p.isVisible('#host')); const desk = await at('#host'), step = await at('#step'); assert.ok(desk.l <= 0 && desk.r >= width && step.r - step.l > width * .4, 'the desk fills the phone'); await p.click('#step'); assert.equal(await phase(p), 'intro'); await p.click('#swap');
    await p.click('#menu'); await still(p); await p.click('[data-game=guess]'); await p.click('#coach .main'); const who = mode === 'phones' ? '.one' : '#pad';
    for (const k of ['1', '2', '3', 'del']) await p.click(`${who} [data-k="${k}"]`); await p.click(who + ' .go2'); assert.equal(await p.evaluate(() => Trial.state.g.guess[1].n), 12, 'our own number keys'); await p.context().close();
  };
  const go2 = (p) => p.evaluate(() => Trial.act({ type: 'next' }));
  /* no big screen: every scene of the four real games fits every phone, with the buttons in reach */
  const alone = async (width, height, name, game) => {
    const p = await open(width, height), state = (f, a) => p.evaluate(f, a); await press(p, '[data-mode=phones]'); if (name === 'small') await press(p, '#lang');
    await state((g) => { const s = Trial.state; s.guests[4].name = 'A Guest With A Rather Long Name'; s.rounds = [{ game: g, prizes: Array(7).fill('Wireless headphones|หูฟังไร้สายตัดเสียงรบกวน'), slow: g === 'guess' }, { game: 'sell', prizes: ['Trip'] }]; Trial.state = s; }, game);
    const seen = new Set(['lobby']), check = async (k) => {
      await state(() => Promise.all(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity && a.effect.target.closest('.stage')).map((a) => a.finished.catch(() => 0))).then(() => 0));   // the prize card springs open a little past its size
      const bad = await state(() => [...document.querySelectorAll('#trio .solo')].filter((e) => e.offsetParent).flatMap((e) => { const st = e.querySelector('.stage'), d = e.querySelector('.dock'), box = e.getBoundingClientRect(), b = d.getBoundingClientRect(), out = [...d.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().bottom > box.bottom + 1).length; return [st.scrollWidth - st.clientWidth > 1 && 'wide ' + (st.scrollWidth - st.clientWidth) + ' ' + [...st.querySelectorAll('*')].filter((x) => x.getBoundingClientRect().right > st.getBoundingClientRect().right).map((x) => x.tagName + ' ' + (x.parentElement.className.baseVal ?? x.parentElement.className)).slice(0, 4), !e.querySelector('.luck,.spot') && st.scrollHeight - st.clientHeight > 2 && 'tall ' + (st.scrollHeight - st.clientHeight), (b.bottom > box.bottom + 1 || out) && 'dock', !st.textContent.trim() && 'empty'].filter(Boolean); }));
      assert.deepEqual(bad, [], `${name} ${game} ${k}: ${bad}`); if (shots) await p.screenshot({ path: path.join(shots, `alone-${name}-${game}-${k}.png`) });
    };
    await check('lobby');
    for (let i = 0; i < 400 && (await phase(p)) !== 'settled'; i++) {
      const at = await phase(p), first = !seen.has(at); seen.add(at);
      if (first) {
        if (at === 'pick') { await p.click('.one [data-c="1"]'); assert.equal(await state(() => Trial.state.g.picks[1]), 1); }
        if (at === 'guess') { await p.fill('.one input', '1,234'); await p.press('.one input', 'Enter'); assert.equal(await state(() => Trial.state.g.guess[1].n), 1234); }
        await skip(p, { pick: 9000, guess: 12000, trade: 9000, rush: 15000, cut: 2500, roll: 5000 }[at] || 0);
        if (at === 'trade') { await p.click('.one [data-a=sell]'); assert.ok(await state(() => Trial.state.g.sold[1])); }
        if (at === 'rush') { const y = () => state(() => Math.round(document.querySelector('.one .tap').getBoundingClientRect().top)), was = (await p.waitForSelector('.one .tap'), await y()); await state(() => { while (Engine.view(Trial.state).light !== 'go') Engine.tick(Trial.state, 100, Math.random); }); await p.waitForSelector('.one[data-tone=go]'); await p.locator('.one .tap').dispatchEvent('pointerdown'); assert.ok(await state(() => Trial.state.g.taps[1] >= 1)); assert.equal(await y(), was, 'the button stays under the thumb'); }
        await p.waitForTimeout(at === 'reveal' ? 2100 : 260); if ((await phase(p)) === at) await check(at);
      }
      await skip(p, 1500); if ((await phase(p)) === at) await state(() => { Trial.act({ type: 'next' }); }); await p.waitForTimeout(30);
    }
    assert.equal(await phase(p), 'settled'); await check('settled'); for (const k of { minority: ['reveal'], sell: ['closed'], rush: ['huddle', 'rushed'], guess: ['locked', 'answer'] }[game]) assert.ok(seen.has(k), 'never saw ' + k); await press(p, '[data-mode=screen]'); assert.ok(await p.isVisible('#screen')); assert.ok(await p.isHidden('#trio')); await p.context().close();
  };
  if (!['2', '3', '4'].includes(part)) await Promise.all([leftovers(), rushing(1440, 900, 'laptop'), rushing(390, 844, 'mobile'), ...[[1440, 900, 'laptop', false], [390, 844, 'mobile', true], [844, 390, 'sideways', false]].map((a) => layout(...a, RUSH)), desk(), newer(1440, 900, 'laptop'), newer(390, 844, 'mobile')]);   // in two lots: too many pages at once slow each other's clocks
  if (!part || part === '3') await Promise.all(['minority', 'sell', 'rush', 'guess'].flatMap((g) => [alone(1440, 900, 'laptop', g), alone(390, 844, 'mobile', g), alone(360, 640, 'small', g)]));
  if (!part || part === '4') await Promise.all([[390, 844], [360, 600]].flatMap((s) => ['screen', 'phones'].map((m) => handy(...s, m))));
  if (!['1', '3', '4'].includes(part)) await Promise.all([questions(1440, 900), questions(390, 844), trying(1440, 900, 'laptop'), trying(390, 844, 'mobile'), playing(), layout(1440, 900, 'laptop', false, OLD), layout(1440, 900, 'laptop', false, NEW), layout(1920, 1080, 'desk', true, OLD), layout(1920, 1080, 'desk', true, NEW), layout(390, 844, 'mobile', true, OLD), layout(390, 844, 'mobile', true, NEW), layout(844, 390, 'sideways', false, OLD), layout(844, 390, 'sideways', false, NEW)]);
  assert.deepEqual(errors, []); assert.deepEqual(asked, []);
  await browser.close(); console.log('All good.');
})().catch((e) => { console.error(e.message || e); process.exit(1); });
