import { PRODUCT_TYPES, type Product } from "./types";

const MAX_INT = 2147483647;
const CODE_RE = /^[A-Z0-9]{10}$/;
const DATE_RE = /^(\d{4})-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
// samotne (niesparowane) surogaty = niepoprawny Unicode
const LONE_SURROGATE_RE = new RegExp("\\p{Cs}", "u");

export class ProductValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Niepoprawne dane produktów:\n- ${issues.join("\n- ")}`);
    this.name = "ProductValidationError";
    this.issues = issues;
  }
}

function isIntInRange(value: unknown, min: number): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= min &&
    value <= MAX_INT
  );
}

function isValidText(value: unknown): value is string {
  return (
    typeof value === "string" &&
    !value.includes("\u0000") &&
    !LONE_SURROGATE_RE.test(value)
  );
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  if (year < 1 || year > 9999) return false;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString() === value;
}

export function validateProducts(data: unknown): Product[] {
  if (!Array.isArray(data)) {
    throw new ProductValidationError(["dane nie są tablicą"]);
  }

  const issues: string[] = [];
  const ids = new Set<number>();
  const codes = new Set<string>();

  data.forEach((raw: unknown, index) => {
    const where = `produkt #${index}`;

    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      issues.push(`${where}: nie jest obiektem`);
      return;
    }
    const p = raw as Record<string, unknown>;

    if (!isIntInRange(p.id, 1)) {
      issues.push(`${where}: niepoprawne id`);
    } else if (ids.has(p.id)) {
      issues.push(`${where}: zduplikowane id ${p.id}`);
    } else {
      ids.add(p.id);
    }

    if (typeof p.code !== "string" || !CODE_RE.test(p.code)) {
      issues.push(`${where}: niepoprawny code`);
    } else if (codes.has(p.code)) {
      issues.push(`${where}: zduplikowany code ${p.code}`);
    } else {
      codes.add(p.code);
    }

    if (!isValidText(p.name) || p.name.trim().length === 0) {
      issues.push(`${where}: niepoprawna nazwa`);
    }

    if (!PRODUCT_TYPES.includes(p.type as never)) {
      issues.push(`${where}: niepoprawny type`);
    }

    if (!isIntInRange(p.price, 0)) {
      issues.push(`${where}: niepoprawna cena (grosze, 0..${MAX_INT})`);
    }

    if (!isIntInRange(p.amount, 0)) {
      issues.push(`${where}: niepoprawny amount (0..${MAX_INT})`);
    }

    if (!isValidText(p.description)) {
      issues.push(`${where}: niepoprawny opis`);
    }

    if (!isValidDate(p.date)) {
      issues.push(`${where}: niepoprawna data`);
    }

    if (
      typeof p.image !== "string" ||
      !/^\/(?!\/)[^\s?#]+$/.test(p.image)
    ) {
      issues.push(`${where}: niepoprawny image (lokalny URL zaczynający się od /)`);
    }
  });

  if (issues.length > 0) {
    throw new ProductValidationError(issues);
  }

  return data as Product[];
}