/**
 * One dish for every category, shown on the plate the turning table uses for it.
 * The dish is the one in the category's picture, or the category's cheapest when the picture is not of a single dish.
 */
export function choosePicks(products, categories) {
  return categories.flatMap((category) => {
    const available = products.filter((product) => product.isAvailable && product.categoryId === category.id);
    if (!available.length) return [];
    const product = available.find(({ image }) => image === category.image)
      || available.reduce((cheapest, other) => (other.price < cheapest.price ? other : cheapest));
    return [{ product, category }];
  });
}

/** How many places an item is from the front of a loop, the short way round: 1 is next, -1 is the one before. */
export function stepsFromFront(index, front, count) {
  const ahead = (((index - front) % count) + count) % count;
  return ahead > count / 2 ? ahead - count : ahead;
}
