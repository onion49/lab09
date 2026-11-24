import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";

const MAX_INT32 = 2_147_483_647;

function parseStrictInt(raw: string | undefined, label: string): number {
  if (!raw || !/^-?\d+$/.test(raw)) {
    throw new Error(`Nieprawidłowa wartość parametru ${label}: "${raw ?? ""}"`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) {
    throw new Error(`Wartość parametru ${label} poza bezpiecznym zakresem: ${raw}`);
  }
  return value;
}

async function main() {
  const [, , rawId, rawAmount] = process.argv;

  const id = parseStrictInt(rawId, "id");
  if (id < 1 || id > MAX_INT32) {
    throw new Error(`ID produktu musi być w zakresie 1..${MAX_INT32} (otrzymano: ${id})`);
  }

  const amount = parseStrictInt(rawAmount, "amount");
  if (amount < 0 || amount > MAX_INT32) {
    throw new Error(`Stan magazynowy nie może być ujemny ani przekraczać ${MAX_INT32} (otrzymano: ${amount})`);
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Brak zmiennej środowiskowej DATABASE_URL");
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    const before = await prisma.product.findUnique({
      where: { id },
      select: { id: true, code: true, name: true, amount: true },
    });

    if (!before) {
      throw new Error(`Produkt o ID=${id} nie istnieje w bazie.`);
    }

    const result = await prisma.product.updateMany({
      where: { id },
      data: { amount },
    });

    if (result.count !== 1) {
      throw new Error(
        `Oczekiwano zmiany dokładnie 1 rekordu, a zmieniono: ${result.count}`,
      );
    }

    console.log(
      `Zaktualizowano produkt #${before.id} (${before.code} – ${before.name}): ${before.amount} -> ${amount} szt.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error("Błąd aktualizacji stanu:", err instanceof Error ? err.message : err);
  process.exit(1);
});