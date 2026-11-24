import "dotenv/config";
import { execSync } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import rawProducts from "../data/products.json";
import { PrismaClient } from "../lib/generated/prisma/client";
import { createPrismaProductRepository } from "../lib/products/prisma-repository";
import { createProductRepository, nameSortKey } from "../lib/products/query";
import type { Product, ProductType } from "../lib/products/types";
import { validateProducts } from "../lib/products/validate";
import {
  NAME_ORDER_EXPECTED_IDS,
  NAME_ORDER_FIXTURE,
} from "./fixtures/name-order";

const testDbUrl = process.env.DATABASE_URL_TEST;
if (!testDbUrl) {
  throw new Error("Brak zmiennej środowiskowej DATABASE_URL_TEST");
}
if (testDbUrl === process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL_TEST musi wskazywać odrębną bazę niż DATABASE_URL",
  );
}

const expectedTestDbName = new URL(testDbUrl).pathname.replace(/^\//, "");
if (!expectedTestDbName.includes("test")) {
  throw new Error(
    `Nazwa bazy testowej powinna zawierać 'test' (otrzymano: ${expectedTestDbName})`,
  );
}

const adapter = new PrismaPg({ connectionString: testDbUrl });
const prisma = new PrismaClient({ adapter });
const prismaRepo = createPrismaProductRepository(prisma);

type CategoryIdMap = Record<ProductType, number>;

const CATEGORIES: ReadonlyArray<{ code: ProductType; name: string }> = [
  { code: "cpu", name: "Procesory" },
  { code: "gpu", name: "Karty graficzne" },
  { code: "ram", name: "Pamięć RAM" },
  { code: "disk", name: "Dyski" },
];

async function assertConnectedToTestDatabase(): Promise<void> {
  const rows = await prisma.$queryRaw<Array<{ current_database: string }>>`
    SELECT current_database()
  `;
  const activeDb = rows[0]?.current_database;
  if (activeDb !== expectedTestDbName) {
    throw new Error(
      `Przerwano czyszczenie: aktywna baza to "${activeDb}", oczekiwano "${expectedTestDbName}"`,
    );
  }
}

async function resetAndSeedCategories(): Promise<CategoryIdMap> {
  await assertConnectedToTestDatabase();
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Product", "Category" RESTART IDENTITY CASCADE;',
  );

  const ids = {} as CategoryIdMap;
  for (const cat of CATEGORIES) {
    const created = await prisma.category.create({ data: cat });
    ids[cat.code] = created.id;
  }
  return ids;
}

async function insertProducts(
  products: readonly Product[],
  categoryIds: CategoryIdMap,
): Promise<void> {
  for (const p of products) {
    const categoryId = categoryIds[p.type];
    if (categoryId === undefined) {
      throw new Error(`Brak kategorii ${p.type}`);
    }
    await prisma.product.create({
      data: {
        id: p.id,
        code: p.code,
        name: p.name,
        nameSortKey: nameSortKey(p.name),
        description: p.description,
        image: p.image,
        price: p.price,
        amount: p.amount,
        date: new Date(p.date),
        categoryId,
      },
    });
  }
}

beforeAll(async () => {
  execSync("npx --no-install prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: testDbUrl },
    stdio: "pipe",
  });
  await assertConnectedToTestDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Repozytorium Prisma – sortowanie, filtry i zgodność z adapterem JSON", () => {
  let categoryIds: CategoryIdMap;

  beforeEach(async () => {
    categoryIds = await resetAndSeedCategories();
  });

  it("odtwarza dokładnie kolejność NAME_ORDER_FIXTURE (COLLATE C + remisy po id)", async () => {
    const fixtureProducts: Product[] = NAME_ORDER_FIXTURE.map(([id, name]) => ({
      id,
      code: `FIX${String(id).padStart(7, "0")}`,
      name,
      type: "cpu",
      price: 10000,
      amount: 5,
      description: "Opis testowy",
      date: "2026-01-01T00:00:00.000Z",
      image: "/images/products/cpu.svg",
    }));

    await insertProducts(fixtureProducts, categoryIds);

    const fromDb = await prismaRepo.getProducts({ sort: "name" });
    const fromJson = await createProductRepository(fixtureProducts).getProducts({
      sort: "name",
    });

    expect(fromDb.map((p) => p.id)).toEqual(NAME_ORDER_EXPECTED_IDS);
    expect(fromDb).toEqual(fromJson);
  });

  it("traktuje kanonicznie równoważne znaki Unicode (NFC) jednakowo", async () => {
    const products: Product[] = [
      {
        id: 2,
        code: "UNI0000002",
        name: "A\u0328",
        type: "cpu",
        price: 1000,
        amount: 1,
        description: "Opis",
        date: "2026-01-01T00:00:00.000Z",
        image: "/images/products/cpu.svg",
      },
      {
        id: 1,
        code: "UNI0000001",
        name: "Ą",
        type: "cpu",
        price: 1000,
        amount: 1,
        description: "Opis",
        date: "2026-01-01T00:00:00.000Z",
        image: "/images/products/cpu.svg",
      },
    ];

    await insertProducts(products, categoryIds);

    const fromDb = await prismaRepo.getProducts({ sort: "name" });
    expect(fromDb.map((p) => p.id)).toEqual([1, 2]);
  });

  it("zwraca identyczne wyniki jak adapter JSON dla pełnego katalogu 100 produktów i wszystkich kombinacji filtrów", async () => {
    const allProducts = validateProducts(rawProducts);
    await insertProducts(allProducts, categoryIds);

    const jsonRepo = createProductRepository(allProducts);

    const scenarios = [
      {},
      { sort: "name" as const },
      { sort: "newest" as const },
      { type: "gpu" as const },
      { stock: "available" as const },
      { stock: "unavailable" as const },
      { type: "ram" as const, stock: "available" as const, sort: "newest" as const },
      { type: "disk" as const, stock: "unavailable" as const, sort: "name" as const },
    ];

    for (const criteria of scenarios) {
      const dbResult = await prismaRepo.getProducts(criteria);
      const jsonResult = await jsonRepo.getProducts(criteria);
      expect(dbResult).toEqual(jsonResult);
    }
  });

  it("zachowuje milisekundy w dacie, obsługuje stan 0 oraz odrzuca ID spoza zakresu bez błędu ORM", async () => {
    const sample: Product = {
      id: 42,
      code: "MS00000042",
      name: "Dysk NVMe 1TB",
      type: "disk",
      price: 34999,
      amount: 0,
      description: "Stan zerowy i dokładna data",
      date: "2026-05-14T12:34:56.789Z",
      image: "/images/products/disk.svg",
    };

    await insertProducts([sample], categoryIds);

    const found = await prismaRepo.getProductById(42);
    expect(found).toEqual(sample);
    expect(found?.date).toBe("2026-05-14T12:34:56.789Z");
    expect(found?.amount).toBe(0);

    expect(await prismaRepo.getProductById(99999)).toBeNull();
    expect(await prismaRepo.getProductById(0)).toBeNull();
    expect(await prismaRepo.getProductById(-5)).toBeNull();
    expect(await prismaRepo.getProductById(2_147_483_648)).toBeNull();
    expect(await prismaRepo.getProductById(1.5)).toBeNull();
  });
});

describe("Ograniczenia bazy danych (SQL constraints) i obsługa awarii", () => {
  let categoryIds: CategoryIdMap;

  beforeEach(async () => {
    categoryIds = await resetAndSeedCategories();
  });

  it("odrzuca ujemną cenę, ujemny stan oraz nie-dodatnie ID bezpośrednio w SQL", async () => {
    const cpuId = categoryIds.cpu;

    await expect(
      prisma.product.create({
        data: {
          id: 1,
          code: "NEGPRICE01",
          name: "Zła cena",
          nameSortKey: "zła cena",
          description: "Opis",
          image: "/images/products/cpu.svg",
          price: -1,
          amount: 1,
          date: new Date("2026-01-01T00:00:00.000Z"),
          categoryId: cpuId,
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.product.create({
        data: {
          id: 2,
          code: "NEGAMOUNT1",
          name: "Zły stan",
          nameSortKey: "zły stan",
          description: "Opis",
          image: "/images/products/cpu.svg",
          price: 100,
          amount: -1,
          date: new Date("2026-01-01T00:00:00.000Z"),
          categoryId: cpuId,
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.product.create({
        data: {
          id: 0,
          code: "ZEROID0001",
          name: "Zerowe ID",
          nameSortKey: "zerowe id",
          description: "Opis",
          image: "/images/products/cpu.svg",
          price: 100,
          amount: 1,
          date: new Date("2026-01-01T00:00:00.000Z"),
          categoryId: cpuId,
        },
      }),
    ).rejects.toThrow();
  });

  it("odrzuca duplikat kodu produktu, nieistniejącą kategorię oraz usunięcie kategorii z produktami", async () => {
    const cpuId = categoryIds.cpu;

    await prisma.product.create({
      data: {
        id: 10,
        code: "DUPCODE001",
        name: "Procesor A",
        nameSortKey: "procesor a",
        description: "Opis",
        image: "/images/products/cpu.svg",
        price: 50000,
        amount: 2,
        date: new Date("2026-01-01T00:00:00.000Z"),
        categoryId: cpuId,
      },
    });

    // Duplikat code
    await expect(
      prisma.product.create({
        data: {
          id: 11,
          code: "DUPCODE001",
          name: "Procesor B",
          nameSortKey: "procesor b",
          description: "Opis",
          image: "/images/products/cpu.svg",
          price: 60000,
          amount: 3,
          date: new Date("2026-01-01T00:00:00.000Z"),
          categoryId: cpuId,
        },
      }),
    ).rejects.toThrow();

    // Nieistniejąca kategoria
    await expect(
      prisma.product.create({
        data: {
          id: 12,
          code: "BADCAT0001",
          name: "Procesor C",
          nameSortKey: "procesor c",
          description: "Opis",
          image: "/images/products/cpu.svg",
          price: 60000,
          amount: 3,
          date: new Date("2026-01-01T00:00:00.000Z"),
          categoryId: 999999,
        },
      }),
    ).rejects.toThrow();

    // Blokada usunięcia kategorii posiadającej produkty (Restrict)
    await expect(
      prisma.category.delete({ where: { id: cpuId } }),
    ).rejects.toThrow();
  });

  it("odrzuca Promise przy niedostępnej bazie danych zamiast zwracać pusty wynik", async () => {
    const brokenAdapter = new PrismaPg({
      connectionString:
        "postgresql://shop_user:shop_password_dev@127.0.0.1:59999/shop_test?schema=public",
    });
    const brokenPrisma = new PrismaClient({ adapter: brokenAdapter });
    const brokenRepo = createPrismaProductRepository(brokenPrisma);

    try {
      await expect(brokenRepo.getProducts({})).rejects.toThrow();
      await expect(brokenRepo.getProductById(1)).rejects.toThrow();
    } finally {
      await brokenPrisma.$disconnect();
    }
  });
});