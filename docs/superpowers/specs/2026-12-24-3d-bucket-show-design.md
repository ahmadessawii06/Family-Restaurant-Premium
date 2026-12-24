# 3D bucket show

**Why:** the home page should open with the kind of scroll-driven motion seen on kevin-ps5-showcase.netlify.app, told with the restaurant's own bucket, without slowing down people who came to order.

## What the visitor sees

One sticky full-screen canvas, driven by scroll. The food stands in front of a studio wall lit from behind it, and each scene's colour washes over the last.

1. **Red:** the colour washes down, the steaming bucket rises between «صحتين» and «وعافية» with cola, bread, a dish of ketchup and the menu's sauces beside it. A hint asks the visitor to scroll.
2. **Butter:** the chicken bursts out of the bucket and circles it with the extras.
3. **Ketchup red:** a drumstick dunks into a dish of ketchup, between the menu's cheddar, chili and barbecue cups, bread and a cola can.
4. **Navy:** the visitor spins the bucket by dragging and shakes it.
5. **Gingham:** chicken and fries land on plates, and the cola, bread and sauces straight on a red table, seen from above. The existing turning table follows directly and picks the category.

«اطلب الآن» is always on screen and jumps straight to the menu.

## Rules

- Cart, checkout, search and admin do not change.
- The show is skipped, leaving the previous turning-table hero, when: reduced motion or data saving is on, WebGL is missing or software-only, the 3D code fails to load, the link points at a category or dish, or the visitor already left the home page in this visit.
- three.js loads in its own chunk, only when the show runs. Rendering stops off screen, and resolution drops on slow devices.
- The chicken, bread and fries are 3D scans of real food (`public/models/show`, 1.4 MB; sources and licences in its `CREDITS.txt`, linked from the footer). A thigh is the scanned drumstick, shortened and widened.
- The bucket, table, can and sauces are modelled in code, using the existing logo. The can and the cheddar, chili and barbecue cups wear the menu's own photos, laid back over shapes that match them; the can's lid comes from a 3D model. Fries are heaped one by one, each resting on those below.
- `pieces.bin` is a plain uncompressed format on purpose: the server's security policy blocks the WebAssembly that compressed models need.

## Approaches

- **Real 3D with three.js (chosen by the owner):** closest to the reference; heavier, and needs scans for the food to look real.
- **Layered photos:** lighter, but no real rotation and the photos need cut-outs.
