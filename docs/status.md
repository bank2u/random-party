# Status

Keep this page short. Remove what is done.

## Open

- **Cloudflare is connected** and deploys `main` by itself. The owner adds two secrets there, `HOST_KEY` for the host and `CHECKIN_KEY` for the door, under Runtime variables and secrets, Production.
- **Then rehearse on it**, before the real guest list goes in: `game/docs/rehearsal.md`. The owner adds the secrets `PARTY_URL` and `HOST_KEY` to the repository on GitHub, and presses Run on the robots page there.
- **The presenter, a goat, is new** (`game/CAST.md`). It speaks in the shared scenes of every game.
- **The prizes of every game go out in the new way**, one picture for each moment, and the same prize in one turn (`docs/decisions.md`). To try: does the light go round long enough in each game, and are 3 seconds right for the last light? "Who is still in" stays in Stop the clock only.
- **Tuned for 80 phones**: smaller messages for every page, and the whole room joining at once (`docs/decisions.md`). Measured on a computer only. The robots now play as 80, so the rehearsal shows it on Cloudflare. After the first one look at the requests of the Durable Object in Cloudflare: about 1,300 for an evening means that `ping` is free, about 47,000 that it is not.

## Not tested

- Lucky draw: real phones on the venue's network (a weak line was only imitated on a computer), sound and shaking on many phones at once (an iPhone does not shake for a web page), a real projector and its sound, a clicker, an iPhone with iOS 15 (only a current WebKit on a computer), LINE's own browser, Firefox, the server on Cloudflare itself, and the example file opened in Excel itself. If the internet fails at the venue, the real party cannot be played.
- Gift board: a real projector, a presentation clicker, sound in the room, Safari, Firefox, and a file saved by Excel itself.

## Ideas, not agreed

- Lucky draw, **a page for the prize table**: who won what, and a tick when it is handed over. Now only the host's desk has that list.
- Lucky draw, **something to do for guests who have won**: they can only watch the later rounds.
- Lucky draw, **a plan for a venue without internet**.
- Lucky draw, **find your other half**: each phone shows half of a word, the two halves look for each other in the room, and the fastest pairs win.
- Gift board, guests follow along live on their phones: one Cloudflare Durable Object per party with WebSockets and its built-in SQLite. Phones only watch, receive only revealed pairs, and see short names. The board keeps working if the network fails. It needs a change to the content security policy, and the owner's approval to put names on a server.
