"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { addToCartAction } from "@/lib/cart/actions";

export function AddToCartButton({
  productId,
  availableAmount,
}: {
  productId: number;
  availableAmount: number;
}) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<
    | { type: "success"; message: string }
    | { type: "error"; message: string }
    | null
  >(null);

  const isUnavailable = availableAmount < 1;

  function handleAdd() {
    setFeedback(null);
    startTransition(async () => {
      const result = await addToCartAction(productId);
      if (result.ok) {
        setFeedback({ type: "success", message: "Dodano do koszyka." });
      } else {
        setFeedback({ type: "error", message: result.error });
      }
    });
  }

  return (
    <div className="add-to-cart-box">
      <button
        type="button"
        onClick={handleAdd}
        disabled={isUnavailable || isPending}
      >
        {isUnavailable
          ? "Brak w magazynie"
          : isPending
            ? "Dodawanie..."
            : "Dodaj do koszyka"}
      </button>

      {feedback?.type === "success" && (
        <p className="action-success" role="status">
          {feedback.message} <Link href="/basket">Zobacz koszyk</Link>
        </p>
      )}

      {feedback?.type === "error" && (
        <p className="field-error" role="alert">
          {feedback.message}
        </p>
      )}
    </div>
  );
}