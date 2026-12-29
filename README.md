# New Year Gift Board

A projector-first app that draws who gives a gift to whom at a party. A split-flap board draws ten people at a time, then a swap list shows each set how to pass its gifts. 100 people take about 7 minutes.

## Use it

Open `index.html` in a current version of Chrome, Edge, Safari or Firefox. It needs no server, install or internet connection.

1. Choose an `.xlsx` file. The first sheet is read from row 1, with no headings. Columns B and C are ignored:

   | A: number | D: `title. firstname lastname` | E: department |
   |---|---|---|
   | 1 | Mr. Somchai Jaidee | Finance |

2. Check the list and go to the board.
3. Draw each set with Space, Enter, or the forward button of a presentation clicker. Auto-play also works.
4. Open the swap list and go through it set by set. Each person passes their gift to the next number.
5. Save the results as Excel.

## Good to know

- Each set of up to 10 people is its own circle: 1 gives to 2, 2 gives to 3, and the last gives to 1.
- The draw aims for the fewest possible gifts within a department. That is zero unless one department has more than half of the people.
- Names show as `Somchai J.` with the department. A surname gets more letters only when two people in one department would look the same.
- The whole draw is made and saved before the first name shows. The flaps only reveal it, and refreshing the page never changes it.
- The list and results stay in that browser's local storage. They are lost if its data is cleared, and private windows do not keep them.
- Starting over or replacing the list asks first, and needs `RESET` typed once a set is drawn.
- Do not commit real guest lists to this repository.

## Test

```bash
node --test tests/draw.test.js
```

To change the app, with or without an AI assistant, start with `AGENTS.md`. It has the browser tests, the rules that must hold and the design decisions.

Font: Chakra Petch, SIL Open Font License (`fonts/OFL.txt`).
