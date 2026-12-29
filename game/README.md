# Lucky draw

A party lucky draw that guests play on their phones. This is a trial: the big screen, one phone and the host's desk on one page, with 78 made-up guests, 70 of them checked in. Nothing goes online. Open `index.html`.

## The games

- **Odd ones in.** Two choices. The smaller side stays in. Once no more than twice the number of prizes are left, the lights go out one by one until the winners remain. If everyone agrees, nobody is out. If the smaller side has fewer guests than prizes, all of it wins and the rest are drawn from the side that just went out.
- **Hold on.** Hold the button while the balloon grows. The last to let go before it pops win. Everyone gets 10 seconds to start holding. Whoever has a working phone and is not holding by then gives up the round; the balloon waits for nobody. It never pops in the first 10 seconds, and the big screen says so. Its size and colour follow time alone, so they never hint at the moment.
- **Bull or bear.** Guess whether a made-up share ends green or red. The chart runs for 12 seconds. Wrong is out. It is a fair coin, settled when picks lock, and the chart turns to it only on its last leg.
- **Sell at the top.** One share each, one sale, 40 seconds. The highest prices win, the earlier sale on a tie. Whoever has not sold gets the closing price. It could take the place of the balloon.
- **Full lift.** Four lifts, crowds hidden. The fullest fails first and the emptiest goes up. Close to the doors, but it is wits, not luck.
- **Closest guess.** One question, answered with a number. The closest win, the earlier guess on a tie. The host writes the question and answer under Prizes until the question is shown. The answer in the trial is made up. Meant for the last round.
- **Push the chart.** Up to four teams for 45 seconds. Tap on green, stop on red. Amber comes before red, and sometimes turns back to green. Five taps a second count; one slip on red costs the team 40 taps, once per red, and the first half second of red is forgiven. The last 10 seconds count double. Scores are per person. In the winning team the fewest slips come first, but whoever tapped less than half the team's average comes last. By tapping alone the top two teams end about 2% apart in simulation; with these numbers it is about 9%, and the leader with 10 seconds left still loses one time in three.
- **Pick a door.** Four doors, live counts, minds may change. Doors shut one at a time and each is equally likely to be the last. Then the lights go out until the winners remain.

After a round winners may keep the prize or give it back for a bigger one. Not in the last round. A prize given back goes to the next guest in the saved order.

Musical chairs is agreed as a reserve and is not built. Push the chart takes the place of the team race.

The newer five are drafts. All games are kept and chosen round by round at the host's desk.

## Files

| File | Holds |
|---|---|
| `js/engine.js` | The rules. Plain JSON state, no DOM, no clock. Meant to move to a server as it is |
| `js/text.js` | All words in English and Thai, and the questions |
| `js/cast.js` | The characters and who gets which. Read `CAST.md` before drawing |
| `js/sample.js` | Made-up guests and prizes, and how the made-up guests play |
| `js/screen.js`, `js/phone.js`, `js/host.js` | The three views |
| `js/fx.js` | Paper bits and sound |
| `js/coach.js` | Trying one game: says what to do now and why you won or lost |
| `js/main.js` | Holds the state, runs the clock, saves to localStorage under `lucky-draw-trial-v1` |

## Rules that must hold

- A result is settled and saved before anything about it shows. The balloon's moment is set when it starts to grow.
- `Engine.view` is all the big screen and phones may know. It never hints at a saved result. A test checks this.
- The host cannot see a result early or choose a winner, except that whoever writes the closest guess question knows its answer and must not play that round. Drawing again for an absent winner is written in the history.
- A guest wins at most once. Whoever has no phone, or lost the signal, is played by the board. So is a late pick or guess in the other games; a missing guess is copied from near someone else's. In the balloon a late guest gives up the round, and is drawn only if prizes would be left over.

## Test

```bash
node --test game/tests/engine.test.js
```

```bash
node game/tests/browser.js
```
