import type { ProductType } from "./products/types";

const priceFormatter = new Intl.NumberFormat("pl-PL", {
  style: "currency",
  currency: "PLN",
});

/** price w danych to grosze, w interfejsie pokazujemy złote */
export function formatPrice(grosze: number): string {
  return priceFormatter.format(grosze / 100);
}

export const TYPE_LABELS: Record<ProductType, string> = {
  cpu: "Procesor",
  gpu: "Karta graficzna",
  ram: "Pamięć RAM",
  disk: "Dysk",
};

const dateFormatter = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

/** Data z danych jest w UTC, więc pokazujemy ją jawnie jako UTC. */
export function formatDate(iso: string): string {
  return `${dateFormatter.format(new Date(iso))} UTC`;
}