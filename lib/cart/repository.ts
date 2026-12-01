import type { PrismaClient } from "../generated/prisma/client";
import type { CartItemView, CartView } from "./types";

const MAX_INT32 = 2_147_483_647;
export const MIN_CART_QUANTITY = 1;
export const MAX_CART_QUANTITY = 99;

export class CartDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CartDomainError";
  }
}

function assertValidDbId(id: unknown, label: string): asserts id is number {
  if (
    typeof id !== "number" ||
    !Number.isSafeInteger(id) ||
    id < 1 ||
    id > MAX_INT32
  ) {
    throw new CartDomainError(`Nieprawidłowy identyfikator: ${label}.`);
  }
}

function assertValidQuantity(quantity: unknown): asserts quantity is number {
  if (
    typeof quantity !== "number" ||
    !Number.isSafeInteger(quantity) ||
    quantity < MIN_CART_QUANTITY ||
    quantity > MAX_CART_QUANTITY
  ) {
    throw new CartDomainError(
      `Ilość musi być liczbą całkowitą od ${MIN_CART_QUANTITY} do ${MAX_CART_QUANTITY}.`,
    );
  }
}

function assertSafeGrosze(value: number, context: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new CartDomainError(`Przekroczono bezpieczny zakres obliczeń (${context}).`);
  }
}

export function createCartRepository(prisma: PrismaClient) {
  async function ensureCartIdForUser(userId: string): Promise<number> {
    try {
      const cart = await prisma.cart.upsert({
        where: { userId },
        update: {},
        create: { userId },
        select: { id: true },
      });
      return cart.id;
    } catch (err: unknown) {
      const isUniqueViolation =
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        err.code === "P2002";
      if (!isUniqueViolation) throw err;

      const existing = await prisma.cart.findUniqueOrThrow({
        where: { userId },
        select: { id: true },
      });
      return existing.id;
    }
  }

  return {
    async getMyCart(userId: string): Promise<CartView> {
      const cart = await prisma.cart.findUnique({
        where: { userId },
        include: {
          items: {
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            include: {
              product: {
                select: {
                  id: true,
                  code: true,
                  name: true,
                  image: true,
                  price: true,
                  amount: true,
                },
              },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        return {
          items: [],
          totalQuantity: 0,
          totalPrice: 0,
          hasStockIssues: false,
        };
      }

      let totalQuantity = 0;
      let totalPrice = 0;
      let hasStockIssues = false;

      const items: CartItemView[] = cart.items.map((item) => {
        const lineTotal = item.product.price * item.quantity;
        assertSafeGrosze(lineTotal, `pozycja #${item.id}`);

        totalQuantity += item.quantity;
        totalPrice += lineTotal;
        assertSafeGrosze(totalPrice, "suma koszyka");

        const exceedsStock = item.quantity > item.product.amount;
        if (exceedsStock) {
          hasStockIssues = true;
        }

        return {
          id: item.id,
          productId: item.product.id,
          code: item.product.code,
          name: item.product.name,
          image: item.product.image,
          unitPrice: item.product.price,
          quantity: item.quantity,
          lineTotal,
          availableStock: item.product.amount,
          exceedsStock,
        };
      });

      return {
        items,
        totalQuantity,
        totalPrice,
        hasStockIssues,
      };
    },

    async addProduct(userId: string, productId: number): Promise<void> {
      assertValidDbId(productId, "produktu");

      const cartId = await ensureCartIdForUser(userId);

      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "id" = ${cartId} FOR UPDATE`;

        const product = await tx.product.findUnique({
          where: { id: productId },
          select: { id: true, amount: true },
        });

        if (!product) {
          throw new CartDomainError("Wybrany produkt nie istnieje.");
        }
        if (product.amount < 1) {
          throw new CartDomainError("Produkt jest obecnie niedostępny.");
        }

        const existingItem = await tx.cartItem.findUnique({
          where: {
            cartId_productId: { cartId, productId },
          },
          select: { id: true, quantity: true },
        });

        const nextQuantity = (existingItem?.quantity ?? 0) + 1;

        if (nextQuantity > MAX_CART_QUANTITY) {
          throw new CartDomainError(
            `Maksymalna ilość jednego produktu w koszyku to ${MAX_CART_QUANTITY} szt.`,
          );
        }
        if (nextQuantity > product.amount) {
          throw new CartDomainError(
            `Brak wystarczającej liczby sztuk w magazynie (dostępne: ${product.amount} szt.).`,
          );
        }

        if (existingItem) {
          await tx.cartItem.update({
            where: { id: existingItem.id },
            data: { quantity: nextQuantity },
          });
        } else {
          await tx.cartItem.create({
            data: {
              cartId,
              productId,
              quantity: 1,
            },
          });
        }
      });
    },

    async setQuantity(
      userId: string,
      itemId: number,
      quantity: number,
    ): Promise<void> {
      assertValidDbId(itemId, "pozycji koszyka");
      assertValidQuantity(quantity);

      await prisma.$transaction(async (tx) => {
        const item = await tx.cartItem.findFirst({
          where: {
            id: itemId,
            cart: { userId },
          },
          select: {
            id: true,
            cartId: true,
            product: { select: { amount: true } },
          },
        });

        if (!item) {
          throw new CartDomainError("Nie znaleziono wskazanej pozycji w koszyku.");
        }

        await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "id" = ${item.cartId} FOR UPDATE`;

        if (quantity > item.product.amount) {
          throw new CartDomainError(
            item.product.amount === 0
              ? "Produkt jest obecnie niedostępny. Usuń pozycję z koszyka."
              : `Dostępna liczba sztuk w magazynie to ${item.product.amount}.`,
          );
        }

        const updated = await tx.cartItem.updateMany({
          where: {
            id: itemId,
            cart: { userId },
          },
          data: { quantity },
        });

        if (updated.count !== 1) {
          throw new CartDomainError("Nie znaleziono wskazanej pozycji w koszyku.");
        }
      });
    },

    async removeItem(userId: string, itemId: number): Promise<void> {
      assertValidDbId(itemId, "pozycji koszyka");

      const deleted = await prisma.cartItem.deleteMany({
        where: {
          id: itemId,
          cart: { userId },
        },
      });

      if (deleted.count !== 1) {
        throw new CartDomainError("Nie znaleziono wskazanej pozycji w koszyku.");
      }
    },
  };
}