# Lucky draw

A party lucky draw that guests play on their phones. There are two ways to run it, on the same rules and the same views.

- **The trial.** Open `index.html`: the big screen, one phone and the host's desk on one page, with 78 made-up guests. Nothing goes online.
- **The real party.** A small server on Cloudflare (the free plan is enough) and one page per role:

| Page | For |
|---|---|
| `/play` | Guests, on their own phones. They get in with the QR code or the code from the desk |
| `/host` | The host and the check-in desk. Several people may have it open. Needs the host password |
| `/screen` | The projector. Needs the host password. A clicker or the right arrow goes on |

## With or without a big screen

The host chooses under Set up, and can switch at any moment at the desk. If the projector fails in the middle of a round, tick No big screen and the party goes on.

- **Big screen.** Everyone watches the projector. Phones are only the buttons.
- **Phones only.** Every phone is the button and the stage. This is how it is designed:
  - The top is the stage: the same moment for everyone, one idea at a time. The bottom is "you": your character, how you stand and your button, always in the same place under the thumb.
  - The colour of the whole phone is the show. Yellow means still in, black means out. Phones held up in the air take the place of the big screen.
  - Results come with a drum roll on every phone at once. Both sides count up at one speed, and the smaller one stops first.
  - Only a guest's own moments make a sound or shake the phone, so the phones that ring are the winners'.
  - The host is the voice of the show. The desk says what to read aloud at each step, and works on a phone too.
  - A guest with no phone sees nothing in this mode. Seat them with someone who has one; the board plays for them as before.
  - Every phone is sent the names of the guests, as the big screen would show them. It is still sent nothing that is settled but not shown.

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

- **Odd ones in.** Two choices and 20 seconds. The smaller side stays in, and whoever has not picked in time is out. Once no more than twice the number of prizes are left, the lights go out one by one until the winners remain. If everyone agrees, nobody is out. If the smaller side has fewer guests than prizes, all of it wins and the rest are drawn from the side that just went out.
- **Sell at the top.** One share each, one sale, 40 seconds. The highest prices win, the earlier sale on a tie. Whoever has not sold gets the closing price.
- **Closest guess.** One question, answered with a number. The closest win, the earlier guess on a tie. The host writes the question and answer under Prizes until the question is shown. The answer in the trial is made up. Meant for the last round.
- **Stop the clock.** Everyone gets the same time, between 8 and 13 seconds, such as 9.347. The clock can be seen for 3 seconds and then hides. One press each, and the closest win, early or late. Whoever never presses gives up the round. Each phone measures its own time, so a slow signal costs nothing. Then the best times show without their last digits, and the names come up from the last place.

After a round winners may keep the prize or give it back for a bigger one. Not in the last round. A prize given back goes to the next guest in the saved order.

Games are chosen round by round at the host's desk.

At the desk, Space goes on, P pauses and T adds 10 seconds. The phone in the middle shows what the selected guest sees.

**Practice first.** Before any round, the Practice first button plays that game for real, with everyone's own phone, and gives no prizes. It is marked Practice on the big screen and on every phone. End practice returns to the same round, at any moment, and it can be played as often as you like. Closest guess practises with another question, so yours stays secret. Odd ones in keeps Floor 7 or Floor 8 for the real round. There is no practice when there are enough prizes for everyone left.

## Before the night

It has not been tried on real phones on the venue's network, on a real projector, or in Safari and Firefox. An iPhone does not shake for a web page. Rehearse with a few phones at the venue. If the internet fails there, the real party cannot be played.

## Change it

Start with `AGENTS.md`. To add a game, read `docs/new-game.md`.
