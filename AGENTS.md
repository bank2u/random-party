# Guide for AI agents

Two separate apps in one repository. Both are plain HTML, CSS and JavaScript: no framework, no build step, and they open from `file://` without a network.

| App | Where | What it does |
|---|---|---|
| Gift board | the root: `index.html`, `js/`, `css/`, `tests/` | Draws who gives a gift to whom, on a projector |
| Lucky draw | `game/` | Prizes, won by playing small games on guests' phones |

They share nothing. A change to one never touches the other.

## Open only what the task needs

| Task | Read | Then change |
|---|---|---|
| Fix or tune one lucky draw game | `game/AGENTS.md` | `game/games/<name>/` |
| Add a lucky draw game | `game/docs/new-game.md` | a new folder in `game/games/` |
| Lucky draw: rounds, prizes, phones, host, server | `game/AGENTS.md` | the file its map names |
| Rehearse on the real server, or read a report of the robots | `game/docs/rehearsal.md` | `game/tests/robots.js` |
| Change how the server or the robots are set up | `game/docs/setup-th.md`, the owner's own steps, in Thai at the owner's request | the same page, in the same commit |
| Draw or change a character | `game/CAST.md` | `game/js/cast.js`, or `game/js/presenter.js` for the presenter |
| Gift board, anything | `docs/board.md` | the file its map names |
| Suggest an idea, or change how something works | `docs/decisions.md` | |
| See what is open, untested or only an idea | `docs/status.md` | |

`README.md` and `game/README.md` are for people who use the apps. Skip `game/js/qrcode.js`: 56 KB of someone else's code.

## Working with the owner

- The repository is public. Never commit guest lists, real names or Excel files. Never ask for a password or key in chat, and never commit one.
- `main` is live at https://bank2u.github.io/random-party/ about a minute after a merge. Work on a branch, and merge only when the owner asks. "pub" means open a pull request, merge it, then check the live site. Merge only when the checks of that very commit are green and the branch holds the latest `main`.
- Do not bring back a game or an idea that `docs/decisions.md` lists as dropped.

### How larger work is run

The owner asked for this. One main agent runs the work and keeps everything going the same way:

1. Write the list of tasks first, in Thai, and keep it up to date. One goal for each task.
2. Fix one cause at a time, and prove it (see "When a test fails").
3. Before saying it is done, have a fresh sub-agent look for bugs in the whole change, read-only. Confirm each finding before you act on it.
4. After each step tell the owner in a few short lines: what is done, what is next, what needs a decision. Do not wait for the end.

## Language and tokens

- Docs, code comments, commits and sub-agent prompts: English.
- Replies to the owner: Thai, short, result first. Always say what is unfinished, untested, or needs a decision.
- Keep the owner's own wording and all in-app Thai text as written.
- Open only the files the task map names. Search before reading whole files.
- Use a sub-agent only for large, separate work. Ask for a short summary back.
- Show only failures from test output.

## Giving work to a sub-agent

Give it these five things, and it needs nothing else from the project:

1. **Goal**: one job, and how to know it is done.
2. **Files**: the exact ones to open and the ones it may change, such as `game/games/sell/`.
3. **Contract**: the page that says what the shared code expects, such as `game/docs/new-game.md`.
4. **Test**: the one command that proves it, such as `node tools/test.js sell`.
5. **Report**: what changed, whether the test passed, what is unsure. Ten lines at most.

Good for one game, one bug or one set of words. Keep work that touches everything, such as a new look or how prizes are given, with the main agent.

## Test

```bash
node tools/test.js
```

Runs everything except the server, in about half a minute, and prints details only for what failed. For one part: `node tools/test.js rules`, `board`, `trial`, a game such as `sell`, `line` for a phone on a bad signal, `online` for 80 phones on the real server code (`online sell phones` for one game in one mode), or `robots` for the rehearsal robots. GitHub runs the same on every push to a branch, so push as soon as the work is done.

After a visual change, also look at the pictures: `node game/tests/browser.js <folder> <game>` or `node tests/browser.js shots`.

Format with `npx prettier@3.6.2 --write .` from the root. CSS is not formatted by it: write one rule per line.

## When a test fails

Do not guess, and do not start with a longer wait. That guess was wrong here before: the wait was 3 seconds, the step took 0.06, and the real reason was a file saved during the run.

1. Say what you know and what you only suspect. "Probably" is not a cause.
2. Change one thing at a time, and make the failure come back on purpose. If you cannot, say so.
3. Fix that cause, then run the same experiment again. A test that passes the second time by itself proves nothing.

`tools/test.js` takes away the usual reasons: it runs on a copy, so you may edit files meanwhile; each server has its own ports, outside the range that the system hands out; and it stops everything it started. Run tests through it.

When you write a test, wait for what should happen (`until`, `waitForFunction`) and not for a number of milliseconds. A fixed pause is only for showing that nothing happens, for a picture, or for playing time.

## Design skill

`skills-lock.json` records the design skill used here. It is optional, about 120 MB, and stays out of git. To restore it: `npx skills install`.

## When you finish

Update `docs/status.md`. Add a line to `docs/decisions.md` when the owner chose or dropped something. Change a map or a contract page in the same commit as the code it describes.
