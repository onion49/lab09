import "server-only";
import rawProducts from "../../data/products.json";
import { createProductRepository } from "./query";
import type { Product, ProductCriteria, ProductRepository } from "./types";
import { validateProducts } from "./validate";

let repository: ProductRepository | undefined;

function getRepository(): ProductRepository {
  repository ??= createProductRepository(validateProducts(rawProducts));
  return repository;
}

// async, więc każda awaria (także walidacji danych) odrzuca Promise
export async function getProducts(
  criteria: ProductCriteria = {},
): Promise<Product[]> {
  return getRepository().getProducts(criteria);
}

export async function getProductById(id: number): Promise<Product | null> {
  return getRepository().getProductById(id);
}