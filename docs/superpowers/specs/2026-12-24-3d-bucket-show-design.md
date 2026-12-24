# 3D bucket show

**Why:** the home page should open with the kind of scroll-driven motion seen on kevin-ps5-showcase.netlify.app, told with the restaurant's own bucket, without slowing down people who came to order.

## What the visitor sees

One sticky full-screen canvas, driven by scroll. The food stands in front of a studio wall lit from behind it, and each scene's colour washes over the last.

1. **Red:** the colour washes down, the steaming bucket rises between «صحتين» and «وعافية» with the menu's bottles, cans, bread and sauces beside it. A hint asks the visitor to scroll.
2. **Butter:** the chicken bursts out of the bucket and circles it with the extras.
3. **Deep red:** a drumstick dunks into an open clear cup of barbecue sauce, with the cheddar, chili, bread, bottles and cans around it.
4. **Navy:** the visitor spins the bucket by dragging and shakes it.
5. **Gingham:** chicken, fries and salad land on seven plates, and the drinks, bread and sauces straight on a red table, seen from above. «شو جاي على بالك؟» follows directly: a row of the turning table's plates, one per category with its lowest price, to swipe through. A tap on a plate goes to that category. The idea comes from the owner's concept video.

«اطلب الآن» is always on screen and jumps straight to the menu.

## Rules

- Cart, checkout, search and admin do not change.
- The show is skipped, leaving the previous turning-table hero, when: reduced motion or data saving is on, WebGL is missing or software-only, the 3D code fails to load, the link points at a category or dish, or the visitor already left the home page in this visit.
- three.js loads in its own chunk, only when the show runs. Rendering stops off screen, and resolution drops on slow devices.
- The chicken, bread, fries and salad are 3D scans of real food (`public/models/show`, 1.6 MB; sources and licences in its `CREDITS.txt`, linked from the footer). A thigh is the scanned drumstick, shortened and widened.
- The bucket, table, drinks and sauces are modelled in code, using the existing logo. The cans (Coca-Cola, Chat Zero), the bottles (Sprite, Fanta, Coca-Cola) and the cheddar and chili sauces wear the menu's own photos, laid back over shapes traced from them; the can's lid and the bottle's cap come from 3D models. All three sauces come in the chili's clear ribbed cup, at the owner's request. The barbecue sauce is our own design, because the menu's photo shows it sealed.
- Nothing may pass through anything else: `layout.js` holds every standing place and is checked by a test, and `space.js` pushes flying items apart. Fries are heaped one by one, each resting on those below.
- `pieces.bin` is a plain uncompressed format on purpose: the server's security policy blocks the WebAssembly that compressed models need.

## Approaches

- **Real 3D with three.js (chosen by the owner):** closest to the reference; heavier, and needs scans for the food to look real.
- **Layered photos:** lighter, but no real rotation and the photos need cut-outs.
