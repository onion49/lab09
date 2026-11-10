import { describe, expect, it } from "vitest";
import rawProducts from "../data/products.json";
import { createProductRepository, queryProducts } from "../lib/products/query";
import type { Product } from "../lib/products/types";
import {
  ProductValidationError,
  validateProducts,
} from "../lib/products/validate";
import {
  NAME_ORDER_EXPECTED_IDS,
  NAME_ORDER_FIXTURE,
} from "./fixtures/name-order";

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

const ids = (list: Product[]) => list.map((p) => p.id);

describe("sortowanie po nazwie", () => {
  it("zachowuje kolejność z fixture'a i rozstrzyga remisy po id", () => {
    const input = NAME_ORDER_FIXTURE.map(([id, name]) =>
      makeProduct(id, { name }),
    );
    expect(ids(queryProducts(input, { sort: "name" }))).toEqual(
      NAME_ORDER_EXPECTED_IDS,
    );
  });

  it("traktuje równoważne zapisy Unicode jako ten sam klucz", () => {
    const input = [
      makeProduct(2, { name: "A\u0328" }),
      makeProduct(1, { name: "Ą" }),
    ];
    expect(ids(queryProducts(input, { sort: "name" }))).toEqual([1, 2]);
  });

  it("nie mutuje wejściowego zbioru", () => {
    const input = Object.freeze(
      NAME_ORDER_FIXTURE.map(([id, name]) => makeProduct(id, { name })),
    );
    const before = structuredClone(input);
    expect(() => queryProducts(input, { sort: "name" })).not.toThrow();
    expect(input).toEqual(before);
  });
});

describe("sortowanie newest", () => {
  it("sortuje malejąco po czasie, remisy po id rosnąco", () => {
    const input = [
      makeProduct(1, { date: "2026-01-01T00:00:00.000Z" }),
      makeProduct(2, { date: "2026-03-01T00:00:00.000Z" }),
      makeProduct(4, { date: "2026-03-01T00:00:00.000Z" }),
      makeProduct(3, { date: "2026-02-01T00:00:00.000Z" }),
    ];
    expect(ids(queryProducts(input, { sort: "newest" }))).toEqual([2, 4, 3, 1]);
  });
});

describe("filtry", () => {
  const input = [
    makeProduct(1, { amount: 0, type: "gpu" }),
    makeProduct(2, { amount: 3, type: "gpu" }),
    makeProduct(3, { amount: 0, type: "ram" }),
    makeProduct(4, { amount: 7, type: "cpu" }),
  ];

  it("filtruje dostępne", () => {
    expect(ids(queryProducts(input, { stock: "available" }))).toEqual([2, 4]);
  });

  it("filtruje niedostępne", () => {
    expect(ids(queryProducts(input, { stock: "unavailable" }))).toEqual([1, 3]);
  });

  it("filtruje po kategorii", () => {
    expect(ids(queryProducts(input, { type: "gpu" }))).toEqual([1, 2]);
  });

  it("łączy filtry", () => {
    expect(
      ids(queryProducts(input, { type: "gpu", stock: "available" })),
    ).toEqual([2]);
  });

  it("zwraca pustą tablicę, gdy nic nie pasuje", () => {
    expect(queryProducts(input, { type: "disk" })).toEqual([]);
  });
});

describe("repozytorium", () => {
  const repo = createProductRepository([makeProduct(1), makeProduct(2)]);

  it("zwraca produkt po id", async () => {
    expect((await repo.getProductById(2))?.id).toBe(2);
  });

  it("zwraca null dla nieznanego id", async () => {
    expect(await repo.getProductById(999)).toBeNull();
  });

  it("getProducts zwraca pustą tablicę zamiast wyjątku", async () => {
    expect(await repo.getProducts({ type: "ram" })).toEqual([]);
  });
});

describe("walidator", () => {
  it("przyjmuje poprawne dane", () => {
    expect(validateProducts([makeProduct(1), makeProduct(2)])).toHaveLength(2);
  });

  it("odrzuca duplikat id", () => {
    expect(() =>
      validateProducts([makeProduct(1), makeProduct(1, { code: "CODE000002" })]),
    ).toThrow(ProductValidationError);
  });

  it("odrzuca duplikat code", () => {
    expect(() =>
      validateProducts([makeProduct(1), makeProduct(2, { code: "CODE000001" })]),
    ).toThrow(ProductValidationError);
  });

  it("odrzuca ujemną cenę", () => {
    expect(() => validateProducts([makeProduct(1, { price: -1 })])).toThrow(
      ProductValidationError,
    );
  });

  it("odrzuca 2147483648 w polu liczbowym", () => {
    expect(() =>
      validateProducts([makeProduct(1, { amount: 2147483648 })]),
    ).toThrow(ProductValidationError);
  });

  it("odrzuca niepoprawne daty", () => {
    for (const date of [
      "2026-02-30T10:00:00.000Z",
      "2026-13-01T10:00:00.000Z",
      "2026-01-01",
      "2026-01-01T10:00:00Z",
    ]) {
      expect(() => validateProducts([makeProduct(1, { date })])).toThrow(
        ProductValidationError,
      );
    }
  });

  it("odrzuca nazwę z U+0000 i samymi spacjami", () => {
    expect(() =>
      validateProducts([makeProduct(1, { name: "a\u0000b" })]),
    ).toThrow(ProductValidationError);
    expect(() => validateProducts([makeProduct(1, { name: "   " })])).toThrow(
      ProductValidationError,
    );
  });
});

describe("wygenerowane dane (data/products.json)", () => {
  const products = validateProducts(rawProducts);

  it("ma 100 produktów, wszystkie kategorie i produkty o zerowym stanie", () => {
    expect(products).toHaveLength(100);
    expect(new Set(products.map((p) => p.type))).toEqual(
      new Set(["cpu", "gpu", "ram", "disk"]),
    );
    expect(products.some((p) => p.amount === 0)).toBe(true);
  });

  it("zawiera polskie znaki i identyczne nazwy z różnymi id", () => {
    expect(products.some((p) => /[ąćęłńóśźż]/i.test(p.name))).toBe(true);
    const names = products.map((p) => p.name);
    expect(new Set(names).size).toBeLessThan(names.length);
  });
});