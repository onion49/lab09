import { describe, expect, it, vi } from "vitest";
import { loadProductByRawId } from "../lib/products/load";
import { parseCatalogParams, toCriteria } from "../lib/products/params";
import { queryProducts } from "../lib/products/query";
import type { Product } from "../lib/products/types";

function makeProduct(id: number, overrides: Partial<Product> = {}): Product {
  return {
    id,
    code: `CODE${String(id).padStart(6, "0")}`,
    name: `Produkt ${id}`,
    type: "cpu",
    price: 10000,
    amount: 5,
    description: "Opis",
    date: "2026-01-01T00:00:00.000Z",
    image: "/images/products/cpu.svg",
    ...overrides,
  };
}

describe("loadProductByRawId", () => {
  it("błędny format ID → null, bez odpytywania repozytorium", async () => {
    const getProductById = vi.fn();
    for (const raw of ["abc", "12abc", "0", "-1", "01", "2147483648"]) {
      expect(await loadProductByRawId(raw, { getProductById })).toBeNull();
    }
    expect(getProductById).not.toHaveBeenCalled();
  });

  it("poprawne, ale nieistniejące ID → null", async () => {
    const getProductById = vi.fn().mockResolvedValue(null);
    expect(await loadProductByRawId("99999", { getProductById })).toBeNull();
    expect(getProductById).toHaveBeenCalledWith(99999);
  });

  it("produkt ze stanem zero istnieje", async () => {
    const product = makeProduct(1, { amount: 0 });
    const getProductById = vi.fn().mockResolvedValue(product);
    expect(await loadProductByRawId("1", { getProductById })).toBe(product);
  });

  it("awaria repozytorium nie jest zamieniana na null", async () => {
    const getProductById = vi.fn().mockRejectedValue(new Error("awaria"));
    await expect(loadProductByRawId("1", { getProductById })).rejects.toThrow(
      "awaria",
    );
  });
});

describe("parametry URL → zapytanie repozytorium", () => {
  const input: readonly Product[] = Object.freeze([
    makeProduct(1, { type: "gpu", amount: 3, date: "2026-02-01T00:00:00.000Z" }),
    makeProduct(2, { type: "gpu", amount: 0, date: "2026-03-01T00:00:00.000Z" }),
    makeProduct(3, { type: "gpu", amount: 4, date: "2026-03-01T00:00:00.000Z" }),
    makeProduct(4, { type: "cpu", amount: 9, date: "2026-04-01T00:00:00.000Z" }),
  ]);

  it("type + stock + sort działają łącznie, bez mutowania wejścia", () => {
    const before = structuredClone(input);
    const { params } = parseCatalogParams({
      type: "gpu",
      stock: "available",
      sort: "newest",
    });
    const result = queryProducts(input, toCriteria(params));
    expect(result.map((p) => p.id)).toEqual([3, 1]);
    expect(input).toEqual(before);
  });

  it("kombinacja bez wyników daje pustą tablicę", () => {
    const { params } = parseCatalogParams({ type: "cpu", stock: "unavailable" });
    expect(queryProducts(input, toCriteria(params))).toEqual([]);
  });
});