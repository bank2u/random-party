/* How the browser tests play this game. Not served. What each part is for: docs/new-game.md */
const run = {
  press: (phone) => phone.locator('[data-halt]:enabled').click(),
  did: (g) => !!g.pressed[1],
};

/* the clock can be read for 3 seconds, then it hides, and the phone sends its own time */
const watch = async ({ open, press, choose, skip, phase, assert, shot }) => {
  const p = await open(390, 844);
  await press(p, '#lang');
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

module.exports = {
  wait: { misses: 6000 },
  hand: { ready: {}, run, locked: {}, misses: {} },
  online: (v, m) => v.phase === 'run' && m.pool && { after: [5000, 14000], a: () => ({ type: 'stop' }) },
  extra: [watch],
};
