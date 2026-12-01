"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { CartDomainError, createCartRepository } from "./repository";
import type { CartActionResult } from "./types";

const cartRepo = createCartRepository(prisma);

function toSafeActionError(err: unknown): CartActionResult {
  if (err instanceof CartDomainError) {
    return { ok: false, error: err.message };
  }
  console.error("Błąd operacji koszyka:", err);
  return {
    ok: false,
    error: "Nie udało się zapisać zmian w koszyku. Spróbuj ponownie.",
  };
}

export async function addToCartAction(
  productId: number,
): Promise<CartActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Zaloguj się, aby dodać produkt do koszyka." };
  }

  try {
    await cartRepo.addProduct(user.id, productId);
    revalidatePath("/basket");
    return { ok: true };
  } catch (err: unknown) {
    return toSafeActionError(err);
  }
}

export async function updateCartItemQuantityAction(
  itemId: number,
  quantity: number,
): Promise<CartActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Sesja wygasła. Zaloguj się ponownie." };
  }

  try {
    await cartRepo.setQuantity(user.id, itemId, quantity);
    revalidatePath("/basket");
    return { ok: true };
  } catch (err: unknown) {
    return toSafeActionError(err);
  }
}

export async function removeCartItemAction(
  itemId: number,
): Promise<CartActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Sesja wygasła. Zaloguj się ponownie." };
  }

  try {
    await cartRepo.removeItem(user.id, itemId);
    revalidatePath("/basket");
    return { ok: true };
  } catch (err: unknown) {
    return toSafeActionError(err);
  }
}