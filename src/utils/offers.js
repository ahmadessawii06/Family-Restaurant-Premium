export function getActiveOffers(offers, now = Date.now()) {
  const currentTime = new Date(now).getTime();
  return offers.filter((offer) => {
    const start = Date.parse(offer.startDate);
    const end = Date.parse(offer.endDate);
    return offer.isActive === true && Number.isFinite(start) && Number.isFinite(end)
      && start <= currentTime && currentTime <= end;
  });
}

/** What a customer sees and pays for a dish, with any active offer applied. */
export function getDishView(product, activeOffers = [], offer) {
  const effective = offer || activeOffers.find((entry) => entry.productId === product.id);
  return {
    title: effective?.title || product.name,
    description: effective?.description || product.description,
    image: effective?.image || product.image,
    price: effective ? Math.min(product.price, effective.offerPrice) : product.price,
    originalPrice: effective?.originalPrice ?? null,
    badge: effective ? 'عرض خاص' : product.badge,
    isOffer: !!effective,
  };
}
