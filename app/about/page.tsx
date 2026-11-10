import type { Metadata } from "next";

export const metadata: Metadata = { title: "O sklepie" };

export default function AboutPage() {
  return (
    <>
      <h1>O sklepie</h1>
      <p>
        To jest sklep komputerowy tworzony na laboratoriach u dr inż. Lempy. Znajdować się tu będą najlepsze jakościowo oraz cenowo części komputerowe. :)
      </p>
      <h2>Technologie</h2>
      <p>Next.js (App Router), TypeScript, ESLint.</p>
    </>
  );
}