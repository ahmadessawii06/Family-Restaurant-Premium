import { useCart } from '../../context/CartContext';
import { useMenu } from '../../context/MenuContext';
import ProductCard from '../products/ProductCard';
import ProductGrid from '../products/ProductGrid';

export function OfferCard({ offer }) {
  const { products } = useMenu();
  const product = products.find((entry) => entry.id === offer.productId && entry.isAvailable);
  return product ? <ProductCard product={product} offer={offer} /> : null;
}

export default function OffersSection() {
  const { products } = useMenu();
  const { activeOffers } = useCart();
  const availableOffers = activeOffers.filter((offer) => products.some((product) => product.id === offer.productId && product.isAvailable));
  if (availableOffers.length) return (
    <section className="offers-section" aria-labelledby="offers-title">
      <div className="section-heading"><h2 id="offers-title">عرض اليوم</h2><p>لفترة محدودة</p></div>
      <div className="product-grid offer-grid">{availableOffers.map((offer) => <OfferCard key={offer.id} offer={offer} />)}</div>
    </section>
  );
  const featured = products.filter((product) => product.isFeatured && product.isAvailable);
  if (!featured.length) return null;
  return (
    <section className="featured-section" aria-labelledby="featured-title">
      <div className="section-heading"><h2 id="featured-title">وجباتنا المميّزة</h2><p>اختار وجبتك وضيفها للسلة</p></div>
      <ProductGrid products={featured} featured />
    </section>
  );
}
