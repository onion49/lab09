import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { formatPrice, TYPE_LABELS } from "@/lib/format";
import { getProducts } from "@/lib/products/repository";
import type { SortOrder } from "@/lib/products/types";

export const metadata: Metadata = { title: "Produkty" };

const SORT_LABELS: Record<SortOrder, string> = {
  name: "Nazwa A–Z",
  newest: "Najnowsze",
};

function parseSort(value: string | string[] | undefined): SortOrder {
  return value === "newest" ? "newest" : "name";
}

export default async function ProductListPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string | string[] }>;
}) {
    //throw new Error("Wymuszona awaria");
  const sort = parseSort((await searchParams).sort);
  const products = await getProducts({ sort });

  return (
    <>
      <h1>Katalog produktów</h1>

      <nav aria-label="Sortowanie" className="sort-nav">
        <span>Sortuj:</span>
        {(Object.keys(SORT_LABELS) as SortOrder[]).map((key) => (
          <Link
            key={key}
            href={`/product-list?sort=${key}`}
            aria-current={key === sort ? "true" : undefined}
          >
            {SORT_LABELS[key]}
          </Link>
        ))}
      </nav>

      {products.length === 0 ? (
        <p>Brak produktów do wyświetlenia.</p>
      ) : (
        <>
          <p>Liczba produktów: {products.length}</p>
          <ul className="product-grid">
            {products.map((p) => (
              <li key={p.id} className="product-card">
                <Image
                  src={p.image}
                  alt={`${TYPE_LABELS[p.type]} – grafika poglądowa`}
                  width={120}
                  height={90}
                />
                <h2>{p.name}</h2>
                <p>Kategoria: {TYPE_LABELS[p.type]}</p>
                <p>Cena: {formatPrice(p.price)}</p>
                <p>
                  {p.amount > 0
                    ? `Dostępny (${p.amount} szt.)`
                    : "Niedostępny"}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}