export interface CartItemView {
  id: number;
  productId: number;
  code: string;
  name: string;
  image: string;
  /** Aktualna cena jednostkowa w groszach */
  unitPrice: number;
  quantity: number;
  /** Wartość pozycji w groszach (unitPrice * quantity) */
  lineTotal: number;
  /** Aktualny stan magazynowy produktu */
  availableStock: number;
  /** Czy ilość w koszyku przekracza aktualny stan magazynowy */
  exceedsStock: boolean;
}

export interface CartView {
  items: CartItemView[];
  totalQuantity: number;
  /** Suma koszyka w groszach */
  totalPrice: number;
  hasStockIssues: boolean;
}

export type CartActionResult =
  | { ok: true }
  | { ok: false; error: string };