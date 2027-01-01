# The gang: drawing guide

Ten animals: cat, dog, cow, bear, bird, elephant, pig, lion, rabbit, deer. Colour makes every guest one of a kind.

The look: flat 2D, thick ink lines, plain flat colour like cut paper, googly eyes that do not match. Simple shapes, slightly wrong. Not smooth, not glossy, not 3D.

## Two drawings of each animal

- **Head**, for the crowd on the big screen, where a guest is small.
- **Full length**, on the guest's phone and on a winner's card. A winner unfolds from head to foot.

Both come from the same ears, marks and face, in `js/cast.js`.

## Colour

- `PAINT` holds ten main colours with two second colours each: 200 looks. A test checks that no two are the same.
- Guests are dealt a look by their number, from a pack that is always shuffled the same way. Nothing is saved, and every screen agrees.
- Among 100 guests, no two of the same animal share a main colour.
- A drawing uses `var(--m)` and `var(--s)`, never a fixed colour, for anything that is the animal's own. Fixed: ink, white, horns, antlers, the cow's muzzle and the beak.
- Dull or dark main colours sink into the dark ground. Keep them bright.

## Drawing

- An animal must be named from its shape alone, since any colour can land on it. Exaggerate the one feature that names it.
- The middle of the head is 0 0. Keep within 100 to each side and 114 up.
- Outline 7.5, details 5 or 6, round caps. Curves, not straight lines. No gradients, shadows or text.
- Four moods: idle, happy, nervous, out. Eyes are shared. The pig has no mouth; its ears and snout show the mood.
- The lion's mane goes all the way round the head, full length too.

## The presenter

A shark, in `js/presenter.js`. It is not a guest: nobody is ever dealt a shark. The owner chose it over a whale shark and a panda.

- **Kind, not sly.** Round eyes of one size that look straight at you, an even smile, two round teeth far apart. No eyebrows, no half-closed eyes, no smile to one side, no row of points.
- **Fins for hands.** Broad where they leave the body, round at the tip, no fingers. One fin curls round the microphone.
- **The parts of a real shark**: one fin on the back that leans, gills before the fins, a tail with a larger upper half, blue above and white below.
- **Always the same colours**, with a red bow tie, a yellow microphone and an edge of white paper, so that it stands out from the guests on every ground.
- Three poses: `talk`, `wait` (before a result) and `cheer`.
- **When it comes**: waiting for guests, the rules, before the winners, small in a corner while lights go out, each prize, the end. Lights out and the scene before the winners are only in Stop the clock so far, and so are prizes that open one by one (`opens`). Never while a guest has something to press; a test checks it.
- With a big screen it is only there, so that guests look up. Without one it is on the phones. While they wait for the first round a phone shows the guest's own character alone.
