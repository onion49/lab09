## Rozszerzenie: Read-only API (`GET /api/products`)

Udostępniono endpoint `GET /api/products` w pliku `app/api/products/route.ts`.

### Obsługiwane parametry zapytania (Query Parameters):
- `type` (opcjonalny): kategoria produktu (`cpu`, `gpu`, `ram`, `disk`).
- `sort` (opcjonalny): kierunek sortowania (`name` – rosnąco po kluczu UTF-8, `newest` – malejąco po dacie).
- `stock` (opcjonalny): filtr dostępności (`available`, `unavailable`).

### Zachowanie i kody odpowiedzi:
- `200 OK`: zwraca tablicę produktów w formacie JSON spełniających kryteria (lub pustą tablicę `[]`, gdy żaden produkt nie pasuje do filtrów).
- `400 Bad Request`: zwraca obiekt `{ "error": "..." }`, jeśli którykolwiek z przekazanych parametrów ma wartość spoza dozwolonego zbioru.

### Architektura:
Zarówno strona serwerowa `/product-list`, jak i Route Handler `/api/products` korzystają bezpośrednio z tego samego modułu `lib/products/repository.ts`. Komponenty serwerowe nie odpytują Route Handlera przez HTTP (`fetch`), co eliminuje zbędny narzut sieciowy po stronie serwera.