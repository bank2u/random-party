/* Plays the trial in a real browser, and looks at every scene of every game at several sizes.
   node game/tests/browser.js [folder for pictures, or -] [trial, or the name of a game]
   What a thumb does in one game is in games/<name>/play.js. */
const { chromium } = require('playwright'),
  assert = require('node:assert'),
  path = require('node:path');
require('./load.js');
const shots = process.argv[2] === '-' ? '' : process.argv[2],
  part = process.argv[3],
  GAMES = require('../games/order.json'),
  PLAY = Object.fromEntries(GAMES.map((g) => [g, require(`../games/${g}/play.js`)])),
  url = 'file://' + path.join(__dirname, '..', 'index.html');
if (part && part !== 'trial' && !GAMES.includes(part)) throw new Error('No such game: ' + part);
(async () => {
  const browser = await chromium.launch(),
    errors = [],
    asked = [];
  const open = async (width, height, more) => {
    const p = await (await browser.newContext({ viewport: { width, height }, ...more })).newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    p.on('request', (r) => {
      if (!/^(file|data|blob):/.test(r.url())) asked.push(r.url());
    });
    await p.goto(url);
    return p;
  };
  const skip = (p, ms) =>
    p.evaluate((n) => {
      for (let t = 0; t < n; t += 100) {
        Engine.tick(Trial.state, 100, Math.random);
        Sample.play(Trial.state, (a) => Engine.act(Trial.state, a, Math.random), 1);
      }
    }, ms);
  /* lets a scene that moves by itself run to its end */
  const finish = (p) =>
    p.evaluate(() => {
      const s = Trial.state,
        at = s.phase;
      for (let t = 0; t < 90000 && s.phase === at && !Engine.step(s); t += 100) {
        Engine.tick(s, 100, Math.random);
        Sample.play(s, (a) => Engine.act(s, a, Math.random), 1);
      }
    });
  const shot = (p, name) => shots && p.screenshot({ path: path.join(shots, name + '.png') });
  const phase = (p) => p.evaluate(() => Trial.state.phase),
    go = (p) => p.click('#go');

  /* on a phone these sit in the menu sheet, so press them where they are */
  const press = (p, sel) => p.locator(sel).first().dispatchEvent('click'),
    choose = (p, g) => p.locator('#try').selectOption(g, { force: true });
  const playing = async () => {
    const p = await open(1440, 900);
    await go(p);
    await go(p);
    await p.click('#pad .half.s1');
    assert.equal(await p.evaluate(() => Trial.state.g.picks[1]), 1);
    await p.click('#pad .half.s0');
    assert.equal(await p.evaluate(() => Trial.state.g.picks[1]), 0);
    assert.equal(await p.locator('#pad .half.s0').getAttribute('aria-pressed'), 'true');
    await p.click('#pause');
    assert.ok(await p.evaluate(() => Trial.state.paused));
    assert.ok(await p.locator('#go').isDisabled());
    await p.click('#pause');
    const before = await p.evaluate(() => JSON.stringify([Trial.state.phase, Trial.state.g.q, Trial.state.g.picks[1]]));
    await p.reload();
    assert.equal(
      await p.evaluate(() => JSON.stringify([Trial.state.phase, Trial.state.g.q, Trial.state.g.picks[1]])),
      before,
      'a reload keeps the round',
    );
    await p.click('#over');
    assert.equal(await phase(p), 'pick', 'one press erases nothing');
    await p.click('#over');
    assert.equal(await phase(p), 'lobby');
    await p.selectOption('[data-round="1"]', 'guess');
    assert.equal(await p.evaluate(() => Trial.state.rounds[1].game), 'guess');
    // check in a guest who was late
    await p.click('.people .absent');
    await p.click('[data-do=here]');
    assert.equal(await p.evaluate(() => Trial.state.guests.filter((x) => x.here).length), 71);
    await p.fill('#newname', '<b>Zed</b>');
    await p.press('#newname', 'Enter');
    assert.equal(await p.locator('.people b b').count(), 0, 'names are text');
  };

  const layout = async (width, height, name, lang, game) => {
    const p = await open(width, height);
    if (lang) await press(p, '#lang');
    const bad = [];
    {
      await p.evaluate((g) => {
        const s = Engine.create(Sample.make());
        s.rounds[0].game = g;
        Trial.state = s;
      }, game);
      for (let i = 0; i < 24 && (await p.evaluate(() => Trial.state.r)) < 1; i++) {
        const ph = await phase(p);
        await skip(p, PLAY[game].wait[ph] || 0);
        await p.waitForTimeout(130);
        const found = await p.evaluate(() => {
          const out = [],
            ph = document.getElementById('pad');
          if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page is wider than the window');
          if (ph.offsetParent) {
            const r = ph.getBoundingClientRect();
            for (const b of ph.querySelectorAll('button,h2,p')) {
              const q = b.getBoundingClientRect();
              if (!b.getClientRects().length) continue;
              if (q.left < r.left || q.right > r.right || q.bottom > r.bottom + 1)
                out.push('off the phone: ' + b.textContent);
            }
            const st = ph.querySelector('.stage');
            if (st.scrollWidth > st.clientWidth + 1) out.push('phone scrolls sideways');
          }
          const k = document.querySelector('.screen').getBoundingClientRect(),
            s = k.width / 1920;
          for (const e of document.querySelectorAll(
            '.scene h1,.scene h2,.scene b,.scene p,.scene span,.scene small,.scene strong,.scene h3',
          )) {
            if (!e.textContent.trim() || !e.getClientRects().length) continue;
            const g = document.createRange();
            g.selectNodeContents(e);
            const q = g.getBoundingClientRect();
            if (q.left < k.left - 2 || q.right > k.left + 1920 * s + 2 || q.bottom > k.top + 1080 * s + 2)
              out.push('off the screen: ' + e.textContent);
          }
          return out;
        });
        found.forEach((f) => bad.push(`${name} ${game} ${ph}: ${f}`));
        if (shots) {
          await p.waitForTimeout(900);
          await shot(p, `${name}-${game}-${ph}`);
        }
        await finish(p);
        await p.evaluate((ph) => Trial.state.phase === ph && Trial.act({ type: 'next' }), ph);
      }
    }
    assert.deepEqual([...new Set(bad)], []);
  };
  /* what an earlier visit left behind must never spoil the page */
  const leftovers = async () => {
    const p = await open(1440, 900);
    const visit = async (change) => {
      await p.evaluate((change) => {
        const s = Engine.create(Sample.make());
        s.rounds[0].game = 'sell';
        const go = () => Engine.act(s, { type: 'next' }, Math.random);
        go();
        go();
        while (s.phase !== 'closed') {
          Engine.tick(s, 200, Math.random);
          Sample.play(s, (a) => Engine.act(s, a, Math.random), 0);
        }
        if (change === 'old') {
          s.v = 1;
          delete s.quiz;
        }
        if (change === 'broken') delete s.g.path;
        if (change === 'closed')
          while (Engine.view(s).named < s.rounds[0].prizes.length) Engine.tick(s, 200, Math.random);
        if (change === 'winners') while (s.phase !== 'winners') Engine.tick(s, 200, Math.random);
        addEventListener('pagehide', () =>
          localStorage.setItem('lucky-draw-trial-v1', JSON.stringify({ s, me: 1, kept: null, speak: 'en' })),
        );
      }, change);
      await p.addInitScript(() => {
        window.shots = 0;
        addEventListener('DOMContentLoaded', () => 0);
        let fx;
        Object.defineProperty(window, 'Fx', {
          configurable: true,
          get: () => fx,
          set: (x) => {
            const b = x.burst;
            x.burst = (...a) => {
              window.shots++;
              b(...a);
            };
            fx = x;
          },
        });
      });
      await p.reload();
      await p.waitForTimeout(700);
      return p.evaluate(() => [Trial.state.phase, window.shots, Text.lang]);
    };
    assert.deepEqual(await visit('old'), ['lobby', 0, 'en']);
    assert.deepEqual(await visit('broken'), ['lobby', 0, 'en']);
    assert.deepEqual(await visit('closed'), ['closed', 0, 'en'], 'no paper for names that were already up');
    assert.deepEqual(await visit('winners'), ['winners', 0, 'en']);
    await p.evaluate(() => {
      const until = (done) => {
        for (let i = 0; i < 2000 && !done(); i++) {
          Trial.act({ type: 'next' });
          Engine.tick(Trial.state, 500, Math.random);
        }
      };
      until(() => Trial.state.phase === 'intro');
      until(() => Trial.state.phase === 'settled');
    });
    await p.waitForTimeout(300);
    assert.ok((await p.evaluate(() => window.shots)) > 0, 'real winners still get paper');
  };
  const desk = async () => {
    const p = await open(1440, 900);
    await p.click('[data-tab=prizes]');
    await p.fill('.quiz [name=ask]', 'กาแฟกี่แก้ว?');
    await p.fill('.quiz [name=answer]', '1,250');
    await p.press('.quiz [name=answer]', 'Tab');
    assert.deepEqual(await p.evaluate(() => [Trial.state.quiz.ask, Trial.state.quiz.answer]), ['กาแฟกี่แก้ว?', 1250]);
    await p.fill('.quiz [name=answer]', 'many');
    await p.press('.quiz [name=answer]', 'Tab');
    assert.equal(await p.evaluate(() => Trial.state.quiz.answer), 1250);
    await p.waitForTimeout(200);
    assert.equal(await p.inputValue('.quiz [name=answer]'), '1250');
    if (shots) await p.screenshot({ path: path.join(shots, 'desk-quiz.png') });
    await p.evaluate(() => {
      const s = Engine.create({ ...Sample.make(), quiz: Trial.state.quiz });
      s.rounds[0].game = 'guess';
      Trial.state = s;
    });
    await go(p);
    await go(p);
    await p.click('[data-tab=guests]');
    await p.fill('#for input', '900');
    await p.press('#for input', 'Enter');
    assert.equal(await p.evaluate(() => Trial.state.g.guess[1].n), 900);
    assert.ok(!(await p.locator('#screen').textContent()).includes('1,250'), 'the answer stays at the desk');
  };
  /* one game at a time, by hand */
  const trying = async (width, height, name) => {
    const p = await open(width, height),
      say = () => p.locator('#coach h2').textContent(),
      shot = (n) => shots && p.screenshot({ path: path.join(shots, `try-${name}-${n}.png`) });
    const fits = async () =>
      assert.deepEqual(
        await p.evaluate(() =>
          [...document.querySelectorAll('#coach *,#pad button')]
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return r.right > innerWidth + 1 || r.left < 0 || (e.closest('#pad') && r.bottom > innerHeight + 1);
            })
            .map((e) => e.textContent),
        ),
        [],
        name,
      );
    await go2(p);
    const whole = await p.evaluate(() => Trial.state.t);
    await choose(p, 'minority');
    await fits();
    await p.click('#coach .main');
    assert.equal(await phase(p), 'pick');
    assert.equal(await p.locator('#coach .main').count(), 0, 'waits for you');
    await skip(p, 9000);
    await p.click('#pad .half.s1');
    await p.waitForTimeout(300);
    await shot('picked');
    await fits();
    for (let i = 0; i < 40 && (await phase(p)) !== 'winners'; i++) {
      const ph = await phase(p);
      if (ph === 'cut') await skip(p, 30000);
      if (ph === 'pick') await skip(p, 9000);
      await p.evaluate(() => {
        const g = Trial.state.g;
        if (Trial.state.phase === 'pick' && g.alive.includes(1) && g.picks[1] == null)
          Trial.act({ type: 'pick', id: 1, choice: 0 });
      });
      if (ph === 'reveal') await skip(p, 7000); // when no lights go out, the prizes come by themselves
      await p.waitForTimeout(150);
      if ((await phase(p)) !== 'winners' && (await p.locator('#coach .main').count())) await p.click('#coach .main');
    }
    assert.equal(await phase(p), 'winners');
    await p.waitForTimeout(300);
    await shot('won');
    await fits();
    await skip(p, 3100);
    await p.click('#coach .main'); // the presenter waits for it
    await p.click('[data-c=again]');
    assert.equal(await phase(p), 'intro');
    await press(p, '[data-c=leave]');
    assert.equal(await phase(p), 'intro', 'the party is still there');
    assert.ok((await p.evaluate(() => Trial.state.t)) < whole + 5000);
  };
  /* on a phone the game has the display, the bar is under the thumb and the page itself never scrolls */
  const still = (p) =>
    p.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect.target.closest('#tools'))
          .map((a) => a.finished.catch(() => 0)),
      ).then(() => 0),
    );
  const handy = async (width, height, mode) => {
    const p = await open(width, height),
      at = (s) =>
        p.evaluate((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return { t: r.top, b: r.bottom, l: r.left, r: r.right, h: r.height };
        }, s);
    await p.click('#menu');
    await still(p);
    const sheet = await at('#tools');
    assert.ok(sheet.t > 0 && sheet.b <= height + 1);
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'menu');
    await p.click('#menu');
    await still(p);
    await p.click(`[data-mode=${mode}]`);
    await still(p);
    const box = await at(mode === 'phones' ? '.one' : '#pad'),
      bar = await at('.thumb');
    assert.ok(box.h > height * (mode === 'phones' ? 0.85 : 0.45), 'the game is ' + box.h);
    assert.ok(bar.b <= height + 1 && bar.t >= box.b - 1);
    assert.equal(await p.evaluate(() => document.documentElement.scrollHeight), height);
    await p.click('#swap');
    assert.ok(await p.isVisible('#host'));
    const desk = await at('#host'),
      step = await at('#step');
    assert.ok(desk.l <= 0 && desk.r >= width && step.r - step.l > width * 0.4, 'the desk fills the phone');
    await p.click('#step');
    assert.equal(await phase(p), 'intro');
    await p.click('#swap');
    await p.click('#menu');
    await still(p);
    await p.click('[data-game=guess]');
    await p.click('#coach .main');
    const who = mode === 'phones' ? '.one' : '#pad';
    for (const k of ['1', '2', '3', 'del']) await p.click(`${who} [data-k="${k}"]`);
    await p.click(who + ' .go2');
    assert.equal(await p.evaluate(() => Trial.state.g.guess[1].n), 12, 'our own number keys');
    await p.context().close();
  };
  const go2 = (p) => p.evaluate(() => Trial.act({ type: 'next' }));
  /* no big screen: every scene of a game fits every phone, with the buttons in reach */
  const alone = async (width, height, name, game) => {
    const p = await open(width, height),
      state = (f, a) => p.evaluate(f, a);
    await press(p, '[data-mode=phones]');
    if (name.endsWith('English')) await press(p, '#lang');
    await state((g) => {
      const s = Trial.state;
      s.guests[4].name = 'A Guest With A Rather Long Name';
      s.rounds = [
        { game: g, prizes: Array(7).fill('Wireless headphones|หูฟังไร้สายตัดเสียงรบกวน'), slow: name === 'mobile' },
        { game: g, prizes: ['Trip'] },
      ];
      Trial.state = s;
    }, game);
    const seen = new Set(['lobby']),
      check = async (k) => {
        // the prize card springs open a little past its size. Measured at once after that, before a next one opens by itself
        const bad = await state(async () => {
          const still = () =>
            document
              .getAnimations()
              .filter((a) => a.effect.getTiming().iterations !== Infinity && a.effect.target.closest('.stage'));
          // again, because a new scene may come while we wait for the old one
          for (let i = 0, list; i < 20 && (list = still().filter((a) => a.playState !== 'finished')).length; i++)
            await Promise.all(list.map((a) => a.finished.catch(() => 0)));
          return [...document.querySelectorAll('#trio .solo')]
            .filter((e) => e.offsetParent)
            .flatMap((e) => {
              const st = e.querySelector('.stage'),
                d = e.querySelector('.dock'),
                box = e.getBoundingClientRect(),
                b = d.getBoundingClientRect(),
                out = [...d.querySelectorAll('button')].filter(
                  (x) => x.getBoundingClientRect().bottom > box.bottom + 1,
                ).length;
              return [
                st.scrollWidth - st.clientWidth > 1 &&
                  'wide ' +
                    (st.scrollWidth - st.clientWidth) +
                    ' ' +
                    [...st.querySelectorAll('*')]
                      .filter((x) => x.getBoundingClientRect().right > st.getBoundingClientRect().right)
                      .map((x) => x.tagName + ' ' + (x.parentElement.className.baseVal ?? x.parentElement.className))
                      .slice(0, 4),
                !e.querySelector('.luck') &&
                  st.scrollHeight - st.clientHeight > 2 &&
                  'tall ' + (st.scrollHeight - st.clientHeight),
                (b.bottom > box.bottom + 1 || out) && 'dock',
                !st.textContent.trim() && 'empty',
              ].filter(Boolean);
            });
        });
        if (shots) await p.screenshot({ path: path.join(shots, `alone-${name}-${game}-${k}.png`) });
        assert.deepEqual(bad, [], `${name} ${game} ${k}: ${bad}`);
      };
    await check('lobby');
    for (let i = 0; i < 400; i++) {
      const at = await phase(p), // asked once: a game may settle by itself between two questions
        first = !seen.has(at);
      if (at === 'settled') break;
      seen.add(at);
      if (first) {
        const { press, did, late } = PLAY[game].hand[at] || {};
        if (press && !late) await press(p.locator('.one'));
        await skip(p, (PLAY[game].look || PLAY[game].wait)[at] || 0);
        if (press && late) await press(p.locator('.one'));
        if (did) assert.ok(did(await state(() => Trial.state.g)), `${game}: the phone was not heard`);
        await p.waitForTimeout((PLAY[game].still || {})[at] || 260);
        if ((await phase(p)) === at) await check(at);
        if (press)
          assert.equal(await p.locator('.one .presenter').count(), 0, `${game} ${at}: the presenter is in the way`);
      }
      await skip(p, 1500);
      await state((at) => {
        if (Trial.state.phase === at) Trial.act({ type: 'next' }); // in one go: the clock may move between two calls
      }, at);
      await p.waitForTimeout(30);
    }
    assert.equal(await phase(p), 'settled');
    await p.waitForFunction(() => document.querySelector('#trio .one').dataset.step.includes('/settled/')); // it is drawn a moment later
    await check('settled');
    for (const k of Object.keys(PLAY[game].hand)) assert.ok(seen.has(k), 'never saw ' + k);
    await press(p, '[data-mode=screen]');
    assert.ok(await p.isVisible('#screen'));
    assert.ok(await p.isHidden('#trio'));
    await p.context().close();
  };
  /* the rules on the big screen: the list of prizes stays clear of the guests below it, whatever the prizes are called */
  const prizes = async () => {
    const p = await open(1440, 900);
    for (const [n, name] of [
      [7, 'หม้อทอดไร้น้ำมันขนาดใหญ่'],
      [10, 'หม้อทอดไร้น้ำมันขนาดใหญ่ 5 ลิตร รุ่นพิเศษ'],
      [10, 'Cordless vacuum cleaner with two brushes'],
    ]) {
      const [top, bottom] = await p.evaluate(
        ([n, name]) => {
          const s = Engine.create(Sample.make());
          s.rounds[0].prizes = Array.from({ length: n }, (_, i) => `${name} ${i}`);
          Trial.state = s;
          Trial.act({ type: 'next' });
          const box = document.querySelector('#screen .intro'),
            ul = box.querySelector('ul'),
            y = box.offsetTop + ul.offsetTop;
          return [y, y + ul.offsetHeight];
        },
        [n, name],
      );
      assert.ok(top >= 0 && bottom <= 780, `${n} x ${name}: from ${top} to ${bottom}`);
    }
    await p.context().close();
  };
  /* the whole game once as a practice: marked everywhere, and nobody has won anything after it */
  const rehearse = async (g, width, height, phones) => {
    const p = await open(width, height),
      name = `demo-${phones ? 'alone' : 'hall'}-${g}`,
      at = phones ? '.one' : '#pad',
      seen = new Set();
    await p.evaluate(
      ([g, phones]) => {
        const s = Engine.create({ ...Sample.make(), phones });
        s.rounds[0].game = g;
        Trial.state = s;
        Trial.act({ type: 'next' });
      },
      [g, phones],
    );
    await press(p, '#practice');
    for (let i = 0; i < 90; i++) {
      const ph = await phase(p);
      if (ph === 'intro') break;
      seen.add(ph);
      const { press: thumb, late } = PLAY[g].hand[ph] || {};
      const lit = await p.evaluate(() => Trial.state.g.alive.includes(1));
      if (thumb && !late && lit) await thumb(p.locator(at));
      await skip(p, PLAY[g].wait[ph] || 0);
      await p.waitForTimeout(250);
      assert.equal(await p.locator(at + ' header i').textContent(), 'รอบสาธิต');
      if (!phones) assert.equal(await p.locator('.scene > .demo1').textContent(), 'รอบสาธิต');
      if (shots) await p.waitForTimeout(700);
      await shot(p, `${name}-${ph}`);
      await finish(p);
      await p.waitForTimeout(150);
      if (await p.evaluate(() => Engine.step(Trial.state) === 'real')) await shot(p, `${name}-${ph}-last`);
      await p.evaluate((ph) => Trial.state.phase === ph && Trial.act({ type: 'next' }), ph);
    }
    assert.equal(await phase(p), 'intro', 'the practice ends where it began');
    for (const k of Object.keys(PLAY[g].hand)) assert.ok(seen.has(k), 'the practice never showed ' + k);
    assert.ok(seen.has('winners') && seen.has('settled'));
    assert.equal(await p.evaluate(() => Trial.state.guests.filter((x) => x.won).length), 0);
    await p.waitForTimeout(150);
    assert.equal(await p.locator(at + ' header i').textContent(), '');
    assert.equal(await p.locator('#practice').isEnabled(), true);
    await p.context().close();
  };
  /* Prizes that open one by one, with the longest names there may be: nothing leaves the picture or lies on something else, the
     presenter is never in a picture with a winner, and who is next is nowhere on the page */
  /* kinds: 0 for prizes that are all different, 1 for the same one for everyone, 3 for three kinds */
  const show = async (g, width, height, phones, n, kinds = 0) => {
    const p = await open(width, height),
      name = `show-${phones ? 'alone' : 'hall'}-${n}${kinds ? 'x' + kinds : ''}-${g}`,
      turns = kinds || n;
    await p.evaluate(
      ([g, phones, n, kinds]) => {
        const s = Engine.create({ ...Sample.make(), phones });
        s.guests.forEach((x, i) => {
          if (i % 2)
            x.name = ['Christopher Montgomery-Wellington', 'กิตติพงษ์ วงศ์สุวรรณรัตนากร ณ อยุธยา'][(i >> 1) % 2];
        });
        const long = 'หม้อทอดไร้น้ำมันขนาดใหญ่ 5 ลิตร รุ่นพิเศษ';
        const short = ['ร่ม', 'โคมไฟ', 'แก้ว', 'หมอน', 'ลำโพง'];
        const prizes = Array.from({ length: n }, (_, i) =>
          kinds ? [long, ...short][i % kinds] : i % 2 ? short[i >> 1] : long + ' ' + (i + 1),
        );
        s.rounds[0] = { game: g, slow: false, prizes };
        for (let i = 0; i < 5000 && s.phase !== 'winners'; i++) {
          if (Engine.step(s) && !(s.g && s.g.endsAt)) Engine.act(s, { type: 'next' }, Math.random);
          Engine.tick(s, 100, Math.random);
          Sample.play(s, (a) => Engine.act(s, a, Math.random), 0);
        }
        // one of them went home, and the host only says so
        Engine.act(s, { type: 'here', id: s.g.winners[1 % n].id, on: false }, Math.random);
        Trial.state = s;
      },
      [g, phones, n, kinds],
    );
    const box = phones ? '#trio .one' : '#screen',
      seen = [];
    for (let i = 0; i < 2 * turns + 3 && seen[seen.length - 1] !== 'settled'; i++) {
      const [at, k] = await p.evaluate(() => {
        const s = Trial.state,
          v = Engine.view(s);
        if (s.phase === 'winners') s.g.opensAt = 1e12; // it stands still while we look
        Trial.state = s; // draws it
        return [v.at || s.phase, v.turn ? v.turn.k : 0];
      });
      seen.push(at + (k || ''));
      if (['who', 'host', 'settled'].includes(at) || k < 3 || k === turns) {
        const bad = await p.evaluate(async (box) => {
          const all = document.querySelector(box),
            ends = () =>
              document
                .getAnimations()
                .filter((a) => a.effect.getTiming().iterations !== Infinity && a.playState !== 'finished')
                .filter((a) => a.effect.target.closest('.scene,.stage,.dock'));
          for (let i = 0, list; i < 20 && (list = ends()).length; i++)
            await Promise.all(list.map((a) => a.finished.catch(() => 0)));
          const out = [],
            r = (e) => {
              const g = document.createRange();
              g.selectNodeContents(e);
              const { left, right } = g.getBoundingClientRect(),
                { top, bottom } = e.getBoundingClientRect(); // the line, because the box of the letters is taller than that
              return { left, right, top, bottom, height: bottom - top };
            },
            view = all.getBoundingClientRect(),
            words = [
              ...all.querySelectorAll('.scene :is(h1,h2,p,b,span),.stage :is(h1,h2,p,b,small),.dock :is(h2,p,b)'),
            ]
              .filter((e) => e.getClientRects().length && e.textContent.trim() && !e.querySelector('b,span'))
              .filter((e) => !e.closest('.luck')) // that list scrolls
              .map((e) => [e, r(e)]);
          for (const [e, q] of words) {
            const cut = getComputedStyle(e).textOverflow === 'ellipsis'; // a long name in a small place
            if (
              q.left < view.left - 2 ||
              (!cut && q.right > view.right + 2) ||
              q.bottom > view.bottom + 2 ||
              q.top < view.top
            )
              out.push('off: ' + e.textContent);
            for (const [f, w] of words)
              if (!cut && e !== f && !e.contains(f) && !f.contains(e)) {
                const x = Math.min(q.right, w.right) - Math.max(q.left, w.left),
                  y = Math.min(q.bottom, w.bottom) - Math.max(q.top, w.top);
                if (x > 2 && y > 2) out.push(e.textContent + ' lies on ' + f.textContent);
              }
          }
          if (all.querySelector('.presenter') && all.querySelector('.star1,.poster2,.title2,.tag1,.star svg'))
            out.push('the presenter stands with a winner');
          return [...new Set(out)];
        }, box);
        await shot(p, `${name}-${at}${k || ''}`);
        assert.deepEqual(bad, [], `${name} ${at}${k || ''}: ${bad}`);
      }
      if (at === 'host') assert.equal(await p.locator(box + ' .presenter').count(), 1);
      else assert.equal(await p.locator(box + ' .presenter').count(), 0, at);
      if (at === 'ask') {
        const left = await p.evaluate(() => Engine.view(Trial.state).winners.filter((w) => !w.prize).length),
          every = kinds && k === turns, // the last kind is for all who are left, and then no light goes round
          lit = phones ? '#trio .one .lit' : '#screen .tag1.lit';
        assert.equal(await p.locator(phones ? box + ' .heads li' : '#screen .tag1').count(), left);
        // the light never rests on one, so it points at nobody
        if (every) assert.equal(await p.locator(lit).count(), 0);
        else if (left > 1 && k < 3) {
          const was = await p.locator(lit).getAttribute('data-id');
          await p.waitForFunction(
            ([q, was]) => document.querySelector(q) && document.querySelector(q).dataset.id !== was,
            [lit, was],
          );
        }
      }
      await p.evaluate(() => {
        const s = Trial.state;
        if (Engine.step(s)) return Trial.act({ type: 'next' });
        s.g.opensAt = 0;
        Engine.tick(s, 1, Math.random);
        return 0;
      });
    }
    const each = Array.from({ length: turns }, (_, i) => ['ask' + (i + 1), 'open' + (i + 1)]).flat();
    assert.deepEqual(seen, ['who', 'host', ...(kinds === 1 ? ['open1'] : each), 'settled']);
    await p.context().close();
  };
  const trial = () =>
    Promise.all([
      leftovers(),
      desk(),
      prizes(),
      playing(),
      trying(1440, 900, 'laptop'),
      trying(390, 844, 'mobile'),
      handy(390, 844, 'screen'),
      handy(390, 844, 'phones'),
      handy(360, 600, 'phones'),
      handy(360, 600, 'screen'),
    ]);
  const kit = { open, press, choose, skip, phase, assert, shot };
  const one = async (g) => {
    await Promise.all([
      layout(1440, 900, 'laptop', false, g),
      layout(390, 844, 'mobile', true, g),
      layout(844, 390, 'sideways', false, g),
      layout(1920, 1080, 'desk', true, g),
    ]); // in lots: too many pages at once slow each other's clocks
    await Promise.all([
      alone(1440, 900, 'laptop', g),
      alone(390, 844, 'mobile', g),
      alone(360, 640, 'small', g),
      alone(360, 640, 'small-English', g),
    ]);
    await Promise.all([rehearse(g, 1440, 900, false), rehearse(g, 390, 844, true)]);
    await Promise.all([
      ...PLAY[g].extra.map((f) => f(kit)),
      show(g, 1440, 900, false, 7),
      show(g, 360, 640, true, 7),
      show(g, 390, 844, true, 1),
    ]);
  };
  /* the same prize more than once, and the most prizes there may be. Drawn by the shared code, so one game is enough */
  const shows = () =>
    Promise.all([
      show('stop', 1440, 900, false, 10),
      show('stop', 1440, 900, false, 10, 1),
      show('stop', 1440, 900, false, 5, 1),
      show('stop', 1440, 900, false, 7, 3),
      show('stop', 360, 640, true, 10, 1),
      show('stop', 360, 640, true, 7, 3),
    ]);
  if (!part || part === 'trial') await Promise.all([trial(), shows()]);
  for (const g of GAMES) if (!part || part === g) await one(g);
  assert.deepEqual(errors, []);
  assert.deepEqual(asked, []);
  await browser.close();
  console.log('All good.');
})().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
