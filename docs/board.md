# Gift board

A static web app that draws who gives a gift to whom at a company party of 80 to 100 people, on a projector. `README.md` covers using it.

## Files

| File | Holds |
|---|---|
| `js/draw.js` | The rules: reading names, set sizes, the draw. No DOM, so Node can test it. `window.Draw` |
| `js/xlsx.js` | A small `.xlsx` reader and writer. `window.Xlsx` |
| `js/stage.js` | Flaps, lamps, confetti, sound, text fitting. `window.Stage` |
| `js/app.js` | State, views, timing, keys, search, export |
| `css/app.css` | All styles. The last large block is for phones and tall windows |

The scripts are classic scripts loaded in that order. ES modules would not load from `file://`.

Views are the `<main>` elements in `index.html`: `setup`, `check`, `stage`, `swap`.

State is saved in localStorage under `gift-board-v1`:

```js
{ people, notes, fileName, sets, shown, sound }
```

`sets[k]` is a list of indexes into `people`. Each person gives to the next, and the last gives to the first. `shown` is how many sets have been revealed. To test a late stage quickly, change `shown` and reload.

## Rules that must hold

- The guest list has no heading row. Column A is the number, D the full name, E the department. B and C are ignored. The columns are set in `readPeople` in `draw.js`, and `xlsx.js` drops everything past E.
- Sets have at most 10 people, and each set is a closed circle. Everyone gives once and receives once.
- Gifts within a department are the fewest possible: `max(0, 2 * largest department - everyone)`.
- The whole draw is made and saved before the first name shows. Animation only reveals it. A refresh never changes it.
- Nothing hints at a pair early. Board rows are shuffled, because circle order would give away the next receiver. The swap list and the export hold revealed sets only.
- Erasing a draw needs `RESET` typed. No single key may erase anything.
- It works offline from `file://` and makes no network requests. The content security policy enforces this with `connect-src 'none'`.
- 100 people take under 10 minutes. The timing is in `pace` in `app.js`.

## Design decisions

- Made for a projector in a dim hall. Size things on the board with `--u`, which is one pixel of a 1920 by 1080 screen.
- Brand colours are purple `#462279`, gold `#F2B21B` and white. They are a flavour, tuned for the screen, and need not match exactly.
- Giver is purple on the left, receiver is cream on the right, with "gives to" between. This must be clear from the back of the room.
- Whole names flip, never single letters, because Thai vowels and tone marks break apart.
- Keep on-screen text short. The party is held after New Year, so no midnight or countdown theme.
- The closing words are "Cheers to all of us / and a great year ahead".
- Pace is slow for the first set, quick in the middle and slow for the last. The last three names of a set land together.
- The check screen must show well over 13 departments and still be easy to read.
- Honour `prefers-reduced-motion`.

## Test

```bash
node tools/test.js board
```

`node tests/browser.js shots` also saves every screen, at projector, laptop and phone size, to a temporary folder and prints its path. Look at them after any visual change.

## Text

The app's own text is in English.
