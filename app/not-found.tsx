import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Nie znaleziono strony" };

export default function NotFound() {
  return (
    <>
      <h1>Nie znaleziono strony</h1>
      <p>Strona, której szukasz, nie istnieje.</p>
      <p>
        <Link href="/">Wróć na stronę główną</Link>
      </p>
    </>
  );
}