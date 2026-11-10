export const PRODUCT_TYPES = ["cpu", "gpu", "ram", "disk"] as const;

export type ProductType = (typeof PRODUCT_TYPES)[number];

export interface Product {
  id: number;
  code: string;
  name: string;
  type: ProductType;
  /** cena w groszach */
  price: number;
  /** stan w sztukach */
  amount: number;
  description: string;
  /** UTC, YYYY-MM-DDTHH:mm:ss.sssZ */
  date: string;
  image: string;
}