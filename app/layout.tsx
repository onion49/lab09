import { AuthControls } from "@/components/auth-controls";
import { NavLinks } from "@/components/nav-links";
import { getCurrentUser } from "@/lib/session";
import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Sklep komputerowy",
    template: "%s | Sklep komputerowy",
  },
  description:
    "Sklep z podzespołami komputerowymi – projekt na laboratorium Programowanie BackEnd (PK).",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();

  return (
    <html lang="pl">
      <body>
        <a className="skip-link" href="#main">
          Przejdź do treści
        </a>
        <header className="site-header">
          <Link className="brand" href="/">
            Sklep komputerowy
          </Link>
          <nav className="site-nav" aria-label="Główna nawigacja">
            <NavLinks />
          </nav>
          <AuthControls user={user} />
        </header>
        <main id="main" className="site-main">
          {children}
        </main>
        <footer className="site-footer">
          © 2026 Sklep komputerowy · projekt laboratoryjny, PK
        </footer>
      </body>
    </html>
  );
}