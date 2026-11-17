"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Start" },
  { href: "/product-list", label: "Produkty" },
  { href: "/basket", label: "Koszyk" },
  { href: "/order-history", label: "Historia zamówień" },
  { href: "/about", label: "O sklepie" },
];

// "page" = dokładnie ta strona, "true" = jesteśmy głębiej w tej sekcji,
// granica segmentu (href + "/"), więc /product-list-xyz nie pasuje
function currentState(pathname: string, href: string): "page" | "true" | undefined {
  if (pathname === href) return "page";
  if (href !== "/" && pathname.startsWith(`${href}/`)) return "true";
  return undefined;
}

export function NavLinks() {
  const pathname = usePathname();
  return (
    <ul>
      {LINKS.map(({ href, label }) => (
        <li key={href}>
          <Link href={href} aria-current={currentState(pathname, href)}>
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}