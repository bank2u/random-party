/* Everything that runs without a browser, and a small party to try it on. */
const path = require('path');
for (const f of ['games', 'engine', 'text', 'sample', 'lists']) require(`../js/${f}.js`);
for (const g of require('../games/order.json'))
  for (const f of ['rules', 'words', 'view']) require(path.join('../games', g, f + '.js'));
const E = globalThis.Engine;

/* the same "random" numbers every time */
const seeded = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/* party(70, ['sell', 'guess'], [7, 4]): 70 guests, some without a phone, two rounds with 7 and 4 prizes */
const party = (people, games, sizes, more) =>
  E.create({
    quiz: { ask: 'How many?', unit: 'years', answer: 987654 },
    guests: Array.from({ length: people }, (_, i) => ({ name: 'P' + i, phone: i % 11 === 0 ? 'none' : 'on' })),
    rounds: games.map((game, r) => ({
      game,
      slow: r >= 3,
      prizes: Array.from({ length: sizes[r] }, (_, i) => `r${r}p${i}`),
    })),
    ...more,
  });
const next = (s, rng) => E.act(s, { type: 'next' }, rng);
/* opens the first round and its game */
const start = (s, rng) => next(s, rng) && next(s, rng);
/* Plays until `until` is true, or to the end. The guests move like the made-up ones of the trial, and the host presses on. */
function play(s, rng, each, until = () => false) {
  for (let i = 0; i < 20000 && s.phase !== 'end' && !until(s); i++) {
    globalThis.Sample.play(s, (a) => E.act(s, a, rng), 0, rng);
    const was = s.phase;
    E.tick(s, 250, rng);
    if (was === s.phase && !(s.g && s.g.endsAt)) next(s, rng);
    if (each) each(s);
  }
}
module.exports = { E, seeded, party, next, start, play };
