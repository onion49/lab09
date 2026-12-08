import "dotenv/config";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { nameSortKey } from "../lib/products/query";
import type { ProductType } from "../lib/products/types";
import { validateProducts } from "../lib/products/validate";

const CATEGORIES: ReadonlyArray<{ code: ProductType; name: string }> = [
  { code: "cpu", name: "Procesory" },
  { code: "gpu", name: "Karty graficzne" },
  { code: "ram", name: "Pamięć RAM" },
  { code: "disk", name: "Dyski" },
];

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Brak zmiennej środowiskowej DATABASE_URL");
  }

  const rawJson = await readFile(
    resolve(process.cwd(), "data/products.json"),
    "utf8",
  );
  const products = validateProducts(JSON.parse(rawJson));

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    await prisma.$transaction(
      async (tx) => {
        const categoryIdByCode = new Map<string, number>();

        for (const cat of CATEGORIES) {
          const saved = await tx.category.upsert({
            where: { code: cat.code },
            update: { name: cat.name },
            create: { code: cat.code, name: cat.name },
          });
          categoryIdByCode.set(saved.code, saved.id);
        }

        for (const p of products) {
          const categoryId = categoryIdByCode.get(p.type);
          if (categoryId === undefined) {
            throw new Error(`Nieznana kategoria produktu ${p.id}: ${p.type}`);
          }

          const data = {
            code: p.code,
            name: p.name,
            nameSortKey: nameSortKey(p.name),
            description: p.description,
            image: p.image,
            price: p.price,
            amount: p.amount,
            date: new Date(p.date),
            categoryId,
          };

          await tx.product.upsert({
            where: { id: p.id },
            update: data,
            create: { id: p.id, ...data },
          });
        }
      },
      {
        maxWait: 15_000,
        timeout: 60_000,
      },
    );

    const [categoriesCount, productsCount] = await Promise.all([
      prisma.category.count(),
      prisma.product.count(),
    ]);
    console.log(
      `Seed zakończony: ${categoriesCount} kategorii, ${productsCount} produktów.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Błąd seeda:", err);
  process.exit(1);
});
