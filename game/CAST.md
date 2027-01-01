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

A goat, in `js/presenter.js`. It is not a guest: nobody is ever dealt a goat. The owner chose it. A shark was tried first, and the owner found it frightening: do not bring it back.

- **Kind.** Round eyes of one size that look at you, an even smile, a soft muzzle. No eyebrows, no half-closed eyes, no teeth.
- **What names it**: horns that curve outwards with two rings each, a pointed beard, ears to the side. The horns are short, at the owner's request.
- Two short, slim arms with black hooves, in proportion to the body, as the owner asked. One holds the microphone, and both stay clear of the ears. No tail: it got in the way of that arm.
- **Always the same colours**, with a red bow tie, a yellow microphone and an edge of white paper, so that it stands out from the guests on every ground.
- Three poses: `talk`, `wait` (before a result) and `cheer`.
- **When it comes**: waiting for guests, before the prizes, the end. **Never in the same picture as a winner**: the owner found it too close to them, and it took the eyes away. Not in the rules and not while lights go out either. The scene before the prizes belongs to games that open them one by one (`opens`), so far only Stop the clock. Never while a guest has something to press. Tests check both.
- With a big screen it is only there, so that guests look up. Without one it is on the phones. While they wait for the first round a phone shows the guest's own character alone.
