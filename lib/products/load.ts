import { parseProductId } from "./params";
import type { Product, ProductRepository } from "./types";

/**
 * null = błędny format/zakres ID albo brak produktu.
 * Wyjątek repozytorium NIE jest łapany – to awaria, nie "brak produktu".
 */
export async function loadProductByRawId(
  rawId: string,
  repo: Pick<ProductRepository, "getProductById">,
): Promise<Product | null> {
  const id = parseProductId(rawId);
  if (id === null) return null;
  return repo.getProductById(id);
}