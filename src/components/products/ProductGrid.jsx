import ProductCard from './ProductCard';

export default function ProductGrid({ products, featured = false }) {
  return <div className={`product-grid ${featured ? 'product-grid--featured' : ''}`}>
    {products.map((product) => <ProductCard key={product.id} product={product} />)}
  </div>;
}
