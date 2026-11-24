import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";

const TEST_CATEGORY_CODE = "cpu";
const TEST_PRODUCT_ID = 999_999;
const TEST_PRODUCT_CODE = "CONC000001";


export async function reserveStockAtomically(
  prisma: PrismaClient,
  productId: number,
  quantity: number,
): Promise<boolean> {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Liczba sztuk do rezerwacji musi być dodatnią liczbą całkowitą.");
  }

  const result = await prisma.product.updateMany({
    where: {
      id: productId,
      amount: { gte: quantity },
    },
    data: {
      amount: { decrement: quantity },
    },
  });

  return result.count === 1;
}

async function assertTestDatabase(
  prisma: PrismaClient,
  expectedDbName: string,
): Promise<void> {
  const rows = (await prisma.$queryRaw`
    SELECT current_database()
  `) as { current_database: string }[];

  const activeDb = rows[0]?.current_database;
  if (activeDb !== expectedDbName) {
    throw new Error(
      `Przerwano: połączono z "${activeDb}", oczekiwano bazy testowej "${expectedDbName}".`,
    );
  }
}

async function main() {
  const testDbUrl = process.env.DATABASE_URL_TEST;
  if (!testDbUrl) {
    throw new Error("Brak zmiennej środowiskowej DATABASE_URL_TEST");
  }
  if (testDbUrl === process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL_TEST musi wskazywać odrębną bazę niż DATABASE_URL");
  }

  const expectedDbName = new URL(testDbUrl).pathname.replace(/^\//, "");
  if (!expectedDbName.includes("test")) {
    throw new Error(
      `Nazwa bazy testowej musi zawierać 'test' (otrzymano: ${expectedDbName})`,
    );
  }

  // Dwa niezależne klienty (osobne pule połączeń) wymuszają równoległe zapytania po stronie PostgreSQL
  const clientA = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testDbUrl }),
  });
  const clientB = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testDbUrl }),
  });

  try {
    await assertTestDatabase(clientA, expectedDbName);

    const category = await clientA.category.upsert({
      where: { code: TEST_CATEGORY_CODE },
      update: {},
      create: { code: TEST_CATEGORY_CODE, name: "Procesory" },
    });

    // Izolowany rekord testowy z dokładnie 1 sztuką na stanie
    await clientA.product.upsert({
      where: { id: TEST_PRODUCT_ID },
      update: {
        code: TEST_PRODUCT_CODE,
        name: "Produkt testowy – ostatnia sztuka",
        nameSortKey: "produkt testowy – ostatnia sztuka",
        description: "Rekord testowy do weryfikacji atomowej rezerwacji stanu",
        image: "/images/products/cpu.svg",
        price: 99900,
        amount: 1,
        date: new Date("2026-01-01T00:00:00.000Z"),
        categoryId: category.id,
      },
      create: {
        id: TEST_PRODUCT_ID,
        code: TEST_PRODUCT_CODE,
        name: "Produkt testowy – ostatnia sztuka",
        nameSortKey: "produkt testowy – ostatnia sztuka",
        description: "Rekord testowy do weryfikacji atomowej rezerwacji stanu",
        image: "/images/products/cpu.svg",
        price: 99900,
        amount: 1,
        date: new Date("2026-01-01T00:00:00.000Z"),
        categoryId: category.id,
      },
    });

    console.log(`Stan początkowy produktu #${TEST_PRODUCT_ID}: 1 szt.`);
    console.log("Uruchamianie dwóch współbieżnych prób rezerwacji 1 sztuki...");

    const [reservedByA, reservedByB] = await Promise.all([
      reserveStockAtomically(clientA, TEST_PRODUCT_ID, 1),
      reserveStockAtomically(clientB, TEST_PRODUCT_ID, 1),
    ]);

    const after = await clientA.product.findUniqueOrThrow({
      where: { id: TEST_PRODUCT_ID },
      select: { amount: true },
    });

    console.log(
      `Wynik klienta A: ${reservedByA ? "SUKCES (zarezerwowano)" : "ODMOWA (brak towaru)"}`,
    );
    console.log(
      `Wynik klienta B: ${reservedByB ? "SUKCES (zarezerwowano)" : "ODMOWA (brak towaru)"}`,
    );
    console.log(`Stan końcowy w bazie: ${after.amount} szt.`);

    const succeededCount = Number(reservedByA) + Number(reservedByB);
    if (succeededCount !== 1 || after.amount !== 0) {
      throw new Error(
        `Naruszono spójność rezerwacji! Udane próby: ${succeededCount}, stan końcowy: ${after.amount}`,
      );
    }

    console.log(
      "Weryfikacja OK: dokładnie jedna próba pobrała ostatnią sztukę, stan wynosi 0.",
    );
  } finally {
    await clientA.product
      .deleteMany({ where: { id: TEST_PRODUCT_ID } })
      .catch(() => {});
    await Promise.all([clientA.$disconnect(), clientB.$disconnect()]);
  }
}

main().catch((err: unknown) => {
  console.error(
    "Błąd testu współbieżności:",
    err instanceof Error ? err.message : err,
  );
  process.exit(1);
});