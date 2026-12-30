# Status

Keep this page short. Remove what is done.

## Open

- **Not on the live site yet**: everything after pull request 8, which is the cut-paper look, Stop the clock in place of Push the chart, and the folder for each game. Waits for the owner to say "pub".
- **Cloudflare is not connected.** The owner does this: import the repository, name `lucky-draw`, root directory `game`, no build command, and a secret named `HOST_KEY`. Steps are in `game/README.md`.

## Not tested

- GitHub's own run of the tests: it first runs on the next pull request.
- Lucky draw: real phones on the venue's network, sound and shaking on many phones at once (an iPhone does not shake for a web page), a real projector and its sound, a clicker, Safari and Firefox, and the server on Cloudflare itself. If the internet fails at the venue, the real party cannot be played.
- Gift board: a real projector, a presentation clicker, sound in the room, Safari, Firefox, and a file saved by Excel itself.

## Ideas, not agreed

- Lucky draw, **find your other half**: each phone shows half of a word, the two halves look for each other in the room, and the fastest pairs win.
- Gift board, guests follow along live on their phones: one Cloudflare Durable Object per party with WebSockets and its built-in SQLite. Phones only watch, receive only revealed pairs, and see short names. The board keeps working if the network fails. It needs a change to the content security policy, and the owner's approval to put names on a server.
