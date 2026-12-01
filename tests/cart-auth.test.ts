import "dotenv/config";
import { execSync } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  CartDomainError,
  createCartRepository,
} from "../lib/cart/repository";
import type { CartActionResult } from "../lib/cart/types";
import { PrismaClient } from "../lib/generated/prisma/client";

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
    `Nazwa bazy testowej musi zawierać 'test' (otrzymano: ${expectedTestDbName})`,
  );
}

const adapter = new PrismaPg({ connectionString: testDbUrl });
const prisma = new PrismaClient({ adapter });
const cartRepo = createCartRepository(prisma);

const testAuth = betterAuth({
  baseURL: "http://localhost:3000",
  secret: "test_secret_at_least_32_characters_long_12345",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
});

const USER_A = {
  id: "user-test-alice",
  name: "Alicja Testowa",
  email: "alice@example.test",
};

const USER_B = {
  id: "user-test-bob",
  name: "Bartek Testowy",
  email: "bob@example.test",
};

/**
 * Warstwa chroniona odzwierciedlająca Server Actions:
 * ustala właściciela wyłącznie z aktywnej sesji w bazie danych, nigdy z argumentu wywołania.
 */
function createProtectedCartHandlers(
  getSessionUserId: () => Promise<string | null>,
) {
  async function runProtected(
    operation: (ownerUserId: string) => Promise<void>,
  ): Promise<CartActionResult> {
    const ownerUserId = await getSessionUserId();
    if (!ownerUserId) {
      return { ok: false, error: "Brak aktywnej sesji." };
    }
    try {
      await operation(ownerUserId);
      return { ok: true };
    } catch (err: unknown) {
      if (err instanceof CartDomainError) {
        return { ok: false, error: err.message };
      }
      return { ok: false, error: "Błąd zapisu koszyka." };
    }
  }

  return {
    addProduct: (productId: number) =>
      runProtected((userId) => cartRepo.addProduct(userId, productId)),
    setQuantity: (itemId: number, quantity: number) =>
      runProtected((userId) => cartRepo.setQuantity(userId, itemId, quantity)),
    removeItem: (itemId: number) =>
      runProtected((userId) => cartRepo.removeItem(userId, itemId)),
  };
}

async function resolveUserIdFromDbSessionToken(
  token: string | null,
): Promise<string | null> {
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { token },
    select: { userId: true, expiresAt: true },
  });
  if (!session || session.expiresAt <= new Date()) {
    return null;
  }
  return session.userId;
}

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

async function resetTestDatabase() {
  await assertConnectedToTestDatabase();
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "CartItem", "Cart", "session", "account", "verification", "user", "Product", "Category" RESTART IDENTITY CASCADE;',
  );

  const cpu = await prisma.category.create({
    data: { code: "cpu", name: "Procesory" },
  });

  await prisma.product.createMany({
    data: [
      {
        id: 101,
        code: "TESTCPU101",
        name: "Procesor Testowy 6-Rdzeniowy",
        nameSortKey: "procesor testowy 6-rdzeniowy",
        description: "Opis produktu 101",
        image: "/images/products/cpu.svg",
        price: 75000, // 750,00 zł
        amount: 5,
        date: new Date("2026-01-10T10:00:00.000Z"),
        categoryId: cpu.id,
      },
      {
        id: 102,
        code: "TESTCPU102",
        name: "Procesor Ostatnia Sztuka",
        nameSortKey: "procesor ostatnia sztuka",
        description: "Opis produktu 102",
        image: "/images/products/cpu.svg",
        price: 120000, // 1200,00 zł
        amount: 1,
        date: new Date("2026-01-11T10:00:00.000Z"),
        categoryId: cpu.id,
      },
      {
        id: 103,
        code: "TESTCPU103",
        name: "Procesor Niedostępny",
        nameSortKey: "procesor niedostępny",
        description: "Opis produktu 103",
        image: "/images/products/cpu.svg",
        price: 99000,
        amount: 0,
        date: new Date("2026-01-12T10:00:00.000Z"),
        categoryId: cpu.id,
      },
    ],
  });

  await prisma.user.createMany({
    data: [USER_A, USER_B],
  });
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

beforeEach(async () => {
  await resetTestDatabase();
});

describe("Koszyk użytkownika – cykl życia, walidacja i obliczenia w groszach", () => {
  it("zwraca pusty koszyk i sumę 0 dla nowego użytkownika bez rekordu Cart", async () => {
    const cart = await cartRepo.getMyCart(USER_A.id);
    expect(cart).toEqual({
      items: [],
      totalQuantity: 0,
      totalPrice: 0,
      hasStockIssues: false,
    });
  });

  it("dodaje produkt bez duplikatów, zmienia ilość, usuwa pozycję i liczy sumę z aktualnej ceny", async () => {
    await cartRepo.addProduct(USER_A.id, 101);
    await cartRepo.addProduct(USER_A.id, 101);

    let cart = await cartRepo.getMyCart(USER_A.id);
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0].quantity).toBe(2);
    expect(cart.items[0].lineTotal).toBe(150000);
    expect(cart.totalPrice).toBe(150000);

    const itemId = cart.items[0].id;
    await cartRepo.setQuantity(USER_A.id, itemId, 4);

    // Zmiana ceny produktu w bazie musi od razu odzwierciedlić się w wartości koszyka
    await prisma.product.update({
      where: { id: 101 },
      data: { price: 80000 },
    });

    cart = await cartRepo.getMyCart(USER_A.id);
    expect(cart.items[0].quantity).toBe(4);
    expect(cart.items[0].unitPrice).toBe(80000);
    expect(cart.totalPrice).toBe(320000);

    await cartRepo.removeItem(USER_A.id, itemId);
    cart = await cartRepo.getMyCart(USER_A.id);
    expect(cart.items).toHaveLength(0);
    expect(cart.totalPrice).toBe(0);
  });

  it("odrzuca błędne ilości (0, ujemne, ułamki, >99, ponad stan) oraz niedostępne/nieistniejące produkty", async () => {
    await expect(cartRepo.addProduct(USER_A.id, 103)).rejects.toThrow(
      CartDomainError,
    );
    await expect(cartRepo.addProduct(USER_A.id, 99999)).rejects.toThrow(
      CartDomainError,
    );

    await cartRepo.addProduct(USER_A.id, 101);
    const cart = await cartRepo.getMyCart(USER_A.id);
    const itemId = cart.items[0].id;

    for (const invalidQty of [0, -1, 1.5, 100, 6]) {
      await expect(
        cartRepo.setQuantity(USER_A.id, itemId, invalidQty),
      ).rejects.toThrow(CartDomainError);
    }

    const unchanged = await cartRepo.getMyCart(USER_A.id);
    expect(unchanged.items[0].quantity).toBe(1);
  });
});

describe("Kontrola właściciela (A vs B) i weryfikacja sesji", () => {
  it("uniemożliwia użytkownikowi A odczyt, zmianę ilości i usunięcie pozycji użytkownika B", async () => {
    await cartRepo.addProduct(USER_B.id, 101);
    const cartB = await cartRepo.getMyCart(USER_B.id);
    const itemBId = cartB.items[0].id;

    // Użytkownik A nie widzi koszyka B
    const cartA = await cartRepo.getMyCart(USER_A.id);
    expect(cartA.items).toHaveLength(0);

    // Wywołania warstwy chronionej z aktywną sesją użytkownika A
    await prisma.session.create({
      data: {
        id: "sess-a-1",
        token: "token-alice-1",
        userId: USER_A.id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const actionsAsA = createProtectedCartHandlers(() =>
      resolveUserIdFromDbSessionToken("token-alice-1"),
    );

    const updateForeign = await actionsAsA.setQuantity(itemBId, 3);
    const updateMissing = await actionsAsA.setQuantity(999999, 3);
    expect(updateForeign.ok).toBe(false);
    expect(updateMissing).toEqual(updateForeign);

    const removeForeign = await actionsAsA.removeItem(itemBId);
    const removeMissing = await actionsAsA.removeItem(999999);
    expect(removeForeign.ok).toBe(false);
    expect(removeMissing).toEqual(removeForeign);

    // Koszyk użytkownika B pozostał nietknięty
    const cartBAfter = await cartRepo.getMyCart(USER_B.id);
    expect(cartBAfter.items).toHaveLength(1);
    expect(cartBAfter.items[0].quantity).toBe(1);
  });

  it("odrzuca mutacje bez sesji, z fałszywym cookie, po wygaśnięciu i po unieważnieniu sesji (oraz wielu sesji)", async () => {
    // 1. Fałszywy cookie odrzucany przez Better Auth
    const fakeHeaders = new Headers({
      cookie: "better-auth.session_token=forged-token.invalid-signature",
    });
    const forgedSession = await testAuth.api.getSession({
      headers: fakeHeaders,
    });
    expect(forgedSession).toBeNull();

    // 2. Dwie sesje tego samego użytkownika (rozszerzenie: sesje na wielu urządzeniach)
    await prisma.session.createMany({
      data: [
        {
          id: "sess-device-1",
          token: "token-device-1",
          userId: USER_A.id,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
        {
          id: "sess-device-2",
          token: "token-device-2",
          userId: USER_A.id,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      ],
    });

    let currentToken: string | null = "token-device-1";
    const actions = createProtectedCartHandlers(() =>
      resolveUserIdFromDbSessionToken(currentToken),
    );

    expect((await actions.addProduct(101)).ok).toBe(true);

    // Wylogowanie wyłącznie urządzenia 1 nie unieważnia sesji na urządzeniu 2
    await prisma.session.delete({ where: { token: "token-device-1" } });
    expect((await actions.addProduct(101)).ok).toBe(false);

    currentToken = "token-device-2";
    expect((await actions.addProduct(101)).ok).toBe(true);

    // Unieważnienie wszystkich sesji użytkownika odcina również urządzenie 2
    await prisma.session.deleteMany({ where: { userId: USER_A.id } });
    expect((await actions.addProduct(101)).ok).toBe(false);

    // Wygaśnięta sesja również daje odmowę
    await prisma.session.create({
      data: {
        id: "sess-expired",
        token: "token-expired",
        userId: USER_A.id,
        expiresAt: new Date(Date.now() - 1000),
      },
    });
    currentToken = "token-expired";
    expect((await actions.addProduct(101)).ok).toBe(false);
  });
});

describe("Równoległe dodawanie, ograniczenia SQL i awaria bazy", () => {
  it("dwa równoległe addProduct dają +2 przy wystarczającym stanie oraz dokładnie 1 sukces przy jednej wolnej sztuce", async () => {
    // Produkt 101 ma 5 sztuk -> dwa równoległe dodania zwiększają ilość do 2 bez duplikatów
    await Promise.all([
      cartRepo.addProduct(USER_A.id, 101),
      cartRepo.addProduct(USER_A.id, 101),
    ]);

    const cartMulti = await cartRepo.getMyCart(USER_A.id);
    expect(cartMulti.items).toHaveLength(1);
    expect(cartMulti.items[0].quantity).toBe(2);

    // Produkt 102 ma tylko 1 sztukę -> dokładnie jedno żądanie przechodzi, drugie zostaje odrzucone
    const results = await Promise.allSettled([
      cartRepo.addProduct(USER_A.id, 102),
      cartRepo.addProduct(USER_A.id, 102),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const cartSingle = await cartRepo.getMyCart(USER_A.id);
    const item102 = cartSingle.items.find((i) => i.productId === 102);
    expect(item102?.quantity).toBe(1);
  });

  it("ograniczenie SQL CHECK odrzuca ilość 0 oraz 100 z pominięciem walidatora aplikacji", async () => {
    const cart = await prisma.cart.create({
      data: { userId: USER_A.id },
    });

    await expect(
      prisma.cartItem.create({
        data: { cartId: cart.id, productId: 101, quantity: 0 },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.cartItem.create({
        data: { cartId: cart.id, productId: 101, quantity: 100 },
      }),
    ).rejects.toThrow();
  });

  it("odrzuca Promise przy niedostępnej bazie danych zamiast zwracać pusty koszyk", async () => {
    const brokenAdapter = new PrismaPg({
      connectionString:
        "postgresql://shop_user:shop_password_dev@127.0.0.1:59999/shop_test?schema=public",
    });
    const brokenPrisma = new PrismaClient({ adapter: brokenAdapter });
    const brokenRepo = createCartRepository(brokenPrisma);

    try {
      await expect(brokenRepo.getMyCart(USER_A.id)).rejects.toThrow();
    } finally {
      await brokenPrisma.$disconnect();
    }
  });
});