import {
  PRODUCT_TYPES,
  type ProductCriteria,
} from "./types";

const MAX_ID = 2147483647;
const ID_RE = /^[1-9][0-9]*$/; // cyfry dziesiętne, bez znaku i zer wiodących

/** Cała wartość tekstowa + Number.isSafeInteger + zakres. Zwraca null, gdy niepoprawne. */
export function parseProductId(raw: string): number | null {
  if (!ID_RE.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 1 || n > MAX_ID) return null;
  return n;
}

export const TYPE_OPTIONS = ["all", ...PRODUCT_TYPES] as const;
export const STOCK_OPTIONS = ["all", "available", "unavailable"] as const;
export const SORT_OPTIONS = ["name", "newest"] as const;

export type TypeOption = (typeof TYPE_OPTIONS)[number];
export type StockOption = (typeof STOCK_OPTIONS)[number];
export type SortOption = (typeof SORT_OPTIONS)[number];

export interface CatalogParams {
  type: TypeOption;
  stock: StockOption;
  sort: SortOption;
}

/** Tak wygląda obiekt searchParams w stronie serwerowej. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

export interface ParsedCatalogParams {
  params: CatalogParams;
  /** nazwy parametrów, których błędną wartość zastąpiono domyślną */
  invalid: Array<keyof CatalogParams>;
}

function parseOne<T extends string>(
  raw: string | string[] | undefined,
  allowed: readonly T[],
  fallback: T,
): { value: T; invalid: boolean } {
  if (raw === undefined) return { value: fallback, invalid: false };
  // tablica (powtórzony klucz), pusty tekst albo nieznana wartość → domyślna
  if (typeof raw !== "string" || !(allowed as readonly string[]).includes(raw)) {
    return { value: fallback, invalid: true };
  }
  return { value: raw as T, invalid: false };
}

export function parseCatalogParams(raw: RawSearchParams): ParsedCatalogParams {
  const type = parseOne(raw.type, TYPE_OPTIONS, "all");
  const stock = parseOne(raw.stock, STOCK_OPTIONS, "all");
  const sort = parseOne(raw.sort, SORT_OPTIONS, "name");

  const invalid: Array<keyof CatalogParams> = [];
  if (type.invalid) invalid.push("type");
  if (stock.invalid) invalid.push("stock");
  if (sort.invalid) invalid.push("sort");

  return {
    params: { type: type.value, stock: stock.value, sort: sort.value },
    invalid,
  };
}

/** Zwalidowane ustawienia → typowane kryteria repozytorium ("all" = brak filtra). */
export function toCriteria(p: CatalogParams): ProductCriteria {
  return {
    type: p.type === "all" ? undefined : p.type,
    stock: p.stock === "all" ? undefined : p.stock,
    sort: p.sort,
  };
}