import type { Prisma, PrismaClient } from "../generated/prisma/client";
import type {
  Product,
  ProductCriteria,
  ProductRepository,
  ProductType,
} from "./types";

const MAX_INT32 = 2_147_483_647;

type ProductWithCategory = Prisma.ProductGetPayload<{
  include: { category: { select: { code: true } } };
}>;

function toDomainProduct(row: ProductWithCategory): Product {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.category.code as ProductType,
    price: row.price,
    amount: row.amount,
    description: row.description,
    date: row.date.toISOString(),
    image: row.image,
  };
}

export function createPrismaProductRepository(
  prisma: PrismaClient,
): ProductRepository {
  return {
    async getProducts(criteria: ProductCriteria = {}): Promise<Product[]> {
      const { type, stock, sort = "name" } = criteria;

      const where: Prisma.ProductWhereInput = {};
      if (type !== undefined) {
        where.category = { is: { code: type } };
      }
      if (stock === "available") {
        where.amount = { gt: 0 };
      } else if (stock === "unavailable") {
        where.amount = 0;
      }

      const orderBy: Prisma.ProductOrderByWithRelationInput[] =
        sort === "newest"
          ? [{ date: "desc" }, { id: "asc" }]
          : [{ nameSortKey: "asc" }, { id: "asc" }];

      const rows = await prisma.product.findMany({
        where,
        orderBy,
        include: { category: { select: { code: true } } },
      });

      return rows.map(toDomainProduct);
    },

    async getProductById(id: number): Promise<Product | null> {
      if (!Number.isInteger(id) || id < 1 || id > MAX_INT32) {
        return null;
      }

      const row = await prisma.product.findUnique({
        where: { id },
        include: { category: { select: { code: true } } },
      });

      return row ? toDomainProduct(row) : null;
    },
  };
}