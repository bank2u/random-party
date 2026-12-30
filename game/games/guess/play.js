/* How the browser tests play this game. Not served. What each part is for: docs/new-game.md */
const guess = {
  async press(phone) {
    for (const k of [5, 0, 0]) await phone.locator(`[data-k="${k}"]`).click();
    await phone.locator('.go2').click();
  },
  did: (g) => !!g.guess[1] && g.guess[1].n === 500,
};

/* the trial, by one guest, from the first word to the result, with a real keyboard */
const practise =
  (width, height, name) =>
  async ({ open, press, choose, skip, phase, assert, shot }) => {
    const p = await open(width, height);
    await press(p, '#lang');
    const main = async () => {
      await p.click('#coach .main');
      await p.waitForTimeout(150);
    };
    await choose(p, 'guess');
    await main();
    assert.equal(await p.locator('#coach .main').count(), 0);
    await p.click('#pad input');
    await p.keyboard.type('5');
    await skip(p, 1500);
    await p.waitForTimeout(250);
    await p.keyboard.type('00');
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => Trial.state.g.guess[1].n), 500, 'typing survives a redraw');
    await skip(p, 9000);
    await main();
    await main();
    await skip(p, 11500);
    await p.waitForTimeout(300);
    assert.equal(await phase(p), 'answer');
    assert.equal(await p.locator('.rolling strong').textContent(), '512');
    await shot(p, `try-${name}-answer`);
    await main();
    assert.equal(await phase(p), 'winners');
  };

module.exports = {
  wait: { guess: 12000, roll: 4000 },
  hand: { guess, locked: {}, answer: {} },
  online: (v, m) =>
    v.phase === 'guess' &&
    m.pool && { after: [300, 3300], a: () => ({ type: 'guess', n: Math.floor(100 + Math.random() * 900) }) },
  extra: [practise(1440, 900, 'laptop'), practise(390, 844, 'mobile')],
};
