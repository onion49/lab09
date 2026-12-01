import { BasketClient } from "@/components/basket-client";
import { GitHubSignInButton } from "@/components/auth-controls";
import { createCartRepository } from "@/lib/cart/repository";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Koszyk" };

const cartRepo = createCartRepository(prisma);

export default async function BasketPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <>
        <h1>Koszyk</h1>
        <p>Zaloguj się przez konto GitHub, aby wyświetlić i edytować swój koszyk.</p>
        <GitHubSignInButton callbackURL="/basket" />
      </>
    );
  }

  const cart = await cartRepo.getMyCart(user.id);

  return (
    <>
      <h1>Koszyk</h1>
      <BasketClient cart={cart} />
    </>
  );
}