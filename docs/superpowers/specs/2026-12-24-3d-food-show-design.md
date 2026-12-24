# Scroll-driven 3D food opening

**Why:** the home page should open with strong scroll-driven motion, told with the restaurant's own food, without slowing down people who came to order. The first version modelled the food by hand (kept on `feat/3d-bucket-show`). The second moved flat photo cut-outs, which looked like cut-outs. This one is real 3D whose surfaces come from the menu photos.

## What the visitor sees

One red studio with a glossy floor. The camera travels through it as the page scrolls.

1. The steaming bucket stands between «صحتين» and «وعافية». A hint asks the visitor to scroll.
2. Chicken leaps out and tumbles; the camera circles, then the pieces rush past.
3. From above: fries rain onto a plate and one is dunked in ketchup.
4. Filmed cola fills a glass, with the 3D can beside it.
5. Fries, cola, bread and sauces land around the bucket. The existing turning table follows and picks the category.

«اطلب الآن» is always on screen and jumps straight to the menu.

## How it works

- `scripts/show-models/build.mjs` turns the cut-out menu photos in `scripts/show-models/photos` into closed solids (`public/images/show/food.bin`) and unrolls the bucket, can and cup photos into textures. Run it again after changing a photo.
- `models.js` holds shapes and materials, `scene.js` the camera path, lights and timing.
- The fries are shaped in code; their surface comes from a frame of Mixkit clip 3535. The cola is Mixkit clip 5095, 60 frames, with a `-tall` crop for upright phones. Both are marked "Stock Video Free License" on mixkit.co.
- Phones get a smaller shadow map and no floor reflection. Resolution drops when frames are slow, and rendering stops off screen.

## Rules

- Cart, checkout, search and admin do not change.
- The show is skipped, leaving the turning-table hero, when: reduced motion or data saving is on, WebGL is missing or software-only, the code or the models fail to load, the link points at a category or dish, or the visitor already left the home page in this visit.
