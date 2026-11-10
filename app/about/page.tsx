import type { Metadata } from "next";

export const metadata: Metadata = { title: "O sklepie" };

export default function AboutPage() {
  return (
    <>
      <h1>O sklepie</h1>
      <p>
        Sklep komputerowy to projekt edukacyjny: katalog procesorów, kart
        graficznych, pamięci RAM i dysków. Dane są generowane lokalnie, a
        aplikacja powstaje etapami na kolejnych laboratoriach.
      </p>
      <h2>Technologie</h2>
      <p>Next.js (App Router), TypeScript, ESLint.</p>
    </>
  );
}