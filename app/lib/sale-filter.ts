export const saleFilters = ['sale', 'full-price', 'all'] as const;
export type SaleFilter = (typeof saleFilters)[number];

type SaleProduct = {
  originalPrice: number | null;
  salePrice: number;
  onSale: boolean | null;
};

export function matchesSaleFilter(product: SaleProduct, filter: SaleFilter): boolean {
  if (filter === 'all') return true;

  const hasDiscount = product.originalPrice !== null && product.originalPrice > product.salePrice;
  if (hasDiscount || product.onSale === true) return filter === 'sale';
  if (product.onSale === false) return filter === 'full-price';
  return false;
}
