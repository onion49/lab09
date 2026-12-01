# Sklep komputerowy – Laboratorium 09 (Uwierzytelnianie i własny koszyk)

Aplikacja webowa sklepu z podzespołami komputerowymi rozbudowana o uwierzytelnianie GitHub OAuth (Better Auth), sesję przechowywaną w PostgreSQL oraz indywidualny koszyk użytkownika z izolacją właściciela po stronie serwera.

## 1. Wersje środowiska i zależności

* **Node.js:** 24 LTS
* **Next.js:** 16.3.x (App Router, Server Components, Server Actions)
* **Prisma ORM:** 7 (`@prisma/client` + `@prisma/adapter-pg`)
* **Baza danych:** PostgreSQL 17 (Docker Compose)
* **Uwierzytelnianie:** `better-auth@1.7.7`, `@better-auth/prisma-adapter@1.7.14`, `auth@1.7.7` (CLI)
* **Testy:** Vitest (`--no-file-parallelism` dla izolacji bazy testowej)

## 2. Konfiguracja OAuth i zmiennych środowiskowych

1. W ustawieniach deweloperskich GitHub zarejestrowano aplikację **OAuth App**:
   * **Homepage URL:** `http://localhost:3000`
   * **Redirect URI (Callback URL):** `http://localhost:3000/api/auth/callback/github`
   * **Żądane zakresy (scopes):** `read:user`, `user:email` (bez uprawnień do repozytoriów).
2. Wymagane zmienne w lokalnym pliku `.env` (wzór w `.env.example`, żadna zmienna sekretna nie ma prefiksu `NEXT_PUBLIC_`):
   * `DATABASE_URL` – połączenie do głównej bazy danych (`shop_dev`)
   * `DATABASE_URL_TEST` – połączenie do odrębnej bazy testowej (`shop_test`)
   * `BETTER_AUTH_SECRET` – losowy sekret o wysokiej entropii (min. 32 znaki)
   * `BETTER_AUTH_URL` – `http://localhost:3000`
   * `GITHUB_CLIENT_ID` oraz `GITHUB_CLIENT_SECRET` – poświadczenia aplikacji GitHub OAuth
3. Konfiguracja serwera auth (`lib/auth.ts`) zachowuje domyślną ochronę `state`, weryfikację pochodzenia żądań oraz bezpieczne ciasteczka HTTP-only. Opcja `session.cookieCache.enabled` pozostaje wyłączona, dzięki czemu każde żądanie weryfikuje aktualny stan sesji bezpośrednio w tabeli `session` w PostgreSQL.

## 3. Migracje i ograniczenia bazy danych

Schemat w `prisma/schema.prisma` rozszerzono o modele Better Auth (`User`, `Session`, `Account`, `Verification`) oraz modele koszyka (`Cart`, `CartItem`), zastosowane w migracji `auth_cart`:

* `Cart.userId` (`String`, `@unique`) – klucz obcy do `user.id` z kaskadowym usuwaniem (`onDelete: Cascade`). Koszyk tworzony jest leniwie dopiero przy pierwszym dodaniu produktu.
* `CartItem` – relacja do `Cart` (`onDelete: Cascade`) oraz do `Product` (`onDelete: Restrict`, blokada usunięcia produktu znajdującego się w koszyku).
* `@@unique([cartId, productId])` – unikalna para zapobiegająca duplikatom tego samego produktu w jednym koszyku.
* Ograniczenie SQL dodane w migracji:
  ```sql
  ALTER TABLE "CartItem"
    ADD CONSTRAINT "cart_item_quantity_range" CHECK ("quantity" BETWEEN 1 AND 99);