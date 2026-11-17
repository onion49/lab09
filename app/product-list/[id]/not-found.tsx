import Link from "next/link";

export default function ProductNotFound() {
  return (
    <>
      <h1>Nie znaleziono produktu</h1>
      <p>Produkt o takim identyfikatorze nie istnieje.</p>
      <p>
        <Link href="/product-list">Wróć do katalogu</Link>
      </p>
    </>
  );
}