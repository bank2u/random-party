/* How the browser tests play this game. Not served. What each part is for: docs/new-game.md */
const pick = {
  press: (phone) => phone.locator('[data-c="1"]').click(),
  did: (g) => g.picks[1] === 1,
};

/* every question fits its box, on the big screen and on a phone, in both languages */
const questions =
  (width, height) =>
  async ({ open, press, assert }) => {
    const p = await open(width, height);
    for (const lang of ['en', 'th']) {
      const bad = await p.evaluate(() => {
        const out = [],
          s = Engine.create(Sample.make());
        s.rounds[0].game = 'minority';
        Trial.state = s;
        Trial.act({ type: 'next' });
        Trial.act({ type: 'next' });
        if (s.g.q !== 0) out.push('the opener is not first');
        const check = (q) => {
          for (const b of document.querySelectorAll('.side b,.scene h1,#pad .half b,#pad h2')) {
            if (!b.getClientRects().length) continue;
            const g = document.createRange();
            g.selectNodeContents(b);
            const t = (b.matches('.num') ? b : g).getBoundingClientRect(),
              box = b.closest('.side') || b.closest('.half') || b.closest('.screen') || b.closest('#pad'),
              o = box.getBoundingClientRect();
            if (t.left < o.left - 1 || t.right > o.right + 1 || t.top < o.top - 1 || t.bottom > o.bottom + 1)
              out.push(q + ': ' + b.textContent);
          }
        };
        for (let q = 0; q < Text.questions.length; q++) {
          const c = JSON.parse(JSON.stringify(s));
          c.g.q = q;
          Trial.state = c;
          check(q);
          Trial.act({ type: 'pick', id: 1, choice: 1 });
          Engine.tick(c, 20000, Math.random);
          if (c.phase !== 'reveal') out.push('the time is up, and nothing shows');
          Trial.state = c;
          check(q);
        }
        return out;
      });
      assert.deepEqual(bad, [], lang + ': ' + bad.slice(0, 6));
      await p.evaluate(() => {
        Trial.state = Engine.create(Sample.make());
      });
      await press(p, '#lang');
    }
  };

/* lights out: everyone still in has a place on a small phone, from 8 people to 14.
   The phone of someone who is out says more at the bottom, so it has less room for them */
const lit =
  (width, height) =>
  async ({ open, phase, assert }) => {
    const p = await open(width, height, { reducedMotion: 'reduce' });
    for (const mine of [true, false])
      for (let n = 8; n <= 14; n++) {
        await p.evaluate(
          ([n, mine]) => {
            const s = Engine.create(Sample.make()),
              go = () => Engine.act(s, { type: 'next' }, Math.random),
              stays = (i) => (mine ? i < n : i > 0 && i <= n); // the phone here is that of the first guest
            s.rounds[0].game = 'minority';
            s.phones = true;
            go();
            go();
            s.g.alive.forEach((id, i) => Engine.act(s, { type: 'pick', id, choice: stays(i) ? 0 : 1 }, Math.random));
            Engine.tick(s, 20000, Math.random);
            go();
            s.g.q = n % 12;
            Trial.state = s;
          },
          [n, mine],
        );
        await p.waitForTimeout(200);
        assert.equal(await phase(p), 'cut');
        const [over, still] = await p.evaluate(() => {
          const e = document.querySelector('.one .stage');
          return [e.scrollHeight - e.clientHeight, !!e.querySelector('.mine')];
        });
        assert.equal(still, mine);
        assert.ok(over <= 1, `${n} people do not fit ${width} on the phone of someone ${mine ? 'still in' : 'out'}`);
      }
    await p.context().close();
  };

/* the smaller side has fewer people than there are prizes: both sides are told what happens to them, and it fits */
const few = async ({ open, press, phase, assert }) => {
  const p = await open(390, 844, { reducedMotion: 'reduce' });
  for (const lang of ['en', 'th']) {
    for (const [phones, small, mine, key] of [
      [true, 4, true, 'youWin'],
      [true, 4, false, 'minority_phone_spareForYou'],
      [true, 7, false, 'outThisRound'],
      [false, 4, true, 'minority_screen_spareHere'],
    ]) {
      const words = await p.evaluate(
        ([phones, small, mine, key]) => {
          const s = Engine.create(Sample.make()),
            go = () => Engine.act(s, { type: 'next' }, Math.random),
            less = (i) => (mine ? i < small : i > 0 && i <= small);
          s.rounds[0] = { ...s.rounds[0], game: 'minority', prizes: Array(7).fill('Cup|แก้ว') };
          s.phones = phones;
          go();
          go();
          s.g.alive.forEach((id, i) => Engine.act(s, { type: 'pick', id, choice: less(i) ? 0 : 1 }, Math.random));
          Engine.tick(s, 20000, Math.random);
          Trial.state = s;
          return Text.t(key, 7 - small);
        },
        [phones, small, mine, key],
      );
      await p.waitForTimeout(400); // for the drawing: with reduced motion nothing slides
      assert.equal(await phase(p), 'reveal');
      const [said, over] = await p.evaluate((phones) => {
        const e = document.querySelector(phones ? '.one' : '#screen'),
          s = document.querySelector('.one .stage');
        return [e.textContent, phones ? s.scrollHeight - s.clientHeight : 0];
      }, phones);
      assert.ok(said.includes(words), `${lang}, ${small} people: "${words}" is not in "${said}"`);
      assert.ok(over <= 1, `${lang}, ${small} people: ${over} too tall`);
    }
    await press(p, '#lang');
  }
  await p.context().close();
};

module.exports = {
  wait: { pick: 9000, cut: 2500 },
  still: { reveal: 2100 },
  hand: { pick, reveal: {} },
  online: (v) =>
    v.phase === 'pick' &&
    v.alive.length && { after: [200, 3200], a: () => ({ type: 'pick', choice: Math.random() < 0.5 ? 0 : 1 }) },
  extra: [questions(1440, 900), questions(390, 844), lit(360, 640), lit(390, 844), few],
};
