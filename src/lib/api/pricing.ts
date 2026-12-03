import type { PricingCalculationResult, PricingRequest } from "@/types/pricing";
import { apiRequest } from "../api-client";

export interface PricingFetchOptions {
  signal?: AbortSignal;
}

/**
 * Authoritative server-side pricing API helper backed by `POST /api/v1/pricing/calculate`.
 */
export const pricingApi = {
  calculate(
    payload: PricingRequest,
    options: PricingFetchOptions = {}
  ): Promise<PricingCalculationResult> {
    return apiRequest<PricingCalculationResult>("/api/v1/pricing/calculate", {
      method: "POST",
      body: payload,
      cache: "no-store",
      ...(options.signal ? { signal: options.signal } : {}),
    });
  },
};
