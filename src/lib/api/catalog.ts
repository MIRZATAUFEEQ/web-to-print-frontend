import type {
  GetProductDetailResponse,
  ListDivisionsResponse,
  ListGalleryResponse,
  ListProductsResponse,
} from "@/types/catalog";
import { apiRequest } from "../api-client";

export interface CatalogFetchOptions {
  signal?: AbortSignal;
}

function buildDivisionQueryString(divisionSlug?: string): string {
  const trimmed = divisionSlug?.trim();
  if (!trimmed || trimmed === "all") {
    return "";
  }
  const params = new URLSearchParams({ division: trimmed });
  return `?${params.toString()}`;
}

/**
 * Typed storefront catalog & gallery API helpers backed by `web-to-print-api`.
 */
export const catalogApi = {
  listDivisions(options: CatalogFetchOptions = {}): Promise<ListDivisionsResponse> {
    return apiRequest<ListDivisionsResponse>("/api/v1/divisions", {
      method: "GET",
      cache: "no-store",
      ...(options.signal ? { signal: options.signal } : {}),
    });
  },

  listProducts(
    divisionSlug?: string,
    options: CatalogFetchOptions = {}
  ): Promise<ListProductsResponse> {
    const qs = buildDivisionQueryString(divisionSlug);
    return apiRequest<ListProductsResponse>(`/api/v1/products${qs}`, {
      method: "GET",
      cache: "no-store",
      ...(options.signal ? { signal: options.signal } : {}),
    });
  },

  getProductBySlug(
    slug: string,
    options: CatalogFetchOptions = {}
  ): Promise<GetProductDetailResponse> {
    return apiRequest<GetProductDetailResponse>(
      `/api/v1/products/${encodeURIComponent(slug.trim())}`,
      {
        method: "GET",
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
  },

  listGallery(
    divisionSlug?: string,
    options: CatalogFetchOptions = {}
  ): Promise<ListGalleryResponse> {
    const qs = buildDivisionQueryString(divisionSlug);
    return apiRequest<ListGalleryResponse>(`/api/v1/gallery${qs}`, {
      method: "GET",
      cache: "no-store",
      ...(options.signal ? { signal: options.signal } : {}),
    });
  },
};
