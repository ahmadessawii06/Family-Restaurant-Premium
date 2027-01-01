// What a meal can be built with: the sides and the drinks, recognised by their category's icon.
const EXTRA_ICONS = ['fries', 'cup'];

/** Cut-out pictures, by dish. `tall` ones stand beside the plate; the rest go in front of it. `size` is a share of the plate. */
const CUTOUTS = {
  khbz: { file: 'bread', size: 0.3 },
  'albh-sws-barbkyw': { file: 'sauce-barbecue', size: 0.3 },
  'albh-sws-swyt-tshyly': { file: 'sauce-sweet', size: 0.3 },
  'albh-sws-tshyly-har': { file: 'sauce-hot', size: 0.3 },
  'albh-sws-jbnh-tshydr': { file: 'sauce-cheddar', size: 0.3 },
  'golden-fries': { file: 'fries', size: 0.46 },
  kwkakwla330m: { file: 'can-coke', size: 0.21, tall: true },
  'kwkakwla-zyrw-330m': { file: 'can-coke-zero', size: 0.19, tall: true },
  'kwkakwla-ltr-wrba': { file: 'bottle', size: 0.215, tall: true },
  'tshat-kwla': { file: 'can-chat', size: 0.215, tall: true },
  'tshat-zyrw': { file: 'can-chat-zero', size: 0.21, tall: true },
  'tshat-lymwn-wnana': { file: 'can-chat-lemon', size: 0.21, tall: true },
};
// What falls into the bucket for each kind of meal.
const PIECES = { drumstick: 'drumstick', crispy: 'strip', flame: 'wing', sandwich: 'sandwich' };

const picture = (file) => `/images/builder/${file}.webp`;
export const BUCKET = { back: picture('bucket-back'), front: picture('bucket-front'), lid: picture('bucket-lid') };

/** A dish as it stands on the table. One added later in the admin area has no cut-out, so it comes on its own plate. */
export function getCutout(product) {
  const cutout = CUTOUTS[product.id];
  return cutout ? { src: picture(cutout.file), size: cutout.size, tall: !!cutout.tall } : { src: product.image, size: 0.28, tall: false, plate: true };
}

export function isExtra(product, categories) {
  return EXTRA_ICONS.includes(categories.find((category) => category.id === product.categoryId)?.icon);
}
export function getExtras(products, categories) {
  const order = categories.filter((category) => EXTRA_ICONS.includes(category.icon)).map((category) => category.id);
  return order.flatMap((id) => products.filter((product) => product.categoryId === id && product.isAvailable));
}

/** The pictures that fall into the bucket: the meal's own pieces first, then a few of its extras. */
export function getPieces(product, categories, extras, quantity = 1) {
  const icon = categories.find((category) => category.id === product.categoryId)?.icon;
  const own = PIECES[icon] ? { src: picture(PIECES[icon]), size: 0.5 } : getCutout(product);
  const count = PIECES[icon] && icon !== 'sandwich' ? 6 : Math.min(quantity, 4);
  return [...Array.from({ length: count }, () => own), ...extras.slice(0, 6).map(getCutout)];
}

// Where extras stand, measured in plates from the plate's middle: [across, down to the item's foot].
const SIDES = [[-0.64, 0.4], [0.64, 0.4], [-0.5, 0.56], [0.5, 0.56], [-0.78, 0.58], [0.78, 0.58]];
const FRONT = [[0, 0.66], [-0.31, 0.63], [0.31, 0.63], [-0.16, 0.82], [0.16, 0.82], [-0.47, 0.8], [0.47, 0.8], [0, 0.98]];
/** Gives each item a place. Once a spot is taken by every place, the rest are only counted, not drawn. */
export function arrange(items) {
  const used = { sides: 0, front: 0 };
  return items.flatMap((item) => {
    const zone = item.cutout.tall ? 'sides' : 'front';
    const spot = (zone === 'sides' ? SIDES : FRONT)[used[zone]];
    used[zone] += 1;
    return spot ? [{ ...item, x: spot[0], y: spot[1] }] : [];
  });
}

/** The order so far: the meal, times its quantity, plus every extra once. */
export function getBuildTotal(price, quantity, extras) {
  return (Math.round(price * 100) * quantity + extras.reduce((sum, extra) => sum + Math.round(extra.price * 100), 0)) / 100;
}
