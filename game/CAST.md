# The gang: drawing guide

Every guest gets a character: Thai food, animals and party things that came alive. They read as one printed sticker sheet.

The look for 2027: a whole cast instead of one mascot, everyday objects with big personalities, googly eyes that do not match, thick ink lines, coarse print dots, shapes cut by hand and slightly wrong. Not smooth, not glossy, not 3D, not a copy of any toy brand.

## Shared, in `js/cast.js`. Never draw these yourself

White sticker edge, ink outline (8), print dots, eyes, mouth, cheeks, arms, hands, legs, feet, the four moods. This is what keeps the gang together.

## What a character brings

```js
Cast.add({
  id: 'boba', name: ['Bubble tea', 'ชานมไข่มุก'],
  parts: [{ d: 'M…Z', fill: Cast.C.coral }],   // closed outlines, back to front
  detailAfter: 0,                                // optional: detail goes right after this part
  detail: '<path …/>',                           // a few flat marks inside the body
  face: { x: 120, y: 120, s: 1 },                // the point between the eyes
  arms: [[x, y], [x, y]], legs: [[x, y], [x, y]], // where limbs leave the body: left, right
});
```

## Rules

- Likeness first. Before drawing, write down the real thing's proportions (tall or wide, where it is widest, what sticks out, what holds it up) and the three facts that make people say its name. Draw those facts large. If someone who was not told cannot name it at 64 px, it fails. Pointed things may be pointed: a durian has sharp thorns.
- Canvas 240 x 260. The body stays within x 28 to 214 and y 6 to 218. Its bottom reaches at least y 185. Legs start just inside the bottom edge, about 40 apart. Arms start just inside the side edges, a little below the face.
- One clear silhouette. Someone 20 metres away should name the food from the outline and colour alone. Exaggerate the one feature that names it.
- Soft and alive, never stiff. Build outlines from `Q` and `C` curves, not `L` lines. Bodies bulge, sag and lean as if made of dough: no straight side longer than 40, no mirrored halves, no sharp corners. The shared code then tilts, squashes and stretches the whole body per mood.
- 1 to 5 parts. No perfect circles or rectangles as bodies: draw paths, let sides lean by a few units, let corners be round but uneven.
- Flat fills from the palette `Cast.C` (white, cream, gold, orange, coral, red, pink, lilac, sky, mint, leaf, brown, bark) and ink `Cast.INK`. One extra colour is allowed for the main body when the food needs it.
- Detail: 3 to 14 marks, strokes 6 wide with round caps in ink, or flat fills without outline. No gradients, shine, shadows, text, ids or hair-thin lines.
- Keep the face area clear: about 110 wide and 85 tall around the face point (30 above it, 55 below). No detail behind the eyes or mouth. The body must be at least 110 wide there.
- Large thin parts such as straws and leaves use `dots: false`.
- Animals and other things with a trunk, beak or snout: draw it in `front`, over the face, with its own fill and an ink stroke of 7, and set `mouth: false` if it hides the mouth. The eyes stay clear.
- No faces, limbs, clothes, props or accessories that are not part of the food.
