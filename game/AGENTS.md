# Lucky draw: guide for AI agents

Read the root `AGENTS.md` first. `README.md` here is for the people who run the party.

A party is a list of rounds. Each round has prizes and one game. The game puts everyone in order, best first, and the shared code gives out the prizes and handles absent winners.

## Map

One game, everything it owns, in `games/<name>/`: `rules.js`, `words.js`, `view.js`, `style.css`, `test.js`, `play.js`. The contract is in `docs/new-game.md`.

Shared code. It must not name a game, and a test checks that:

| File | Holds |
|---|---|
| `js/games.js` | The registry: `Games.rules`, `Games.views` |
| `js/engine.js` | Rounds, guests, prizes, winners. No DOM and no clock, so the server runs this very file |
| `js/screen.js`, `css/screen.css` | The big screen, a picture of 1920 x 1080 |
| `js/solo.js`, `css/solo.css` | A guest's phone, with or without a big screen |
| `js/host.js`, `css/host.css` | The host's desk |
| `js/setup.js` | The host's Set up page |
| `js/lists.js`, `js/xlsx.js` | Guests and prizes as lines of text and as two Excel sheets, and the Excel file itself |
| `js/checkin.js`, `css/checkin.css` | The page for the people at the door |
| `js/text.js` | Shared words, `[English, Thai]` |
| `js/cast.js` | The characters and who gets which. Read `CAST.md` before drawing |
| `js/presenter.js` | The goat who speaks for the show. Who it is and when it may come: `CAST.md` |
| `js/fx.js` | Paper bits and sound |
| `js/main.js`, `js/coach.js`, `js/sample.js` | Only the trial: the page, the tips while practising, the made-up guests and evening |
| `css/game.css` | Colours, the trial's page, and shared pieces of the big screen |
| `js/live.js` | Only the real party: signing in, what comes from the server and goes to it |
| `js/line.js` | Only the real party: the line to the server. When it is dead, a new one, and presses that are never lost. No DOM and no timers, so tests give it a made-up clock |
| `js/whole.js` | Only the real party: loads the page again when one of its files did not arrive |
| `server/worker.js`, `wrangler.jsonc`, `.assetsignore`, `_headers` | The server: one Durable Object holds the party. `.assetsignore` lists what is served, `_headers` how long a phone keeps it |

Pages: `index.html` is the trial. `play.html`, `host.html`, `screen.html` and `checkin.html` are the real party. The game tags between the marks on each page are written by `node game/tools/games.js`.

## How data flows

`act(state, action)` changes the state and `tick(state, ms)` moves time. Nobody else gets the state. They get:

| Function | For |
|---|---|
| `view` | the big screen |
| `show` | the stage on every phone when there is no big screen, cut from `view` |
| `mine` | one phone: only its own guest |
| `desk` | the host |
| `door`, in `server/worker.js` | the check-in page: guests and their codes, nothing about the draw |

Phases: `lobby`, then for each round `intro`, the game's own phases, `winners`, `settled`, and at last `end`. `winners` is a show in parts, the same for every game, and `v.at` says which: `who`, `host`, then `ask` and `open` for each kind of prize (`turnTo` in `js/engine.js`). Five of the same prize are one turn. `v.turn` is the prize and how many get it, and who they are only in `open`. `v.same` means everyone gets the same, and then there is no `ask`. `v.winners` is in the order of the guests' numbers, because the saved order tells who is next.

A demonstration (`s.g.demo`, `v.demo`) is the whole round, prizes and all, with the dummy prizes (`s.dummy`), between two `intro`s of the same round. `demo: true` on a round puts one in front of it by itself, and the host may start another from the real `intro`. It sets nobody's `won`, so its winners still play. Use `need(s)` for the number of prizes, never `round.prizes`.

A phone has one of four shapes: `full` (the whole display is the button), `act` (one large button), `hero` (about this guest), `watch` (about everyone).

## Rules that must hold

- A result is settled and saved before anything about it shows. `view`, `show`, `mine` and `desk` never hint at one. Tests check this.
- The host cannot see a result early or choose a winner. Whoever writes the closest guess question knows its answer and must not play that round. Drawing again for an absent winner is written in the history.
- A guest wins at most once.
- **The board plays only for a guest without a phone.** Whoever has one and presses nothing in time gives up the round, also when the signal was lost. The one exception: in Sell at the top, whoever still holds the share and is connected gets the closing price. `Engine.byBoard`, `Engine.lost` and `Engine.giveUp` say who is who.
- A phone can act only for its own guest. With a big screen it is sent nothing about others.
- A slow signal costs nobody anything: send what the phone was showing, not when the server heard it. A phone that drops may be back at any moment before the time is up, and what was pressed meanwhile counts. The host is told who is lost, and can add time, hold the game, or let the board play for a guest whose phone is dead.
- Erasing needs `RESET` typed.
- What a robot of a rehearsal sends says `robot`, and the server refuses it as soon as one guest is real.
- Staff numbers and departments go to the host and the door only, never to a phone or the big screen. Tests check this. A guest may type a staff number: the server answers with the name and the code, and only when that guest is checked in (`typed` in `server/worker.js`). The phone joins with the code after a yes. The QR code holds the code, never the staff number.
- Every page starts in Thai, whatever the browser asks for. The button changes it, and the page remembers.
- An Excel file is read in the browser. It is never sent, and no Excel file is in the repository: the example is made by `js/lists.js`.
- No network requests in the trial, and it opens from `file://`: classic scripts, no modules, own fonts.
- Raise `VERSION` in `js/engine.js` when the saved state changes shape. A running party then starts its draw over, with guests, codes and check-ins kept, so never merge such a change on the day.

## The line to the server

Venue wifi drops people without a word: the browser still says the line is open. Before this was built, a phone needed 28 seconds to notice, and the press was lost.

- **A dead line is found by asking.** After 2 seconds of silence while a game runs, 5 at rest, `js/line.js` sends `ping`. No answer within four times the usual time opens a second line next to the first, and whichever speaks first is the line. So a wrong guess costs nothing on a slow network. Cloudflare answers `ping` by itself, without waking the server.
- **A press counts once, never twice, and is not lost.** Each has a number `n`. The page keeps it until the server says `{"ok":n}` and sends it again on a new line. The server saves the last number of each page together with the party, so this also holds when the server starts again. A phone keeps a press for a minute, longer than any question is open. The desk and the check-in page keep theirs for two minutes, except what moves the show: ten seconds.
- **A late press never lands on another question.** Everything a phone sends carries the `turn` it was looking at, and the server refuses it when the scene has changed.
- **One line opens at a time.** A browser lets a second one wait while the first is still opening, so `js/line.js` closes a stuck one before it tries again. Measured: without this a phone needed 16 seconds after the signal was back.
- **A press counts with what was on the phone when it was made**: the price in Sell at the top, the time in Stop the clock. It counts too when it arrives while the host holds the game, because the host holds it for that phone.
- **A press shows at once.** `phone.hope` says what it will change. The server's answer then takes its place, or takes it back.
- **The server lets go of every page that is silent for 75 seconds.** It looks when a page joins, when the host goes on, and every 10 seconds while a game runs. Whatever stands in for a page in a test must therefore send `ping` too.
- **A phone is told what changed, not everything again.** A scene and a line begin with a whole message. After that come pieces, made by `changes` and put together by `whole`, both in `js/line.js`. No game has to know: a field of the view that stays the same costs nothing, and of a list that grows only its end is sent. The time that is left goes along only when the clock of the phone would be wrong, or after 5 seconds (`timed`). The desk, the big screen and the door get `by`, and a phone the names in `called`: made by `differ`, which looks inside lists and objects, and put together by the same `whole`. What did not change stays the same object, so a page must never write into what it was told. A page that does not say `parts: 2` in its hello, such as one from before an update, gets whole messages. In Sell, with no big screen, this took all 80 phones together from 16 MB a round to 1.3 MB.
- **How many have pressed is told twice a second** while time runs (`acted` in `push`), and at once when it stands still.
- **After three minutes of refusals a phone asks every 15 seconds, not every 3**, because 80 phones asking all evening would use up Cloudflare's free day. A tap (`touch`) asks at once, but never closes a line that is being opened: on slow wifi a guest who kept tapping would never get in.
- **Who came or went is told 0.2 seconds later**, once for everybody (`soon` in `server/worker.js`), because after a break of the wifi the whole room joins in one moment.
- **Waiting times belong in `js/line.js` only**, at its top. Do not add a second reconnect somewhere else.

`node tools/test.js line` runs `tests/line.test.js` (the rules, made-up clock), `tests/server.test.js` (the server's side), `tests/chaos.test.js` (whole evenings where lines die, phones sleep and the server starts again) and `tests/weak.js` (a real page on a line that is slow or dies). Measured with 80 phones, the server is busy about 1% of the time, so there is nothing to win there.

## Smooth on every phone

Guests bring what they have, so the slowest phone in the room sets the pace. The floor is iOS 15 and Chrome 88.

- **Nothing newer than the floor in the files of `play.html`.** A test looks for the usual ones. No `:has()`: use a class, or `data-has` on `.solo`, which `js/solo.js` fills from its list `PARTS`. No bare `cqw`, `cqh`: use `var(--cw)`, `var(--ch)`. Write `vh` before `dvh`, and `transform`, not `translate` alone.
- **Write to the page only when something changed.** `kit.put`, `kit.text` and `hidden` compare first. Setting the same value again still costs a look at the whole page.
- **Let the browser move things.** Animate `transform` and `opacity` only. For sizes that change use `kit.slide`.
- **At rest a phone does nothing.** It draws on a message, twice a second while time runs, and for as long as `phone.lasts` says. A loop of your own must stop once there is nothing to see.
- **A character is drawn into the page the first time it is used**, by `Cast.use`. Do not put all of them in.
- **While time runs the server tells everyone together**, five times a second. Only the phone that pressed is answered at once.

`node game/tests/perf.js [phone,screen,host] [games] [folder of another copy of game/]` plays a round to a slowed-down browser and prints the work for each second. Run it before and after, on the same machine with nothing else running. Compare the ALL line and the longest task.

## Look

Cut paper: flat sheets, slanted cuts, one large character.

- Each colour has a job. Yellow is you: still in, a winner, or the button to press. Black is out, and the panel behind small text. Red, sky and pink are the ground of a game, the same on the phone and the big screen.
- Words on a phone come in five sizes, 15, 18, 24, 34 and 60, set at the top of `css/solo.css` as `--t1` to `--t5`. Only the one thing that matters in that moment is larger. `--u` is one pixel of a 390 x 620 phone.
- Mitr is for the game, with digits from Kanit because Mitr's zero has a stroke through it. IBM Plex Sans Thai is for the host.
- The guest's page is for phones only. The host's desk is for a computer first and works on a phone.

## Test

`node tools/test.js <game>` for one game, `trial` for the page around it, `rules` for a quick check, `online` after a change to the server, `engine.js` or `live.js`. All from the root.

These run on this machine. `tests/robots.js` plays on the real server with a clock on every press, alone or together with people: `docs/rehearsal.md`. `tests/online.js` never does, because it erases the server first.
