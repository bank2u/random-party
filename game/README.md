# Lucky draw

A party lucky draw that guests play on their phones. There are two ways to run it, on the same rules and the same views.

- **The trial.** Open `index.html`: the big screen, one phone and the host's desk on one page, with 78 made-up guests. Nothing goes online.
- **The real party.** A small server on Cloudflare (the free plan is enough) and one page per role:

| Page | For |
|---|---|
| `/play` | Guests, on their own phones. They get in with the QR code or the code from the desk |
| `/host` | The host and the check-in desk. Several people may have it open. Needs the host password |
| `/screen` | The projector. Needs the host password. A clicker or the right arrow goes on |

Four games are open to a real party: Odd ones in, Sell at the top, Push the chart and Closest guess. The list is `LIVE` in `js/engine.js`. The other four are drafts. They stay in the code and can be tried by opening `index.html#drafts`.

## With or without a big screen

The host chooses under Set up, and can switch at any moment at the desk. If the projector fails in the middle of a round, tick No big screen and the party goes on.

- **Big screen.** Everyone watches the projector. Phones are only the buttons.
- **Phones only.** Every phone is the button and the stage. This is how it is designed:
  - The top is the stage: the same moment for everyone, one idea at a time. The bottom is "you": your character, how you stand and your button, always in the same place under the thumb.
  - The colour of the whole phone is the show. Yellow means still in, black means out, and in Push the chart it is the traffic light or your team. Phones held up in the air take the place of the big screen.
  - Results come with a drum roll on every phone at once. Both sides count up at one speed, and the smaller one stops first.
  - Only a guest's own moments make a sound or shake the phone, so the phones that ring are the winners'.
  - The host is the voice of the show. The desk says what to read aloud at each step, and works on a phone too.
  - A guest with no phone sees nothing in this mode. Seat them with someone who has one; the board plays for them as before.
  - Every phone is sent the names of the guests, as the big screen would show them. It is still sent nothing that is settled but not shown.
  - The drafts have no scenes for phones only.

## Put the real party online

1. Make a free account at Cloudflare. Under Workers, make a new application by importing this repository.
2. Name it `lucky-draw`, set the root directory to `game`, leave the build command empty and the deploy command as `npx wrangler deploy`. Every merge to `main` then goes live by itself.
3. In the application's settings, under Variables and Secrets, add a **secret** named `HOST_KEY`. It is the host password: make it long, and keep it out of this public repository. Until it is set nobody can sign in.
4. Open `/host` on the address that Cloudflare gives.

## At the party

1. **Before.** Under Set up, paste the guests' names, one per line, choose the rounds and paste the prizes. Rehearse with made-up names, then choose Start the draw over.
2. **Check-in.** Tap a name, then Here. A QR code opens. It closes by itself once the guest's phone is in. A guest without a phone still plays: the board picks for them.
3. **Playing.** Open `/screen` on the projector and click once for sound and full screen. The large button at the desk moves the show on.
4. **After.** Download the winners, then Erase everything, which removes the names from the server.

The guest list and prizes can change only before the first round. One guest can always be added at the desk. Start the draw over and Erase everything need `RESET` typed.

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

Musical chairs is agreed as a reserve and is not built. Games are chosen round by round at the host's desk.

## Look

Cut paper: flat sheets, slanted cuts, one large character. The guest's page is for phones only. The host's desk is for a computer first and works on a phone.

- Each colour has a job. Yellow is you: still in, a winner, or the button to press. Black is out, and the panel behind small text. Red, sky, green and pink are the ground of a game, the same on the phone and the big screen (`ground` in `js/screen.js`).
- Bright green and deep red are only the traffic light in Push the chart.
- Words on a phone come in five sizes, 15, 18, 24, 34 and 60, set at the top of `css/solo.css`. Only the one thing that matters in that moment is larger.
- Mitr is for the game, with digits from Kanit because Mitr's zero has a stroke through it. IBM Plex Sans Thai is for the host.
- At the desk, Space goes on, P pauses and T adds 10 seconds. The phone in the middle shows what the selected guest sees.

## Files

| File | Holds |
|---|---|
| `js/engine.js` | The rules. Plain JSON state, no DOM, no clock. The server runs this very file. `view` is for the big screen, `show` for the stage on every phone, `mine` for one phone, `desk` for the host |
| `js/text.js` | All words in English and Thai, and the questions |
| `js/cast.js` | The characters and who gets which. Read `CAST.md` before drawing |
| `js/sample.js` | Made-up guests and prizes, and how the made-up guests play |
| `js/screen.js`, `js/host.js` | The big screen and the host's desk |
| `js/solo.js` | A guest's phone, with or without a big screen. Each moment has one of four shapes: `full` (the whole display is the button), `act` (one large button), `hero` (about this guest), `watch` (about everyone) |
| `css/game.css`, `css/screen.css`, `css/solo.css`, `css/host.css` | Colours, the trial and the drafts; the big screen; a guest's phone; the host's desk |
| `js/phone.js` | The phone of the draft games, in the trial only |
| `js/fx.js` | Paper bits and sound |
| `js/coach.js` | Trying one game: says what to do now and why you won or lost |
| `js/main.js` | The trial: holds the state, runs the clock, saves to localStorage under `lucky-draw-trial-v1` |
| `play.html`, `host.html`, `screen.html` | The pages of the real party |
| `js/live.js` | Those pages' line to the server: signing in, joining again after a lost signal, taps |
| `js/setup.js` | The host's Set up page |
| `js/qrcode.js` | QR codes. From qrcode-generator by Kazuhiko Arase, MIT licence, unchanged |
| `server/worker.js` | The server. One Durable Object holds the party, saves it and decides everything |
| `wrangler.jsonc`, `.assetsignore` | How Cloudflare runs it, and which files it serves |

## Rules that must hold

- A result is settled and saved before anything about it shows. The balloon's moment is set when it starts to grow.
- `Engine.view` is all the big screen and phones may know. It never hints at a saved result. A test checks this.
- The host cannot see a result early or choose a winner, except that whoever writes the closest guess question knows its answer and must not play that round. Drawing again for an absent winner is written in the history.
- A guest wins at most once. Whoever has no phone, or lost the signal, is played by the board. So is a late pick or guess in the other games; a missing guess is copied from near someone else's. In the balloon a late guest gives up the round, and is drawn only if prizes would be left over.

- A phone can act only for its own guest. With a big screen it is sent nothing about others. The desk is not sent anything that is settled but not yet shown. `tests/online.js` checks both.
- A slow signal costs nobody a slip: a tap says which light the phone was showing, and is judged by that. A phone that drops has 5 seconds to come back before the board plays for it, and joins again whenever it returns.
- Raise `VERSION` in `js/engine.js` when the saved state changes shape. A running party then starts its draw over, with guests, codes and check-ins kept, so never merge such a change on the day.

## Test

```bash
node --test game/tests/engine.test.js
```

```bash
node game/tests/browser.js
```

The browser test takes a folder for pictures, or `-`, and then `1`, `2` or `3` to run only one part. Part 3 is the party with no big screen.

The real party needs its server running first. The password is only for this computer, in a file git ignores:

```bash
cd game && echo HOST_KEY=test-key > .dev.vars && npx wrangler dev --port 8799
```

Then 70 simulated phones, the desk and the big screen play a whole party, which takes about three minutes:

```bash
node game/tests/online.js http://127.0.0.1:8799 test-key
```

Add `- minority,sell,rush,guess phones` to play it with no big screen.

## Not tested yet

Real phones on the venue's network, sound and shaking on many phones at once (an iPhone does not shake for a web page), a real projector and its sound, a clicker, Safari and Firefox. Rehearse with a few phones at the venue. If the internet fails there, the real party cannot be played.
