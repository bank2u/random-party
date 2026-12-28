# New Year Gift Circle

A projector-first app that draws who gives a gift to whom at a party. Everyone gives one gift and gets one: A gives to B, B gives to C, and the last person gives to A. Works well for 80 to 100 people.

## Use it

Open `index.html` in a current version of Chrome, Edge, Safari or Firefox. It needs no server, install or internet connection.

1. Choose an `.xlsx` file. The first sheet is read from row 1, with no headings:

   | A: number | B: `title. firstname lastname` | C: department |
   |---|---|---|
   | 1 | Mr. Somchai Jaidee | Finance |

2. Check the list, then pick how many names to draw per round (suggested from the size of the list).
3. Go to the stage. Space, Enter, or the forward button of a presentation clicker draws the next round.
4. Save the results as Excel.

## Good to know

- Names show as `Somchai J.` with the department. A surname gets more letters only when two people in one department would look the same.
- The draw always has the fewest possible gifts within a department. That is zero unless one department has more than half of the people.
- The whole draw is made and saved before the first name shows, so refreshing the page never changes it.
- The list and results stay in that browser's local storage. They are lost if its data is cleared. Private windows do not keep them.
- Starting over or replacing the list asks first, and needs `RESET` typed once names are drawn.
- Do not commit real guest lists to this repository.

## Test

```bash
node --test tests/draw.test.js
```

Font: Mitr, SIL Open Font License (`fonts/OFL.txt`).
