/** Folds common Arabic spelling variants so «بطاطه» finds «بطاطا» and «4» finds «٤». */
export function normalizeSearch(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/[ئى]/g, 'ي')
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036F]/g, '')
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 1632))
    .replace(/[ةه](?=[^\p{L}]|$)/gu, 'ا')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function searchProducts(products, categories, query) {
  const words = normalizeSearch(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const names = new Map(categories.map((category) => [category.id, category.name]));
  return products.filter((product) => {
    const text = normalizeSearch(`${product.name} ${product.description} ${product.badge || ''} ${names.get(product.categoryId) || ''} ${product.isSpicy ? 'حار' : ''}`);
    return words.every((word) => text.includes(word));
  });
}
