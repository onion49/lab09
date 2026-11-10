import { NextRequest, NextResponse } from "next/server";
import { getProducts } from "@/lib/products/repository";
import {
  PRODUCT_TYPES,
  type ProductCriteria,
  type ProductType,
  type SortOrder,
  type StockFilter,
} from "@/lib/products/types";

const VALID_SORTS: readonly SortOrder[] = ["name", "newest"];
const VALID_STOCKS: readonly StockFilter[] = ["available", "unavailable"];

function isProductType(value: string): value is ProductType {
  return (PRODUCT_TYPES as readonly string[]).includes(value);
}

function isSortOrder(value: string): value is SortOrder {
  return (VALID_SORTS as readonly string[]).includes(value);
}

function isStockFilter(value: string): value is StockFilter {
  return (VALID_STOCKS as readonly string[]).includes(value);
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const typeParam = searchParams.get("type");
  const sortParam = searchParams.get("sort");
  const stockParam = searchParams.get("stock");

  const criteria: ProductCriteria = {};

  if (typeParam !== null) {
    if (!isProductType(typeParam)) {
      return NextResponse.json(
        {
          error: `Niepoprawna wartość parametru 'type'. Dozwolone: ${PRODUCT_TYPES.join(", ")}.`,
        },
        { status: 400 },
      );
    }
    criteria.type = typeParam;
  }

  if (sortParam !== null) {
    if (!isSortOrder(sortParam)) {
      return NextResponse.json(
        {
          error: `Niepoprawna wartość parametru 'sort'. Dozwolone: ${VALID_SORTS.join(", ")}.`,
        },
        { status: 400 },
      );
    }
    criteria.sort = sortParam;
  }

  if (stockParam !== null) {
    if (!isStockFilter(stockParam)) {
      return NextResponse.json(
        {
          error: `Niepoprawna wartość parametru 'stock'. Dozwolone: ${VALID_STOCKS.join(", ")}.`,
        },
        { status: 400 },
      );
    }
    criteria.stock = stockParam;
  }

  const products = await getProducts(criteria);
  return NextResponse.json(products, { status: 200 });
}