"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  removeCartItemAction,
  updateCartItemQuantityAction,
} from "@/lib/cart/actions";
import type { CartItemView, CartView } from "@/lib/cart/types";

function formatPln(grosze: number): string {
  return (grosze / 100).toLocaleString("pl-PL", {
    style: "currency",
    currency: "PLN",
  });
}

function BasketRow({ item }: { item: CartItemView }) {
  const [rawQuantity, setRawQuantity] = useState(String(item.quantity));
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleQuantitySubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldError(null);

    const trimmed = rawQuantity.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      setFieldError("Ilość musi być liczbą całkowitą od 1 do 99.");
      return;
    }

    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 99) {
      setFieldError("Ilość musi być liczbą całkowitą od 1 do 99.");
      return;
    }

    startTransition(async () => {
      const result = await updateCartItemQuantityAction(item.id, parsed);
      if (!result.ok) {
        setFieldError(result.error);
      }
    });
  }

  function handleRemove() {
    setFieldError(null);
    startTransition(async () => {
      const result = await removeCartItemAction(item.id);
      if (!result.ok) {
        setFieldError(result.error);
      }
    });
  }

  const inputId = `qty-${item.id}`;
  const errorId = `qty-err-${item.id}`;

  return (
    <article className="basket-item" aria-busy={isPending}>
      <img
        src={item.image}
        alt={item.name}
        width={64}
        height={64}
        className="basket-item-image"
      />

      <div className="basket-item-info">
        <h2>
          <Link href={`/product-list/${item.productId}`}>{item.name}</Link>
        </h2>
        <p className="basket-item-meta">
          Kod: {item.code} · Cena jedn.: {formatPln(item.unitPrice)} · Dostępne:{" "}
          {item.availableStock} szt.
        </p>

        {item.exceedsStock && (
          <p className="field-error" role="alert">
            {item.availableStock === 0
              ? "Produkt jest obecnie niedostępny. Usuń pozycję z koszyka."
              : `W koszyku jest więcej sztuk niż w magazynie (dostępne: ${item.availableStock} szt.). Zmniejsz ilość lub usuń pozycję.`}
          </p>
        )}

        <form
          className="basket-qty-form"
          onSubmit={handleQuantitySubmit}
          noValidate
        >
          <label htmlFor={inputId}>Ilość:</label>
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            value={rawQuantity}
            onChange={(e) => setRawQuantity(e.target.value)}
            disabled={isPending}
            aria-invalid={fieldError ? "true" : undefined}
            aria-describedby={fieldError ? errorId : undefined}
            className="basket-qty-input"
          />
          <button type="submit" disabled={isPending}>
            {isPending ? "Zapisywanie..." : "Zapisz"}
          </button>
          <button
            type="button"
            onClick={handleRemove}
            disabled={isPending}
            className="btn-danger"
          >
            Usuń
          </button>
        </form>

        {fieldError && (
          <p id={errorId} className="field-error" role="alert">
            {fieldError}
          </p>
        )}
      </div>

      <div className="basket-item-total">
        <strong>{formatPln(item.lineTotal)}</strong>
      </div>
    </article>
  );
}

export function BasketClient({ cart }: { cart: CartView }) {
  if (cart.items.length === 0) {
    return (
      <section className="basket-empty">
        <p>Twój koszyk jest pusty.</p>
        <p>
          Suma koszyka: <strong>{formatPln(0)}</strong>
        </p>
        <p>
          <Link href="/product-list">Przejdź do katalogu produktów</Link>
        </p>
      </section>
    );
  }

  return (
    <section className="basket-content">
      <div className="basket-list">
        {cart.items.map((item) => (
          <BasketRow key={item.id} item={item} />
        ))}
      </div>

      <aside className="basket-summary" aria-label="Podsumowanie koszyka">
        <p>
          Liczba sztuk: <strong>{cart.totalQuantity}</strong>
        </p>
        <p className="basket-grand-total">
          Suma koszyka: <strong>{formatPln(cart.totalPrice)}</strong>
        </p>
        {cart.hasStockIssues && (
          <p className="field-error" role="alert">
            Popraw ilości pozycji przekraczających aktualny stan magazynowy.
          </p>
        )}
        <button type="button" disabled title="Checkout nie jest zaimplementowany">
          Przejdź do zamówienia (niedostępne w tej wersji)
        </button>
      </aside>
    </section>
  );
}
