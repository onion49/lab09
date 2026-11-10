import type { Product, ProductCriteria, ProductRepository } from "./types";

/** Wspólny klucz nazwy: NFC + małe litery + NFC. */
export function nameSortKey(name: string): string {
  return name.normalize("NFC").toLowerCase().normalize("NFC");
}

export function queryProducts(
  products: readonly Product[],
  criteria: ProductCriteria = {},
): Product[] {
  const { type, stock, sort = "name" } = criteria;

  // filter tworzy nową tablicę, więc wejście nie jest mutowane
  const filtered = products.filter((p) => {
    if (type !== undefined && p.type !== type) return false;
    if (stock === "available" && p.amount <= 0) return false;
    if (stock === "unavailable" && p.amount !== 0) return false;
    return true;
  });

  const keyed = filtered.map((product) => ({
    product,
    key: Buffer.from(nameSortKey(product.name), "utf8"),
    time: new Date(product.date).getTime(),
  }));

  if (sort === "newest") {
    keyed.sort((a, b) => b.time - a.time || a.product.id - b.product.id);
  } else {
    keyed.sort(
      (a, b) => Buffer.compare(a.key, b.key) || a.product.id - b.product.id,
    );
  }

  return keyed.map((k) => k.product);
}

export function createProductRepository(
  products: readonly Product[],
): ProductRepository {
  return {
    async getProducts(criteria) {
      return queryProducts(products, criteria);
    },
    async getProductById(id) {
      return products.find((p) => p.id === id) ?? null;
    },
  };
}