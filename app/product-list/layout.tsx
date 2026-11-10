import Link from "next/link";

export default function ProductListLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <nav aria-label="Okruszki" className="breadcrumb">
        <Link href="/product-list">Katalog</Link>
      </nav>
      {children}
    </>
  );
}