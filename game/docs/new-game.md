# Add a lucky draw game

This page is the whole contract. You do not need to read the shared code.

1. Copy the folder in `game/games/` that is most like yours to `game/games/<name>/`. `sell` has one button and a list of the best so far. `guess` takes typing. `minority` has two sides and several turns.
2. Rewrite its six files. In `words.js` give every key a new name.
3. Add the name to `game/games/order.json`, then run `node game/tools/games.js`. It puts the game on every page and in the server.
4. Run `node tools/test.js <name>`, then `node tools/test.js online <name>`.
5. Look at the pictures: `node game/tests/browser.js <folder> <name>`.
6. Update `game/README.md` (the games), `docs/status.md` and `docs/decisions.md`.

The host can now choose it. To put it in the example evening, edit `js/sample.js` and the first line of `js/setup.js`.

A game may use any phase name except `lobby`, `intro`, `winners`, `settled` and `end`. If everyone sends an answer and then waits, call the waiting phase `locked`, because its words are shared. A game may also go straight to its result when the time is up, as `minority` does.

## rules.js: what happens

No DOM: the server runs it too. Randomness only from `rng`, time only from `s.t` (milliseconds).

`s.g` is this round: `pool` (who started), `alive` (who is still in), `auto` (guests the board played for), `skip` (who gave up, and why), `endsAt` (when the clock runs out, or null), and your own fields. A guest is `Engine.guest(s, id)`; play for the ones where `Engine.byBoard(s, id)` is true and for nobody else. Whoever has a phone and pressed nothing gives up: call `Engine.giveUp(s, ids)`, put them last in `line`, and leave them out of `last`.

**The game's one duty**: before the result shows, set `s.g.line` to every guest in the pool, best first. If only some of them really won, set `s.g.last` to how many; prizes left over go down the line as lucky extras.

| Part | Needed | What |
|---|---|---|
| `time` | yes | `{ phase: ms }` |
| `round()` | | Your fields at the start of a round |
| `quiz: true` | | The game asks the host's own question, `s.quiz` |
| `step(s)` | yes | What the host's button does next: a name in `go`, or `'winners'` when done. Nothing means wait. It is asked in `intro` too. On `'winners'` the prizes begin by themselves, so say it only when your last scene has been up long enough to read |
| `go: { name(s, rng) }` | yes | Those steps. Each sets `s.phase`. The button's words are `<game>_do_<name>` |
| `tick(s, rng)` | yes | Moves time: lock when `s.t >= s.g.endsAt`, or go on when an animation ends |
| `moves: { type(s, a, rng) }` | yes | What a guest may do. Return false to refuse. Already checked: still in. It may come while the host holds the game, from a phone that had no signal. `a.late` is true when it was pressed on a line that died. Check the phase and the value yourself: it comes from a phone |
| `mark(s, id)` | | A number that says how this winner won, such as how far off. It shows when the prize opens, in the words of `mark(n)` in `view.js` |
| `view(s, v)` | yes | Add what everyone may see now to `v`. Never anything that is settled but not shown |
| `show(v)` | yes | Names of the fields of `v` that the stage on a phone needs |
| `shown(v)` | | More fields for that stage, made smaller |
| `own` | | Names of fields of `v` that a phone needs even beside a big screen |
| `mine(s, id, v, own)` | yes | Fields for one guest's phone. May add to `own`, which arrives as `m.v`. Your fields of `s.g` may be missing |
| `desk(s)` | yes | Names of the fields of `s.g` the host may see: moves, and results only once each phone knows its own |

Every game can be shown once without real prizes, and you get that for free. Look at `s.g.demo` only if a demonstration would spoil the real round: `guess` asks another question then, and `minority` saves its first one.

Shared fields of `v` with a meaning: `left` (ms on the clock), `done` (ids that have answered), `board` (`[{ id, n }]`, who would win now; an `id` of null is drawn as "?", on both displays), `named` (how many names of the board are up: each new one makes a sound, and the last one throws paper), `q` (change it to draw the page again within a phase).

Helpers in `Engine`: `need(s)` (how many prizes this round), `named(n, since)` (how many of `n` names are up, `since` ms after the result: the last place comes first, and number 1 takes longer), `allNamed(n, since)` (they are all up and have been read), `lights(n)` (when each of `n` lights is next, `at`, and out, `dark`, in ms: the last one takes 3 seconds. Say `lastLight` meanwhile and let everybody left flicker, so give the view a field that tells it and nothing about who), `shuffle(list, rng)`, `spread(rng, a, b)`, `plain(x)` (a typed whole number, or null), `note(s, key, ...args)` (history. `key` is the whole word key: `log_...` or `<name>_log_...`), `byBoard(s, id)` (no phone, so the board plays), `lost(s, id)` (the signal is lost right now), `giveUp(s, ids)`.

**The prizes need nothing from you.** After your last phase comes a small show, drawn by the shared code: everyone who won, then the presenter, who waits for the host's press, then for each kind of prize its name with a light that goes round those who are left, and a picture of its winner, or of all its winners when there are several of the same. Then the round settles. In a round of big prizes the host starts each one. Your last scene may show who is in, but not who gets what.

## words.js: what is said

`Text.add({ key: ['English', 'Thai'] })`. A key may exist only once in the project. Every key of a game is:

**`<game>_<where>_<what>`**, such as `sell_phone_onlyOnce`

| `<where>` | Where people meet it | `<what>` |
|---|---|---|
| `do` | The host's main button | A step in `go`: `sell_do_bell`. Found by itself. `do_lock` is shared |
| `say` | The host reads it aloud | A phase: `sell_say_trade`. Found by itself |
| `tip` | A hint for the host only | The same phase: `sell_tip_trade`. Found by itself |
| `log` | The history | What happened |
| `screen` | Only the big screen | What it says |
| `phone` | Only a guest's phone | What it says |
| `desk` | Only the host's desk | What it says |
| `coach` | Only the trial's tips | What it says. `<what>More` is the detail under `<what>` |
| `all` | More than one of these | What it says |

Two keys have no `<where>`: `<game>_name`, the title, and `<game>_how`, the rule in one short sentence.

`<what>` tells the meaning, in camelCase: `yourLightWentOut`, not `out2` or `msg`. Look in `js/text.js` first: words such as `youWin` and `locked` are shared. A test fails on a key of another shape, on one nobody uses, and on a word that does not exist.

## view.js: what people see

`Games.view(name, { screen, phone, host, coach, bot, value, diff, empty, countdown })`. `v` is the view, `m` one phone, `t` words.

If the game has a `v.board`, `value(n)` writes its number (on the big screen also `value(n, entry, v)`) `diff(entry, v)` a small second number such as how far off it was, and `empty(v, onPhone)` its words when nobody is on it.

`mark(n)`: the words for the number of a winner, see `mark` in `rules.js`.

If play starts by itself after a few seconds, `countdown(v)` returns `[what is coming, what to know]` during that phase, else false. The shared code then fills the big screen and the phone with the seconds, ticks each one and rings when it ends; `build` and `scene` are not asked.

The big screen shows the seconds in its corner. Put the class `noclock` on something in your scene to hide them.

**screen**: the big screen, 1920 x 1080.

| Part | What |
|---|---|
| `ground(v)` | `red`, `sky`, `pink` or `ink` |
| `place(v, kit)` | Where each guest stands: `{ id: { x, y, s, mood, cls } }`. Use `kit.crowd(ids)`, `kit.grid(ids, box, scale)` or, beside a board, `kit.beside(v, gone)` |
| `build(v, kit)` | The HTML of a phase. `kit.head(v, title)`, `kit.board(title)` |
| `live(v, kit)` | What changes without building again. `kit.text(selector, words)`, `kit.$` |
| `sound(v, was, { sound, burst, entered })` | Sounds, from what changed |

**phone**: `m` has `id`, `alive`, `pool`, `auto`, `top` and what your `mine` returned. `v.lean` is true beside a big screen: then the phone is only buttons and most of `v` is missing.

| Part | What |
|---|---|
| `ground(v)` | Only if it differs from the big screen |
| `demo(kit)` | A picture of how to play. `kit.few(ids)` draws small characters |
| `shape(v, m)` | `full` or `act` when it is this guest's turn, `hero` when it is about them, else nothing |
| `scene(v, m, kit)` | The HTML of the upper part. Return `''` for `v.lean`, unless the buttons are here. `<ol class="top">` becomes the board: a row for each place, on the colour of the game. Put `<p class="ans"><strong class="sum">` above it for the number everyone waits for. |
| `live(v, m, kit)` | What changes without building again. `kit.put(selector, words)`, `kit.age` (ms since the phase began), `kit.slide(parts, change)`: `change()` sets new sizes at once and the parts glide there |
| `lasts: { phase: ms }` | How long `live` moves things by itself from the start of a phase, such as a drum roll. Between messages the phone draws only during this time and when the seconds change |
| `you(v, m, kit)` | The lower part: `[mood, tone, headline, small print, button HTML]`. Moods: `idle`, `happy`, `nervous`, `out`. Tones: `gold` in or winning, `dark` just out, `coral`, or `''`. `kit.lost` is the shared line for someone who is out, and `...kit.gaveUp` the headline and small print for someone who gave up |
| `todo(v, m)` | True while this guest has not answered: the last 3 seconds tick |
| `cheer(v)` | True when a gold phone should also throw paper |
| `does: { name(button, m, v) }` | The action of `<button data-a="name">`, without the id |
| `hope(a, m, v)` | What this action will change in `m`, such as `{ pick: a.choice }`. The phone shows it at once, before the server has answered. Never a result, only what the guest did. For a press that cannot be taken back, a button with `class="sent" disabled` |
| `wire(el, { act, again })` | Listeners for anything more than a button |

**host**

| Part | What |
|---|---|
| `say(v)` | `[word key, ...values]` for the host to read aloud, when it needs values. Else `<name>_say_<phase>` |
| `then: { phase: next }` | Which words can be shown early, because the result does not change them. A test plays the game and compares |
| `button(step, v)` | Another word key for the main button |
| `acted(v, g)` | How many have played, or null |
| `status(id, v, g)` | `[class, words]` for one guest: `todo`, `done`, `in`, `out` |
| `playFor(id, v, g, { button, esc })`, `does` | Buttons to play for a guest without a phone |

**coach**: the trial's tips. `goal: [title key, detail key]` (the detail gets the number of prizes), `go: { step: word key }`, `waits(v, g, id)` (the clock waits for this person), `say(v, g, me, go)` returns `[title, detail, button]` or nothing for the usual words.

**bot**: made-up guests, also used by the tests. `plan(s, v, ids, rand)` returns `[[id, { at, ... }]]`, when each one moves in this phase; `ids(list)` keeps those with a phone. `move(s, plan, rand)` returns the action. `early(s, v, plan)` may bring it forward.

## style.css

Loaded after the shared styles. Put a class of your own on what you draw. Colours are `var(--red)`, `--sky`, `--pink`, `--butter`, `--ink`, `--night`, `--leaf`. On a phone, sizes are `var(--t1)` to `var(--t5)` and `calc(var(--u)*n)`. Old phones must understand it too: see Smooth on every phone in `AGENTS.md`.

## test.js and play.js

`test.js` runs without a browser. `tests/load.js` gives `party`, `start`, `play`, `next` and `seeded`. Test who wins, ties, what is refused, and that nothing leaks early. What holds for every game is already tested in `tests/engine.test.js`.

`play.js` tells the browser tests how a thumb plays:

| Part | What |
|---|---|
| `wait: { phase: ms }` | How long to let a phase run before looking at it |
| `look: { phase: ms }` | The same, for the test that every scene fits a phone: stop in the middle of a scene that ends by itself |
| `still: { phase: ms }` | Real time to wait for an animation |
| `hand: { phase: { press(phone), did(g), late } }` | Presses the real buttons, and checks that guest 1's move arrived. `late` presses after the wait. An empty one only says that the phase must be seen |
| `online(v, m)` | A simulated phone: `{ after: [least, most], a: (m, v) => action }`, asked again when it presses. `v` only when there is no big screen |
| `extra: [kit => ...]` | More browser tests of your own |
