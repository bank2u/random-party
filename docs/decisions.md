# Decisions

What the owner chose, and why. Newest last in each part. Do not suggest a dropped idea again.

## Lucky draw: which games

| Game | Decision | Why |
|---|---|---|
| Odd ones in (`minority`) | Kept | Easy, everyone plays, and the crowd shrinks in front of everyone. The first question is always Floor 7 or Floor 8 |
| Sell at the top (`sell`) | Kept | Fits a fund company, and one press is enough. The owner chose candles over a hill, and the best prices without names until the bell. The list is as long as the prizes, so nobody in it is misled. The last digits stay hidden too (12.xx), and the first price and the size and moment of the top are drawn from a wide range: the top used to be easy to guess |
| Closest guess (`guess`) | Kept, for the last round | One question about the people in the room |
| Stop the clock (`stop`) | Kept | One press, timed on each phone, so a slow signal does not matter. The owner set 8 to 13 seconds with milliseconds |
| Find your other half | Kept as an idea, not built | The owner likes it, for some other time |
| Balloon | Dropped | Guests did not understand the rules |
| Push the chart, a tapping race | Dropped | "Does not work", and tapping again and again gets tiring |
| Doors, Bull or bear, Lift, Musical chairs, Horse race, Hot stock, Build a portfolio, Ring the bell | Dropped | The owner cleared all reserves |
| Keep or risk: a winner gives the prize back for a bigger one later | Built, then dropped | The owner wanted it gone. A winner simply keeps the prize |
| The boss is coming | Explained, not chosen | A test of reaction, so the fastest network would win |

## Lucky draw: how it works

- **Everyone plays on their own phone, and the host runs it from one desk.** About 70 guests, at most 100, 30 prizes, 4 to 7 a round, larger prizes later.
- **Two modes.** With a big screen the phones are only buttons. Without one, every phone is the button and the stage. The projector may fail, so the host can switch at any time.
- **Guests and prizes come from one Excel file with two sheets**, and the page gives out an example to fill in. The owner asked for this. Guests have a staff number, a name and a department. Games and the question are chosen on the page, so the answer does not travel with the file.
- **The door has its own page and password.** On the host's desk, Space by mistake started round 1. For the same reason the desk asks before round 1, and a clicker cannot start it.
- **Free and steady.** One Cloudflare Worker with one Durable Object. No database to look after, no account for guests: a QR code from the check-in desk.
- **Whoever cannot scan types the staff number**, not a random code, and says yes to the name first. The owner chose this because everybody knows their number. Somebody who still plays as another guest and wins has given the prize away: that is accepted. It works only after check-in.
- **The lucky draw is in Thai on every page** until somebody presses English.
- **A demonstration can come before any round**, as part of the order: demo, then for real. The owner asked for dummy prizes that can be set, and for winners who do not count. The first version was a small Practice button that stopped before the prizes, and the owner never noticed it. On a new list it is ticked for the first time each game is played.
- **Words** are simple. Finance jokes are gentle, and any guest must get them.
- **Odd ones in has no lock.** When 20 seconds are up, every pick counts as it stands. Whoever has not picked gives up the round, as in Stop the clock. The board picks only for guests without a phone.
- **Results in Sell at the top and Closest guess** come as a list of the best without names, then the names from the last place up.
- **Stop the clock is the trial of a new ending**, "who is still in". The owner found the old one strange: the winners were known at once. Now everyone stands at first, a line closes in ("missed by more than 0.5 seconds: out"), the last few go one by one, and then the prizes come one by one. Who of the winners gets which prize stays random.
- **A presenter speaks for the show**: a goat with short horns, chosen by the owner. Dropped: a shark (frightening), a whale shark, a panda and a bull. Three scenes: waiting, before the prizes, the end. The owner took it out of the rules and of lights out. Not while guests play, no voice, and not on a phone beside a big screen: each would take eyes away from what matters. Before the prizes it waits for the host's press, so the host sets the pace.
- **One subject in each picture when prizes are given**, after the owner found the presenter too close to the winner and the page ugly: all who won, the presenter alone, the prize with a light going round those who are left, its winner as a poster, and at last all of them with their prizes. About half a minute for five prizes. The host presses twice after the time is up: for the lights, and for the prizes. The light never slows down or stops on anyone, because then it would seem to choose, and the page does not know who it is.
- **Every game gives its prizes that way**: the owner tried it in Stop the clock and asked for it everywhere. After the last scene it comes by itself, and the host's next press starts the prizes.
- **The same prize goes out once, to all who get it**, such as five vouchers: one picture with five people, not five times the same. If everyone in the round gets the same, no light goes round, because there is nothing to wonder about. Write the prize on as many lines, or its number in the Excel file.
- **Stop the clock ends by itself**: at once when everyone has pressed, 4 seconds after the time when only a few lost phones are missing, and 5 seconds after it in any case. The owner asked for 5 to 10 seconds, and 5 is enough: a press that late never wins. Less than 4 for a lost phone would take the prize from a press that was on time and came late.
- **The button of Stop the clock says what it does** once the clock hides: "press to stop the clock" in place of ?.???. The big screen keeps ?.???, because it is no button.
- **Say plainly that a guest is out**, and kindly: sorry, you are out, no prize. The owner found the older words too soft to understand.
- **Sell at the top does not write the highest price of the chart at the close.** It said little, and gave away the hidden digits of the best sales.
- **A start that runs by itself counts down in numbers that fill the screen**, on the big screen and on every phone.
- **Smooth comes before fine.** The owner accepts slightly plainer pictures if the game runs better, and guests bring many kinds of phones. So paper bits are drawn at half size, a phone rests between messages, and an iPhone with iOS 15 or Chrome 88 is the oldest that must work.
- **The connection must be strong, last, and be very fast.** The owner's words, about the venue's wifi. So a press shows at once, a dead line is replaced within a few seconds, and no press is lost or counted twice. The goal is 80 phones at once. Messages carry only what changed, because all phones share one wifi: a round of Sell with no big screen fell from 16 MB to 1.3 MB for all phones together, 17 KB each. Now the envelopes of the network weigh as much as what is in them, so only fewer messages would save more, and that means a price that moves less often. The desk, the big screen and the door are told the same way: a whole evening, 12 rounds with the demonstrations, fell from 94 MB to 13 MB, and the desk alone from 66 MB to 0.3 MB. How many have pressed is told twice a second: the owner chose two and not one. Looked at and left alone, because nobody would feel it: the server's own work (1% of its time with 80 phones), fewer saves, and a simpler look for slow phones (one six times slower than this computer is busy 6 to 8% of the time).
- **A phone that loses its signal gives up the round.** The owner's choice. Before this the board played for it, which nobody in the room could understand or check. It may come back until the time is up, and presses made meanwhile count. The board plays only for a guest without a phone, and the host can say so for a guest whose phone died. In Closest guess, whoever sends nothing gives up too: the server cannot tell at once whether a phone is lost or its guest is slow. In Sell at the top, holding on is a choice, so a phone that is connected still gets the closing price.
- **Fewer people on the smaller side than prizes**: all of them win, and what is left is drawn from the other side. The rule is from the start. The owner asked how anyone would understand it, so every display now says it, and nobody is told they are out while they can still win.
- **The last light is the best moment.** With 6 left for 5 prizes one light went out and it was over. Stop the clock now keeps at least three more than the prizes for the end, and in every game with lights everyone left flickers for 3 seconds before the last one. In the games with a list of names, number 1 takes longer. During the lights the time to hit is not shown: it was mixed up with the line.

## Lucky draw: look

- **Cut paper**: flat colour, slanted cuts, one large character. The first design was plain, and the owner asked for a real look. Red, sky, pink, black and yellow, no gradients or glow.
- **Winners always stand on the bright ground of their game**, also on the phone of a guest who is out. Only that guest's own part at the bottom is dark. Yellow is kept for the phones that won.
- **Ten animals, coloured so that no two guests match.** Shapes that were hard to name were dropped, among them food and the frog. The faces are not random.
- **The guest's page is for phones only. The host's desk is for a computer first**, and works on a phone.

## Gift board

- Its decisions are in `docs/board.md`, under Design decisions.
- The lucky draw lives apart from it, at the owner's request.

## Project

- **No React, no TypeScript, no build.** Both apps must open from `file://` at the venue with no internet, and the pages are small.
- **Each lucky draw game has its own folder**, and the shared code names no game. Before this, one game was spread over 13 files.
- **Docs are split by task**, so an agent reads one or two short pages. Claude and Gemini read the same `AGENTS.md`.
- **Tests run on a copy of the project.** Saving a file during a run used to restart the test server, which looked like a wait that was too short. The owner asked for a lasting answer: find the cause before touching a time limit. The steps are in `AGENTS.md`.
- **Scripts play, an agent reads.** On the real server robots fill the room, alone or together with the owner as host or as a guest. A script gives the same evening each time and measures in milliseconds, which seventy agents could not. The server refuses robots as soon as one guest is not made up, so a real list is never played or erased.
- **A word of a game is named `<game>_<where>_<what>`**, such as `sell_phone_onlyOnce`. The owner chose this so that new games follow the same way. The list of places is in `game/docs/new-game.md`, and a test checks the shape and finds words nobody uses.
- **Cloudflare's free plan is enough.** Counted for 80 phones and 12 rounds, on the heaviest day that we could think of: five full rehearsals, the party, and the whole room losing its signal 30 times. That is 13% of the object's requests, 17% of its time and 12% of its writes. `ping` is free by Cloudflare's own words, and not yet checked on the real meter: counted in full, one evening has 46,000 of them, and a day allows 100,000. So a phone that is refused for three minutes asks less often, and a tap asks at once.
