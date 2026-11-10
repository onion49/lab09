import type { ProductType } from "./products/types";

const priceFormatter = new Intl.NumberFormat("pl-PL", {
  style: "currency",
  currency: "PLN",
});


export function formatPrice(grosze: number): string {
  return priceFormatter.format(grosze / 100);
}

export const TYPE_LABELS: Record<ProductType, string> = {
  cpu: "Procesor",
  gpu: "Karta graficzna",
  ram: "Pamięć RAM",
  disk: "Dysk",
};