import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { maybeFail } from "@/lib/debug-fail"; // FAIL-TEST
import { formatDate, formatPrice, TYPE_LABELS } from "@/lib/format";
import { loadProductByRawId } from "@/lib/products/load";
import { getProductById, getProducts } from "@/lib/products/repository";

type Props = { params: Promise<{ id: string }> };

// Rozszerzenie: prerenderujemy 10 najnowszych produktów.
export async function generateStaticParams() {
  const products = await getProducts({ sort: "newest" });
  return products.slice(0, 10).map((p) => ({ id: String(p.id) }));
}

// true = pozostałe ID renderują się na żądanie (false dałoby 404 dla istniejących produktów)
export const dynamicParams = true;

const loadProduct = cache((rawId: string) =>
  loadProductByRawId(rawId, { getProductById }),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  maybeFail("metadata"); // FAIL-TEST
  const { id } = await params;
  const product = await loadProduct(id);
  if (!product) return { title: "Nie znaleziono produktu" };
  return { title: product.name };
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params;
  maybeFail("details"); // FAIL-TEST
  const product = await loadProduct(id);
  if (!product) notFound();

  return (
    <article className="product-detail">
      <p>
        <Link href="/product-list">← Wróć do katalogu</Link>
      </p>
      <h1>{product.name}</h1>
      <Image
        src={product.image}
        alt={`${TYPE_LABELS[product.type]} – grafika poglądowa`}
        width={400}
        height={300}
      />
      <dl>
        <dt>Kod</dt>
        <dd>{product.code}</dd>
        <dt>Kategoria</dt>
        <dd>{TYPE_LABELS[product.type]}</dd>
        <dt>Opis</dt>
        <dd>{product.description}</dd>
        <dt>Cena</dt>
        <dd>{formatPrice(product.price)}</dd>
        <dt>Dostępność</dt>
        <dd>
          {product.amount > 0
            ? `Dostępny (${product.amount} szt.)`
            : "Niedostępny (stan: 0 szt.)"}
        </dd>
        <dt>Data</dt>
        <dd>
          <time dateTime={product.date}>{formatDate(product.date)}</time>
        </dd>
      </dl>
    </article>
  );
}