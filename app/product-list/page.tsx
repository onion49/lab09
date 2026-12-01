import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { connection } from "next/server";
import { formatPrice, TYPE_LABELS } from "@/lib/format";
import {
  parseCatalogParams,
  toCriteria,
  type RawSearchParams,
} from "@/lib/products/params";
import { getProducts } from "@/lib/products/repository";
import { CatalogFilters } from "./catalog-filters";

export const metadata: Metadata = { title: "Produkty" };

const INVALID_LABELS = {
  type: "kategoria",
  stock: "dostępność",
  sort: "sortowanie",
} as const;

export default async function ProductListPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await connection();
  const { params, invalid } = parseCatalogParams(await searchParams);
  const products = await getProducts(toCriteria(params));

  return (
    <>
      <h1>Katalog produktów</h1>

      <CatalogFilters params={params} />

      {invalid.length > 0 && (
        <p role="status" className="notice">
          Pominięto błędne ustawienie:{" "}
          {invalid.map((k) => INVALID_LABELS[k]).join(", ")}. Użyto wartości
          domyślnej.
        </p>
      )}

      {products.length === 0 ? (
        <p>
          Brak produktów spełniających kryteria.{" "}
          <Link href="/product-list">Wyczyść filtry</Link>
        </p>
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
                <h2>
                  <Link href={`/product-list/${p.id}`}>{p.name}</Link>
                </h2>
                <p>Kategoria: {TYPE_LABELS[p.type]}</p>
                <p>Cena: {formatPrice(p.price)}</p>
                <p>
                  {p.amount > 0
                    ? `Dostępny (${p.amount} szt.)`
                    : "Niedostępny"}
                </p>
                <AddToCartButton productId={p.id} availableAmount={p.amount} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}