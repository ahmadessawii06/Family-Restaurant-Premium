import { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useMenu } from '../../context/MenuContext';
import { prefersReducedMotion } from '../../utils/motion';
import FoodIcon from '../ui/FoodIcon';
import SafeImage from '../ui/SafeImage';

export function CategoryCard({ category, selected, onSelect }) {
  return (
    <a href={`#category-${category.id}`} className={`category-card ${selected ? 'is-selected' : ''}`} aria-current={selected ? 'location' : undefined} onClick={() => onSelect(category.id)}>
      <SafeImage src={category.image} width="40" height="40" fallback={<span className="category-fallback"><FoodIcon name={category.icon} /></span>} />
      <span>{category.name}</span>
    </a>
  );
}

export default function CategorySection({ selected, onSelect, query, onQuery }) {
  const { categories } = useMenu();
  const strip = useRef();
  const input = useRef();

  // Keep the current category in view inside the strip, without moving the page.
  useEffect(() => {
    const active = strip.current?.querySelector('.is-selected');
    if (!active) return;
    const outer = strip.current.getBoundingClientRect();
    const inner = active.getBoundingClientRect();
    strip.current.scrollBy({ left: inner.left + inner.width / 2 - outer.left - outer.width / 2, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
  }, [selected]);

  return (
    <section className="category-section" aria-labelledby="categories-title">
      <h2 className="sr-only" id="categories-title">تصفح أصنافنا</h2>
      <form className="menu-search" role="search" onSubmit={(event) => { event.preventDefault(); input.current?.blur(); }}>
        <Search size={20} aria-hidden="true" />
        <input ref={input} type="search" value={query} onChange={(event) => onQuery(event.target.value)} aria-label="ابحث في المنيو" placeholder="دوّر على أكلتك" autoComplete="off" enterKeyHint="search" maxLength={60} />
        {query && <button type="button" aria-label="مسح البحث" onClick={() => { onQuery(''); input.current?.focus(); }}><X size={18} aria-hidden="true" /></button>}
      </form>
      <nav ref={strip} className="category-strip" aria-label="تصفح أصنافنا">
        {categories.map((category) => <CategoryCard key={category.id} category={category} selected={!query && selected === category.id} onSelect={onSelect} />)}
      </nav>
    </section>
  );
}
