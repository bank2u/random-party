/* How the browser tests play this game. Not served. What each part is for: docs/new-game.md */
const trade = {
  late: true, // let the price move first
  press: (phone) => phone.locator('[data-a=sell]').click(),
  did: (g) => !!g.sold[1],
};

/* the trial, by one guest, from the first word to the result: once by hand, and once sold by the bell */
const practise =
  (width, height, name) =>
  async ({ open, press, choose, skip, phase, assert, shot }) => {
    const p = await open(width, height);
    const main = async () => {
      await p.click('#coach .main');
      await p.waitForTimeout(150);
    };
    await choose(p, 'sell');
    await main();
    await skip(p, 5100);
    assert.equal(await phase(p), 'trade');
    await skip(p, 9000);
    await shot(p, `try-${name}-sell`);
    await p.click('[data-a=sell]');
    assert.ok(await p.evaluate(() => Trial.state.g.sold[1]));
    assert.equal(await p.locator('[data-a=sell]').count(), 0, 'one sale only');
    await skip(p, 31500);
    assert.equal(await phase(p), 'closed');
    assert.equal(await p.locator('#coach .main').count(), 0, 'first the names');
    await skip(p, 9500);
    assert.equal(await phase(p), 'winners');
    await skip(p, 3100);
    await main(); // the presenter waits for it
    await p.click('[data-c=again]');
    await main();
    await skip(p, 45200);
    assert.equal(await phase(p), 'closed', 'the bell sells for you');
    assert.ok(await p.evaluate(() => Trial.state.g.sold[1]));
  };

module.exports = {
  wait: { trade: 9000 },
  hand: { trade, closed: {} },
  online: (v) =>
    v.phase === 'trade' && {
      after: [4000, 44000],
      a: (m, v) => ({ type: 'sell', beat: v ? v.chart.length - 1 : m.v.beat }),
    },
  extra: [practise(1440, 900, 'laptop'), practise(390, 844, 'mobile')],
};
