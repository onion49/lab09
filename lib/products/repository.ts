import "server-only";
import { prisma } from "@/lib/db";
import { createPrismaProductRepository } from "./prisma-repository";
import type { Product, ProductCriteria, ProductRepository } from "./types";

const repository: ProductRepository = createPrismaProductRepository(prisma);

export async function getProducts(
  criteria: ProductCriteria = {},
): Promise<Product[]> {
  return repository.getProducts(criteria);
}

export async function getProductById(id: number): Promise<Product | null> {
  return repository.getProductById(id);
}