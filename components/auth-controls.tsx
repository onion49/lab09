"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { SessionUser } from "@/lib/session";

function sanitizeCallbackUrl(raw?: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/basket";
  }
  return raw;
}

export function GitHubSignInButton({
  callbackURL = "/basket",
  label = "Zaloguj przez GitHub",
}: {
  callbackURL?: string;
  label?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignIn() {
    setPending(true);
    setError(null);
    try {
      const res = await authClient.signIn.social({
        provider: "github",
        callbackURL: sanitizeCallbackUrl(callbackURL),
      });
      if (res?.error) {
        setError(res.error.message ?? "Nie udało się rozpocząć logowania.");
        setPending(false);
      }
    } catch {
      setError("Wystąpił błąd połączenia podczas logowania.");
      setPending(false);
    }
  }

  return (
    <div className="auth-action">
      <button
        type="button"
        className="btn-auth"
        onClick={handleSignIn}
        disabled={pending}
      >
        {pending ? "Przekierowanie do GitHub..." : label}
      </button>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function AuthControls({ user }: { user: SessionUser | null }) {
  const router = useRouter();
  const [pendingAction, setPendingAction] = useState<"current" | "all" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  if (!user) {
    return <GitHubSignInButton callbackURL="/basket" />;
  }

  async function handleSignOutCurrent() {
    setPendingAction("current");
    setError(null);
    try {
      await authClient.signOut();
      router.refresh();
    } catch {
      setError("Nie udało się wylogować. Spróbuj ponownie.");
    } finally {
      setPendingAction(null);
    }
  }

  async function handleRevokeAllSessions() {
    setPendingAction("all");
    setError(null);
    try {
      await authClient.revokeSessions();
      await authClient.signOut();
      router.refresh();
    } catch {
      setError("Nie udało się unieważnić wszystkich sesji.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <div className="auth-status">
      <span className="auth-user" title={user.email}>
        Zalogowano: <strong>{user.name || user.email}</strong>
      </span>
      <button
        type="button"
        className="btn-auth"
        onClick={handleSignOutCurrent}
        disabled={pendingAction !== null}
      >
        {pendingAction === "current" ? "Wylogowywanie..." : "Wyloguj"}
      </button>
      <button
        type="button"
        className="btn-danger"
        onClick={handleRevokeAllSessions}
        disabled={pendingAction !== null}
        title="Unieważnia wszystkie aktywne sesje tego konta w bazie danych"
      >
        {pendingAction === "all"
          ? "Unieważnianie sesji..."
          : "Wyloguj wszędzie"}
      </button>
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}