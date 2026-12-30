# Lucky draw: guide for AI agents

Read the root `AGENTS.md` first. `README.md` here is for the people who run the party.

A party is a list of rounds. Each round has prizes and one game. The game puts everyone in order, best first, and the shared code gives out the prizes, asks keep or risk, and handles absent winners.

## Map

One game, everything it owns, in `games/<name>/`: `rules.js`, `words.js`, `view.js`, `style.css`, `test.js`, `play.js`. The contract is in `docs/new-game.md`.

Shared code. It must not name a game, and a test checks that:

| File | Holds |
|---|---|
| `js/games.js` | The registry: `Games.rules`, `Games.views` |
| `js/engine.js` | Rounds, guests, prizes, winners, keep or risk. No DOM and no clock, so the server runs this very file |
| `js/screen.js`, `css/screen.css` | The big screen, a picture of 1920 x 1080 |
| `js/solo.js`, `css/solo.css` | A guest's phone, with or without a big screen |
| `js/host.js`, `css/host.css` | The host's desk |
| `js/setup.js` | The host's Set up page |
| `js/lists.js`, `js/xlsx.js` | Guests and prizes as lines of text and as two Excel sheets, and the Excel file itself |
| `js/checkin.js`, `css/checkin.css` | The page for the people at the door |
| `js/text.js` | Shared words, `[English, Thai]` |
| `js/cast.js` | The characters and who gets which. Read `CAST.md` before drawing |
| `js/fx.js` | Paper bits and sound |
| `js/main.js`, `js/coach.js`, `js/sample.js` | Only the trial: the page, the tips while practising, the made-up guests and evening |
| `css/game.css` | Colours, the trial's page, and shared pieces of the big screen |
| `js/live.js` | Only the real party: signing in, joining again after a lost signal |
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

Phases: `lobby`, then for each round `intro`, the game's own phases, `winners`, `offer`, `settled`, and at last `end`.

A practice (`s.g.demo`, `v.demo`) is the game's own phases run once between two `intro`s of the same round. It never reaches `winners`, so no game has to do anything for it.

A phone has one of four shapes: `full` (the whole display is the button), `act` (one large button), `hero` (about this guest), `watch` (about everyone).

## Rules that must hold

- A result is settled and saved before anything about it shows. `view`, `show`, `mine` and `desk` never hint at one. Tests check this.
- The host cannot see a result early or choose a winner. Whoever writes the closest guess question knows its answer and must not play that round. Drawing again for an absent winner is written in the history.
- A guest wins at most once. Whoever has no phone, lost the signal or was too late is played by the board.
- A phone can act only for its own guest. With a big screen it is sent nothing about others.
- A slow signal costs nobody anything: send what the phone was showing, not when the server heard it. A phone that drops has 5 seconds to come back before the board plays for it.
- Erasing needs `RESET` typed.
- Staff numbers and departments go to the host and the door only, never to a phone or the big screen. Tests check this.
- An Excel file is read in the browser. It is never sent, and no Excel file is in the repository: the example is made by `js/lists.js`.
- No network requests in the trial, and it opens from `file://`: classic scripts, no modules, own fonts.
- Raise `VERSION` in `js/engine.js` when the saved state changes shape. A running party then starts its draw over, with guests, codes and check-ins kept, so never merge such a change on the day.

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
