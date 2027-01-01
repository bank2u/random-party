/* How the browser tests play this game. Not served. What each part is for: docs/new-game.md */
const run = {
  press: (phone) => phone.locator('[data-halt]:enabled').click(),
  did: (g) => !!g.pressed[1],
};

/* the clock can be read for 3 seconds, then it hides, and the phone sends its own time */
const watch = async ({ open, press, choose, skip, phase, assert, shot }) => {
  const p = await open(390, 844);
  await choose(p, 'stop');
  await p.click('#coach .main');
  assert.equal(await phase(p), 'ready');
  assert.ok(await p.locator('#pad .soon').isVisible());
  assert.equal(await p.locator('#pad .halt').count(), 0, 'nothing to press while it counts down');
  await skip(p, 3000);
  await p.waitForTimeout(700);
  const clock = async () => p.locator('#pad .watch2').textContent();
  assert.match(await clock(), /^\d\.\d{3}$/);
  await shot(p, 'try-mobile-stop');
  await p.click('#menu');
  await p.keyboard.press('Escape');
  await skip(p, 4000);
  await p.waitForTimeout(300);
  assert.equal(await clock(), '?.???');
  const before = await p.evaluate(() => Trial.state.t - Trial.state.g.runAt);
  await p.click('#pad .halt');
  const ms = await p.evaluate(() => Trial.state.g.stops[1]);
  assert.ok(ms > before - 300 && ms < before + 1500, `${ms} is not about ${before}`);
  assert.equal(await p.locator('#pad .halt').count(), 0, 'one press only');
};

/* the big screen is opened again while the lights go out */
const reload = async ({ open, choose, assert }) => {
  const p = await open(1440, 900);
  await choose(p, 'stop');
  const errors = await p.evaluate(() => {
    const s = Trial.state,
      wrong = [];
    for (let i = 0; i < 1500 && s.phase !== 'times'; i++) {
      if (s.phase === 'locked' || s.phase === 'intro') Engine.act(s, { type: 'next' }, Math.random);
      Engine.tick(s, 100, Math.random);
      Sample.play(s, (a) => Engine.act(s, a, Math.random), 1); // they press, or the end is too short
    }
    for (const ms of [0, 3500, 1200]) {
      Engine.tick(s, ms, Math.random);
      Screen.reset();
      try {
        Screen.render(Engine.view(s));
      } catch (e) {
        wrong.push(e.message);
      }
    }
    return [s.phase, ...wrong];
  });
  assert.deepEqual(errors, ['times']);
};

/* time is up: the presenter says that the winners come, and nothing happens until the host presses */
const announced = async ({ open, choose, phase, assert }) => {
  const p = await open(1440, 900);
  await choose(p, 'stop');
  const to = (phase) =>
    p.evaluate((phase) => {
      for (let i = 0; i < 1500 && Trial.state.phase !== phase; i++) {
        const s = Trial.state;
        if (s.phase === 'intro') Engine.act(s, { type: 'next' }, Math.random);
        Engine.tick(s, 100, Math.random);
        Sample.play(s, (a) => Engine.act(s, a, Math.random), 1);
        if (s.phase === phase) Trial.state = s; // draw it
      }
    }, phase);
  const there = (q) => p.locator(q).count();
  await to('run');
  assert.equal(await there('#screen .presents'), 0, 'not while they play');
  await to('locked');
  await p.waitForFunction(() => document.querySelector('#screen .presents'));
  assert.match(await p.locator('#screen .says').textContent(), /เตรียมประกาศผู้ชนะ/);
  assert.equal(await there('#pad .presenter'), 0, 'with a big screen, that is where everyone looks');
  await p.evaluate(() => Engine.tick(Trial.state, 60000, Math.random));
  assert.equal(await phase(p), 'locked', 'it waits for the host');
  await p.evaluate(() => Trial.act({ type: 'next' }));
  assert.equal(await phase(p), 'times');
};

module.exports = {
  wait: { times: 20000 },
  look: { times: 4600 }, // in the middle: the first lights are out
  hand: { ready: {}, run, locked: {}, times: {} },
  online: (v, m) => v.phase === 'run' && m.pool && { after: [5000, 14000], a: () => ({ type: 'stop' }) },
  extra: [watch, reload, announced],
};
