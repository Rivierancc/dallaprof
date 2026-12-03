import type { CashLine } from '@/lib/cash-bank';
import type { Product } from '@/lib/menu';
import { isCombo } from '@/lib/options';

// An offer on the product does not mean the customer bought the menu version.
export function isCashMenu(line: CashLine, product: Product): boolean {
  if (line.asMenu !== undefined) return line.asMenu && isCombo(product);
  return isCombo(product) && (product.combo_price === null || line.name !== product.name);
}