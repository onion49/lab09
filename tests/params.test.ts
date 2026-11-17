import { describe, expect, it } from "vitest";
import {
  parseCatalogParams,
  parseProductId,
  toCriteria,
} from "../lib/products/params";

describe("parseProductId", () => {
  it("przyjmuje poprawne identyfikatory", () => {
    expect(parseProductId("1")).toBe(1);
    expect(parseProductId("42")).toBe(42);
    expect(parseProductId("2147483647")).toBe(2147483647);
  });

  it.each([
    "abc",
    "12abc",
    "0",
    "-1",
    "01",
    "+1",
    "1.5",
    "1e3",
    " 1",
    "1 ",
    "",
    "2147483648",
    "9007199254740993",
    "99999999999999999999",
  ])("odrzuca %j", (raw) => {
    expect(parseProductId(raw)).toBeNull();
  });
});

describe("parseCatalogParams", () => {
  it("poprawna kombinacja", () => {
    expect(
      parseCatalogParams({ type: "gpu", stock: "available", sort: "newest" }),
    ).toEqual({
      params: { type: "gpu", stock: "available", sort: "newest" },
      invalid: [],
    });
  });

  it("brak wartości → domyślne, bez komunikatu", () => {
    expect(parseCatalogParams({})).toEqual({
      params: { type: "all", stock: "all", sort: "name" },
      invalid: [],
    });
  });

  it("nieznana wartość → domyślna i informacja, reszta zachowana", () => {
    expect(parseCatalogParams({ type: "monitor", sort: "newest" })).toEqual({
      params: { type: "all", stock: "all", sort: "newest" },
      invalid: ["type"],
    });
  });

  it("pusty tekst → domyślna i informacja", () => {
    expect(parseCatalogParams({ stock: "" })).toEqual({
      params: { type: "all", stock: "all", sort: "name" },
      invalid: ["stock"],
    });
  });

  it("powtórzony klucz (przykład z instrukcji)", () => {
    expect(
      parseCatalogParams({ type: ["gpu", "cpu"], sort: "newest" }),
    ).toEqual({
      params: { type: "all", stock: "all", sort: "newest" },
      invalid: ["type"],
    });
  });

  it("ignoruje nieznane nazwy parametrów", () => {
    expect(parseCatalogParams({ foo: "bar", type: "ram" })).toEqual({
      params: { type: "ram", stock: "all", sort: "name" },
      invalid: [],
    });
  });

  it("wielkość liter ma znaczenie (GPU to wartość nieznana)", () => {
    expect(parseCatalogParams({ type: "GPU" }).invalid).toEqual(["type"]);
  });
});

describe("toCriteria", () => {
  it("'all' oznacza brak filtra", () => {
    expect(
      toCriteria({ type: "all", stock: "all", sort: "name" }),
    ).toEqual({ type: undefined, stock: undefined, sort: "name" });
  });

  it("przekazuje wybrane kryteria", () => {
    expect(
      toCriteria({ type: "gpu", stock: "available", sort: "newest" }),
    ).toEqual({ type: "gpu", stock: "available", sort: "newest" });
  });
});