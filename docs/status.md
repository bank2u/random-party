# Status

Keep this page short. Remove what is done.

## Open

- **Cloudflare is not connected.** The owner does this: import the repository, name `lucky-draw`, no build command, deploy command `npx wrangler deploy --config game/wrangler.jsonc`, and two secrets, `HOST_KEY` for the host and `CHECKIN_KEY` for the door. Steps are in `game/README.md`.

## Waiting for the owner

- The work since pull request 12 is on a branch, not live: check-in page, Excel example, smoother games, the line to the server, and giving up when the signal is lost.

## Not tested

- Lucky draw: real phones on the venue's network (a weak line was only imitated on a computer), sound and shaking on many phones at once (an iPhone does not shake for a web page), a real projector and its sound, a clicker, an iPhone with iOS 15 (only a current WebKit on a computer), LINE's own browser, Firefox, the server on Cloudflare itself, and the example file opened in Excel itself. If the internet fails at the venue, the real party cannot be played.
- Gift board: a real projector, a presentation clicker, sound in the room, Safari, Firefox, and a file saved by Excel itself.

## Ideas, not agreed

- Lucky draw, **find your other half**: each phone shows half of a word, the two halves look for each other in the room, and the fastest pairs win.
- Gift board, guests follow along live on their phones: one Cloudflare Durable Object per party with WebSockets and its built-in SQLite. Phones only watch, receive only revealed pairs, and see short names. The board keeps working if the network fails. It needs a change to the content security policy, and the owner's approval to put names on a server.
