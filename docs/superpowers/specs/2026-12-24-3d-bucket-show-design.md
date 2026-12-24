# 3D bucket show

**Why:** the home page should open with the kind of scroll-driven motion seen on kevin-ps5-showcase.netlify.app, told with the restaurant's own bucket, without slowing down people who came to order.

## What the visitor sees

One sticky full-screen canvas, driven by scroll. Each scene's floating sauce drops carry the next scene's colour and flood the screen when it arrives.

1. **Red:** sauce pours over the screen, the bucket rises between «صحتين» and «وعافية» with cola, bread, a dish of ketchup and the menu's sauces beside it. A hint asks the visitor to scroll.
2. **Butter:** the chicken bursts out of the bucket and circles it with the extras.
3. **Ketchup red:** a drumstick dunks into a dish of ketchup, between the menu's cheddar, chili and barbecue cups, bread and a cola can.
4. **Navy:** the visitor spins the bucket by dragging and shakes it.
5. **Gingham:** chicken and fries land on plates, and the cola, bread and sauces straight on a red table, seen from above. The existing turning table follows directly and picks the category.

«اطلب الآن» is always on screen and jumps straight to the menu.

## Rules

- Cart, checkout, search and admin do not change.
- The show is skipped, leaving the previous turning-table hero, when: reduced motion or data saving is on, WebGL is missing or software-only, the 3D code fails to load, the link points at a category or dish, or the visitor already left the home page in this visit.
- three.js loads in its own chunk, only when the show runs. Rendering stops off screen, and resolution drops on slow devices.
- Everything is modelled in code; the only images used are the existing logo and the menu's cola and barbecue photos, unrolled onto the can and the cup's lid.

## Approaches

- **Real 3D with three.js (chosen by the owner):** closest to the reference; heavier, and the chicken is modelled rather than photographed.
- **Layered photos:** lighter, but no real rotation and the photos need cut-outs.
