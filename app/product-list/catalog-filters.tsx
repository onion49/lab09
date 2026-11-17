import Link from "next/link";
import { TYPE_LABELS } from "@/lib/format";
import {
  SORT_OPTIONS,
  STOCK_OPTIONS,
  TYPE_OPTIONS,
  type CatalogParams,
} from "@/lib/products/params";

const TYPE_TEXT: Record<CatalogParams["type"], string> = {
  all: "Wszystkie kategorie",
  ...TYPE_LABELS,
};
const STOCK_TEXT: Record<CatalogParams["stock"], string> = {
  all: "Wszystkie",
  available: "Dostępne",
  unavailable: "Niedostępne",
};
const SORT_TEXT: Record<CatalogParams["sort"], string> = {
  name: "Nazwa A–Z",
  newest: "Najnowsze",
};

export function CatalogFilters({ params }: { params: CatalogParams }) {
  return (
    // key wymusza odtworzenie kontrolek, gdy zmieni się adres (np. po "Wyczyść")
    <form
      key={`${params.type}|${params.stock}|${params.sort}`}
      action="/product-list"
      method="get"
      className="filters"
    >
      <label>
        Kategoria
        <select name="type" defaultValue={params.type}>
          {TYPE_OPTIONS.map((o) => (
            <option key={o} value={o}>{TYPE_TEXT[o]}</option>
          ))}
        </select>
      </label>
      <label>
        Dostępność
        <select name="stock" defaultValue={params.stock}>
          {STOCK_OPTIONS.map((o) => (
            <option key={o} value={o}>{STOCK_TEXT[o]}</option>
          ))}
        </select>
      </label>
      <label>
        Sortowanie
        <select name="sort" defaultValue={params.sort}>
          {SORT_OPTIONS.map((o) => (
            <option key={o} value={o}>{SORT_TEXT[o]}</option>
          ))}
        </select>
      </label>
      <button type="submit">Zastosuj</button>
      <Link href="/product-list">Wyczyść filtry</Link>
    </form>
  );
}