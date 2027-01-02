# Lucky draw

A party lucky draw that guests play on their phones. There are two ways to run it, on the same rules and the same views.

- **The trial.** Open `index.html`: the big screen, one phone and the host's desk on one page, with 78 made-up guests. Nothing goes online.
- **The real party.** A small server on Cloudflare (the free plan is enough) and one page per role:

| Page | For |
|---|---|
| `/play` | Guests, on their own phones. They get in with the QR code, or with their staff number once they are checked in |
| `/host` | The host. Several people may have it open. Needs the host password |
| `/checkin` | The people at the door. It can check guests in and nothing else. Has its own password, and the host's works too |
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

1. Make a free account at Cloudflare, and open [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages). Choose **Create application**, then **GitHub**, and pick this repository. If the form asks for a build output directory, it is the one for Pages: go back.
2. Name it `lucky-draw`, leave the build command empty, and tell it where the app is, in one of two ways. Every merge to `main` then goes live by itself.
   - Set the root directory to `game` and leave the deploy command as `npx wrangler deploy`. After the first deploy the field is under **Settings**, **Build**.
   - Or, when the form does not show a root directory, leave it alone and set the deploy command to `npx wrangler deploy --config game/wrangler.jsonc`.
3. In the application's settings, under Variables and Secrets, add a **secret** named `HOST_KEY`. It is the host password: make it long, and keep it out of this public repository. Until it is set nobody can sign in.
4. Add a second secret named `CHECKIN_KEY`, another password for the people at the door. Without it they need the host's.
5. Open `/host` on the address that Cloudflare gives.

## At the party

1. **Before.** Under Set up, download the example Excel file, fill it in and upload it. It has two sheets:
   - **Guests**: staff number, name, department. Only the name is needed. The staff number tells two guests with one name apart, and the door can search for it.
   - **Prizes**: round, prize, pieces. An empty round means the same as the row above.

   The page says what it read and what is wrong, row by row. Nothing is sent before Save. Then choose a game for each round. Rehearse with made-up names first: [robots can fill the room](docs/rehearsal.md) while you are the host or a guest.
2. **Check-in.** Open `/checkin`, on as many computers, tablets or phones as you like. Type a name or a staff number and tap the guest: they are checked in and the QR code opens. It closes by itself once the guest's phone is in, and the page is ready for the next one. For a guest with no phone, press No phone: the board plays for them. Somebody who is not on the list can be added there.

   A guest who cannot scan opens `/play` and types the staff number. The page shows whose number it is and asks before it joins, and says so if a phone is already in under that name. It works only after check-in, so nobody can play from home. Capitals, spaces, dashes and zeros in front do not matter. A guest with no staff number, or one that two guests share, types the code under the QR instead. A staff number is no secret: whoever types a colleague's and says yes plays as that colleague, so look at the staff card when you hand over a prize.
3. **Playing.** Open `/screen` on the projector and click once for sound and full screen. The large button at the desk moves the show on. Before round 1 it asks once, and names the guests whose phone is not connected yet. A clicker cannot start round 1.
4. **After.** Download the winners as an Excel file, with staff numbers and departments, then Erase everything, which removes the names from the server.

The guest list and prizes can change only before the first round. Upload a newer file, or download the lists as they are now, change them and upload again: whoever stays on the list keeps the code and the check-in. One guest can always be added at the desk. Start the draw over and Erase everything need `RESET` typed.

## The games

- **Odd ones in.** Two choices and 20 seconds. The smaller side stays in, and whoever has not picked in time is out. Once no more than twice the number of prizes are left, the lights go out one by one until the winners remain. Before the last one everybody left flickers for three seconds. If everyone agrees, nobody is out. If the smaller side has fewer guests than prizes, all of it wins and the rest are drawn at random from the other side. There are then no lights out, and every display says so: the smaller side reads You win!, the other side reads that it still has a chance and how many prizes are left, and it keeps its bright colour until they are drawn.
- **Sell at the top.** One share each, one sale, 40 seconds. The highest prices win, the earlier sale on a tie. Whoever has not sold gets the closing price, except a guest whose phone has lost its signal by then: they give up the round.
- **Closest guess.** One question, answered with a number. The closest win, the earlier guess on a tie. Whoever sends nothing in 30 seconds gives up the round. The host writes the question and answer under Prizes until the question is shown. The answer in the trial is made up. Meant for the last round.
- **Stop the clock.** Everyone gets the same time, between 8 and 13 seconds, such as 9.347. The clock can be seen for 3 seconds and then hides. One press each, and the closest win, early or late. The clock stops when everyone has pressed, and at the latest 5 seconds after the time. Whoever never presses gives up the round. Each phone measures its own time, so a slow signal costs nothing. Then everyone stands on the screen and a line closes in: who missed by more than 1 second is out, then 0.5, and so on. The last few, at least three more than the prizes, go out one by one, and before the last one everybody left flickers for three seconds.

Games are chosen round by round at the host's desk.

At the desk, Space goes on, P pauses and T adds 10 seconds. The phone in the middle shows what the selected guest sees.

**Demo first.** Tick it on any round, under Set up or in the list at the left of the desk, and that round is shown once before it counts: the large button reads Show round 1 first, then Play round 1 for real. Everyone plays on their own phone, to the last prize, with made-up prizes that you choose (under Set up, or under Prizes at the desk). Nobody keeps one, and whoever wins one still plays for the real prizes. It is marked Demo on the big screen and on every phone. End demo leaves it at any moment, and the Demo button before a round shows that game once more. A demo takes one and a half to two minutes, so one for each new game is enough. Closest guess uses another question, so yours stays secret. Odd ones in keeps Floor 7 or Floor 8 for the real round. There is no demo when there are enough prizes for everyone left.

## Which phones work

An iPhone with iOS 15 or newer, and an Android phone whose Chrome is version 88 (2021) or newer, are what it is written for. An older phone may open the page and look broken: check that guest in with No phone and the board plays for them. The host's desk and the big screen need a browser from the last two years.

Every scene of every game was looked at in Chrome 92 and in a current WebKit, the engine of every browser on an iPhone. Those ran on a computer, not on a phone.

## When a phone loses its signal

Guests need to do nothing. During a game the phone finds out within a few seconds, joins again by itself and sends what was pressed meanwhile. It counts once. A phone that slept joins again when it is looked at. If it takes longer than a second, the phone says so at the top. A press that arrives after the question has closed does not count, and **a guest whose phone is not back in time gives up the round**. Their phone says so before it happens and afterwards, and they are in the next round again.

The host's desk shows in a coral box who has lost the signal and still has to play. There are three things to do about it:

- Press T for 10 more seconds, in the games with a clock that can be moved.
- Press P to hold the game. Do this when many are lost at once: then it is the wifi, not a phone.
- The phone is dead or broken: choose the guest and press **No phone: the board plays**. If the phone comes back, it takes over again.

The host, the big screen and the check-in page join again the same way.

## Before the night

It has not been tried on real phones on the venue's network, on a real projector, on an iPhone with iOS 15, or in Firefox. Bring the oldest phone you can find, and also open the QR code from inside LINE, which has a browser of its own. An iPhone does not shake for a web page. Rehearse with a few phones at the venue. If the internet fails there, the real party cannot be played.

## Change it

Start with `AGENTS.md`. To add a game, read `docs/new-game.md`.
